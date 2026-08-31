import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common'
import { Queue, Worker } from 'bullmq'
import { PrismaService } from '../prisma/prisma.service'
import { env } from '../env'
import { IngestService } from './ingest.service'
import { CircuitBreaker } from './circuit-breaker'
import { ADAPTERS } from './adapters/registry'

const TICK_QUEUE = 'trendpick:tick'
const SCRAPE_QUEUE = 'trendpick:scrape'

@Injectable()
export class ScraperRuntime implements OnModuleInit, OnModuleDestroy {
  private logger = new Logger(ScraperRuntime.name)
  private tickQueue?: Queue
  private scrapeQueue?: Queue
  private tickWorker?: Worker
  private scrapeWorker?: Worker
  private breakers = new Map<string, CircuitBreaker>()

  constructor(
    private prisma: PrismaService,
    private ingest: IngestService,
  ) {}

  async onModuleInit() {
    if (env.ROLE === 'api') return // api 角色不起 worker（避免端口实例外重复抓取）
    const connection = { url: env.REDIS_URL }
    this.tickQueue = new Queue(TICK_QUEUE, { connection })
    this.scrapeQueue = new Queue(SCRAPE_QUEUE, { connection })
    await this.tickQueue.obliterate({ force: true }).catch(() => undefined)
    await this.tickQueue.add('tick', {}, { repeat: { every: 60_000 }, jobId: 'tick-60s' })
    await this.tickQueue.add('cleanup', {}, { repeat: { pattern: '0 3 * * *' }, jobId: 'cleanup-daily' })

    this.tickWorker = new Worker(
      TICK_QUEUE,
      async (job) => {
        if (job.name === 'cleanup') return this.ingest.cleanup()
        return this.dispatchDueSources()
      },
      { connection, concurrency: 1 },
    )
    this.scrapeWorker = new Worker(
      SCRAPE_QUEUE,
      async (job) => this.scrape(job.data.sourceId as string),
      { connection, concurrency: 1 },
    )
    this.logger.log(`scraper runtime active (role=${env.ROLE})`)
  }

  async onModuleDestroy() {
    await this.scrapeWorker?.close()
    await this.tickWorker?.close()
    await this.scrapeQueue?.close()
    await this.tickQueue?.close()
  }

  private breakerFor(sourceId: string): CircuitBreaker {
    let b = this.breakers.get(sourceId)
    if (!b) {
      b = new CircuitBreaker()
      this.breakers.set(sourceId, b)
    }
    return b
  }

  /** 每分钟检查各源是否到期，派发抓取任务（熔断判断） */
  private async dispatchDueSources() {
    const sources = await this.prisma.sourceConfig.findMany({ where: { enabled: true } })
    for (const s of sources) {
      const health = await this.prisma.sourceHealth.findUnique({ where: { sourceId: s.id } })
      const breaker = this.breakerFor(s.id)
      const lastRun = health?.lastRunAt?.getTime() ?? 0
      const due = Date.now() - lastRun >= s.intervalMin * 60_000
      if (due && breaker.canAttempt()) {
        await this.prisma.sourceHealth.update({ where: { sourceId: s.id }, data: { lastRunAt: new Date() } })
        await this.scrapeQueue?.add(
          'scrape',
          { sourceId: s.id },
          { jobId: `scrape:${s.id}:${Math.floor(Date.now() / 60000)}`, removeOnComplete: 100, removeOnFail: 100 },
        )
      }
    }
  }

  async scrape(sourceId: string) {
    const adapter = ADAPTERS[sourceId]
    const config = await this.prisma.sourceConfig.findUnique({ where: { id: sourceId } })
    if (!adapter || !config || !config.enabled) return { skipped: true }
    const breaker = this.breakerFor(sourceId)
    try {
      const raws = await adapter.fetch({
        countries: config.countries.split(',').filter(Boolean),
        categories: config.categories.split(',').filter(Boolean),
      })
      const r = await this.ingest.ingest(raws)
      breaker.recordSuccess()
      await this.prisma.sourceHealth.update({
        where: { sourceId },
        data: { status: 'healthy', consecutiveFailures: 0, lastSuccessAt: new Date(), lastError: null },
      })
      return r
    } catch (e) {
      const state = breaker.recordFailure()
      const msg = (e as Error).message.slice(0, 500)
      await this.prisma.sourceHealth
        .update({
          where: { sourceId },
          data: {
            status: state === 'open' ? 'circuit_open' : 'failing',
            consecutiveFailures: breaker.failureCount,
            lastFailureAt: new Date(),
            lastError: msg,
          },
        })
        .catch(() => undefined)
      this.logger.warn(`scrape ${sourceId} failed: ${msg} (breaker=${state})`)
      throw e
    }
  }
}
