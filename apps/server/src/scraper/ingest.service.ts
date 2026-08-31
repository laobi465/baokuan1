import { Injectable, Logger } from '@nestjs/common'
import { computeScore, RawProduct } from '@trendpick/shared'
import { PrismaService } from '../prisma/prisma.service'
import { buildSlug } from '../products/slug'

@Injectable()
export class IngestService {
  private logger = new Logger(IngestService.name)
  constructor(private prisma: PrismaService) {}

  async ingest(raws: RawProduct[]): Promise<{ inserted: number; updated: number; total: number }> {
    let inserted = 0
    let updated = 0
    const maxRank = raws.reduce((m, r) => Math.max(m, r.rank), 1)
    const now = new Date()
    for (const raw of raws) {
      const existing = await this.prisma.product.findUnique({
        where: { platform_externalId: { platform: raw.platform, externalId: raw.externalId } },
      })
      const base = {
        platform: raw.platform,
        externalId: raw.externalId,
        slug: existing?.slug ?? buildSlug(raw.title, raw.platform, raw.externalId),
        title: raw.title,
        url: raw.url,
        imageUrl: raw.imageUrl,
        price: raw.price,
        currency: raw.currency,
        country: raw.country,
        category: raw.category,
        rank: raw.rank,
        growthPct: raw.growthPct,
        lastSeenAt: now,
      }
      const product = existing
        ? (updated++, await this.prisma.product.update({ where: { id: existing.id }, data: base }))
        : (inserted++, await this.prisma.product.create({ data: { ...base, firstSeenAt: now, score: 0 } }))
      const seenDays7d = await this.countSeenDays(product.id)
      const score = computeScore({ rank: raw.rank, maxRank, growthPct: raw.growthPct, seenDays7d })
      await this.prisma.productSnapshot.create({
        data: {
          productId: product.id,
          sourceId: raw.sourceId,
          rank: raw.rank,
          growthPct: raw.growthPct,
          metrics: { ...raw.metrics, score },
        },
      })
      await this.prisma.product.update({ where: { id: product.id }, data: { score } })
    }
    this.logger.log(`ingest: ${raws.length} raw -> ${inserted} new / ${updated} updated`)
    return { inserted, updated, total: raws.length }
  }

  /** 近 7 天出现过的自然日数（0-7），衡量出现频率 */
  private async countSeenDays(productId: number): Promise<number> {
    const rows = await this.prisma.productSnapshot.findMany({
      where: { productId, capturedAt: { gte: new Date(Date.now() - 7 * 86400000) } },
      select: { capturedAt: true },
    })
    return new Set(rows.map((r) => r.capturedAt.toISOString().slice(0, 10))).size
  }

  /** 90 天滚动清理快照 + 超过 90 天未见且未置顶的商品 */
  async cleanup() {
    const cutoff = new Date(Date.now() - 90 * 86400000)
    const delSnaps = await this.prisma.productSnapshot.deleteMany({ where: { capturedAt: { lt: cutoff } } })
    const delProducts = await this.prisma.product.deleteMany({ where: { lastSeenAt: { lt: cutoff }, pinned: false } })
    this.logger.log(`cleanup: ${delSnaps.count} snapshots, ${delProducts.count} stale products`)
    return { snapshots: delSnaps.count, products: delProducts.count }
  }
}
