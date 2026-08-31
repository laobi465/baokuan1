import { Injectable } from '@nestjs/common'
import { env } from '../env'
import { PrismaService } from '../prisma/prisma.service'
import { readStatus } from './update.status'

@Injectable()
export class UpdateService {
  constructor(private prisma: PrismaService) {}

  async check() {
    const latest = await this.latestRelease()
    return {
      current: env.APP_VERSION,
      latest: latest?.tag_name ?? null,
      updateAvailable: !!latest && latest.tag_name !== env.APP_VERSION,
      notes: (latest?.body ?? '').slice(0, 4000),
      url: latest?.html_url ?? null,
    }
  }

  private async latestRelease() {
    try {
      const headers: Record<string, string> = {
        'User-Agent': 'trendpick-updater',
        Accept: 'application/vnd.github+json',
      }
      if (env.GITHUB_TOKEN) headers.Authorization = `Bearer ${env.GITHUB_TOKEN}`
      const res = await fetch(`https://api.github.com/repos/${env.GITHUB_REPO}/releases/latest`, {
        headers,
        signal: AbortSignal.timeout(10000),
      })
      if (!res.ok) return null
      return (await res.json()) as { tag_name: string; body: string; html_url: string }
    } catch {
      return null
    }
  }

  status() {
    return { file: readStatus(), db: this.prisma.updateLog.findFirst({ orderBy: { startedAt: 'desc' } }) }
  }

  history() {
    return this.prisma.updateLog.findMany({ orderBy: { startedAt: 'desc' }, take: 20 })
  }
}
