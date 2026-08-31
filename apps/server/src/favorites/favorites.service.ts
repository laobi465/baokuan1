import { Injectable, NotFoundException } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'
import { toListItem } from '../products/products.service'

@Injectable()
export class FavoritesService {
  constructor(private prisma: PrismaService) {}

  async list(userId: number) {
    const favs = await this.prisma.favorite.findMany({
      where: { userId },
      include: { product: true },
      orderBy: { createdAt: 'desc' },
    })
    const items = favs.map((f) => f.product).filter((p) => !p.hidden)
    return { items: items.map(toListItem) }
  }

  async add(userId: number, productId: number) {
    const product = await this.prisma.product.findUnique({ where: { id: productId } })
    if (!product) throw new NotFoundException('Product not found')
    await this.prisma.favorite.upsert({
      where: { userId_productId: { userId, productId } },
      update: {},
      create: { userId, productId },
    })
    return { ok: true }
  }

  async remove(userId: number, productId: number) {
    await this.prisma.favorite.deleteMany({ where: { userId, productId } })
    return { ok: true }
  }

  listFilters(userId: number) {
    return this.prisma.savedFilter.findMany({ where: { userId }, orderBy: { createdAt: 'desc' } })
  }

  saveFilter(userId: number, name: string, query: Record<string, unknown>) {
    return this.prisma.savedFilter.create({ data: { userId, name, queryJson: query as object } })
  }

  async removeFilter(userId: number, id: number) {
    await this.prisma.savedFilter.deleteMany({ where: { id, userId } })
    return { ok: true }
  }
}
