import { Injectable, NotFoundException } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'

@Injectable()
export class SourcesService {
  constructor(private prisma: PrismaService) {}

  async list() {
    const [configs, healths] = await Promise.all([
      this.prisma.sourceConfig.findMany({ orderBy: { id: 'asc' } }),
      this.prisma.sourceHealth.findMany(),
    ])
    const healthMap = new Map(healths.map((h) => [h.sourceId, h]))
    return configs.map((c) => {
      const h = healthMap.get(c.id)
      return {
        id: c.id,
        name: c.name,
        enabled: c.enabled,
        intervalMin: c.intervalMin,
        countries: c.countries.split(',').filter(Boolean),
        categories: c.categories.split(',').filter(Boolean),
        health: {
          status: h?.status ?? 'unknown',
          consecutiveFailures: h?.consecutiveFailures ?? 0,
          lastSuccessAt: h?.lastSuccessAt?.toISOString() ?? null,
          lastFailureAt: h?.lastFailureAt?.toISOString() ?? null,
          lastError: h?.lastError ?? null,
        },
      }
    })
  }

  async update(id: string, dto: { enabled?: boolean; intervalMin?: number; countries?: string[]; categories?: string[] }) {
    const data: Record<string, unknown> = {}
    if (dto.enabled != null) data.enabled = dto.enabled
    if (dto.intervalMin != null) data.intervalMin = Math.min(120, Math.max(5, dto.intervalMin))
    if (dto.countries) data.countries = dto.countries.join(',')
    if (dto.categories) data.categories = dto.categories.join(',')
    try {
      return await this.prisma.sourceConfig.update({ where: { id }, data })
    } catch {
      throw new NotFoundException('Source not found')
    }
  }

  async resetCircuit(id: string) {
    try {
      await this.prisma.sourceHealth.update({
        where: { sourceId: id },
        data: { status: 'healthy', consecutiveFailures: 0, lastError: null },
      })
    } catch {
      await this.prisma.sourceHealth.create({
        data: { sourceId: id, status: 'healthy', consecutiveFailures: 0 },
      })
    }
    return { ok: true }
  }
}
