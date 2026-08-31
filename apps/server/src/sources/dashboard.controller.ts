import { Controller, Get, UseGuards } from '@nestjs/common'
import { AdminGuard } from '../admin-auth/admin.guard'
import { PrismaService } from '../prisma/prisma.service'
import { env } from '../env'

@UseGuards(AdminGuard)
@Controller('admin/dashboard')
export class DashboardController {
  constructor(private prisma: PrismaService) {}

  @Get()
  async stats() {
    const [productCount, userCount, healths, running, topMovers] = await Promise.all([
      this.prisma.product.count({ where: { hidden: false } }),
      this.prisma.user.count(),
      this.prisma.sourceHealth.findMany(),
      this.prisma.updateLog.findFirst({ where: { status: 'running' } }),
      this.prisma.product.findMany({
        where: { hidden: false, growthPct: { not: null } },
        orderBy: { growthPct: 'desc' },
        take: 5,
        select: { title: true, platform: true, growthPct: true, score: true },
      }),
    ])
    const lastSync = healths.reduce<Date | null>((m, h) => {
      if (!h.lastSuccessAt) return m
      return !m || h.lastSuccessAt > m ? h.lastSuccessAt : m
    }, null)
    const failing = healths.filter((h) => h.status !== 'healthy').length
    const successRate = healths.length ? Math.round((100 * (healths.length - failing)) / healths.length) : 0
    const dayAgo = new Date(Date.now() - 86400000)
    const [new24h, snapshots24h, activeUsers, favorites] = await Promise.all([
      this.prisma.product.count({ where: { firstSeenAt: { gte: dayAgo } } }),
      this.prisma.productSnapshot.count({ where: { capturedAt: { gte: dayAgo } } }),
      this.prisma.user.count({ where: { status: 'active' } }),
      this.prisma.favorite.count(),
    ])
    return {
      kpis: {
        products: productCount,
        new24h,
        snapshots24h,
        activeUsers,
        favorites,
        failureRate: 100 - successRate,
      },
      productCount,
      userCount,
      failing,
      successRate,
      lastSyncAt: lastSync?.toISOString() ?? null,
      newThisWeek: new24h,
      version: env.APP_VERSION,
      updating: !!running,
      topMovers,
      sources: healths.map((h) => ({
        sourceId: h.sourceId,
        status: h.status,
        consecutiveFailures: h.consecutiveFailures,
        lastSuccessAt: h.lastSuccessAt?.toISOString() ?? null,
        lastFailureAt: h.lastFailureAt?.toISOString() ?? null,
        lastError: h.lastError,
      })),
    }
  }
}
