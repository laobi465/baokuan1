import { Injectable } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { PrismaService } from '../prisma/prisma.service'

export interface ProductQuery {
  platform?: string
  country?: string
  category?: string
  window?: string
  minGrowth?: number
  minPrice?: number
  maxPrice?: number
  sort?: 'score' | 'growth' | 'price' | 'newest'
  page?: number
  pageSize?: number
}

@Injectable()
export class ProductsService {
  constructor(private prisma: PrismaService) {}

  async list(q: ProductQuery) {
    const page = Math.max(1, q.page ?? 1)
    const pageSize = Math.min(60, Math.max(1, q.pageSize ?? 24))
    const where: Prisma.ProductWhereInput = { hidden: false }
    if (q.platform) where.platform = q.platform
    if (q.country) where.country = q.country
    if (q.category) where.category = q.category
    if (q.window === '7d') {
      where.lastSeenAt = { gte: new Date(Date.now() - 7 * 86400000) }
    } else if (q.window === '30d') {
      where.lastSeenAt = { gte: new Date(Date.now() - 30 * 86400000) }
    }
    if (q.minGrowth != null) where.growthPct = { gte: q.minGrowth }
    if (q.minPrice != null || q.maxPrice != null) {
      where.price = {
        ...(q.minPrice != null && { gte: q.minPrice }),
        ...(q.maxPrice != null && { lte: q.maxPrice }),
      }
    }
    const orderBy: Prisma.ProductOrderByWithRelationInput[] =
      q.sort === 'growth'
        ? [{ growthPct: 'desc' }]
        : q.sort === 'price'
          ? [{ price: 'asc' }]
          : q.sort === 'newest'
            ? [{ firstSeenAt: 'desc' }]
            : [{ pinned: 'desc' }, { score: 'desc' }]
    const [items, total, lastSyncAt] = await Promise.all([
      this.prisma.product.findMany({ where, orderBy, skip: (page - 1) * pageSize, take: pageSize }),
      this.prisma.product.count({ where }),
      this.lastSyncAt(),
    ])
    return { items: items.map(toListItem), total, page, pageSize, lastSyncAt }
  }

  async detail(slug: string) {
    const p = await this.prisma.product.findUnique({
      where: { slug },
      include: { snapshots: { orderBy: { capturedAt: 'asc' }, take: 192 } },
    })
    if (!p || p.hidden) return null
    const latest = p.snapshots[p.snapshots.length - 1]
    const related = await this.prisma.product.findMany({
      where: { category: p.category, hidden: false, id: { not: p.id } },
      orderBy: { score: 'desc' },
      take: 6,
    })
    const snapshots = p.snapshots.map((s) => ({
      capturedAt: s.capturedAt.toISOString(),
      rank: s.rank,
      growthPct: s.growthPct,
      score: readMetric(s.metrics, 'score'),
    }))
    return {
      ...toListItem(p),
      url: p.url,
      metrics: (latest?.metrics ?? {}) as Record<string, number | string>,
      snapshots,
      related: related.map(toListItem),
    }
  }

  private async lastSyncAt(): Promise<string | null> {
    const h = await this.prisma.sourceHealth.findFirst({ orderBy: { lastSuccessAt: 'desc' } })
    return h?.lastSuccessAt?.toISOString() ?? null
  }
}

function readMetric(metrics: unknown, key: string): number {
  const m = (metrics ?? {}) as Record<string, unknown>
  return typeof m[key] === 'number' ? (m[key] as number) : 0
}

export function toListItem(p: {
  id: number; slug: string; platform: string; title: string; imageUrl: string
  price: number | null; currency: string | null; country: string; category: string
  score: number; rank: number | null; growthPct: number | null; pinned: boolean
  firstSeenAt: Date; lastSeenAt: Date
}) {
  const isNew = Date.now() - new Date(p.firstSeenAt).getTime() < 24 * 3600 * 1000
  return {
    id: p.id, slug: p.slug, platform: p.platform, title: p.title, imageUrl: p.imageUrl,
    price: p.price, currency: p.currency, country: p.country, category: p.category,
    score: p.score, rank: p.rank, growthPct: p.growthPct, pinned: p.pinned,
    firstSeenAt: p.firstSeenAt.toISOString(), lastSeenAt: p.lastSeenAt.toISOString(), isNew,
  }
}
