import { Body, Controller, Get, Param, Put, Query, UseGuards } from '@nestjs/common'
import { AdminGuard } from '../admin-auth/admin.guard'
import { PrismaService } from '../prisma/prisma.service'

@UseGuards(AdminGuard)
@Controller('admin/products')
export class ProductsAdminController {
  constructor(private prisma: PrismaService) {}

  @Get()
  async list(@Query() q: { search?: string; platform?: string; status?: string; page?: string }) {
    const page = Math.max(1, parseInt(q.page ?? '1', 10) || 1)
    const where: Record<string, unknown> = {}
    if (q.search) where.title = { contains: q.search }
    if (q.platform) where.platform = q.platform
    if (q.status === 'hidden') where.hidden = true
    if (q.status === 'normal') where.hidden = false
    if (q.status === 'pinned') where.pinned = true
    const [items, total] = await this.prisma.$transaction([
      this.prisma.product.findMany({ where, orderBy: { score: 'desc' }, skip: (page - 1) * 20, take: 20 }),
      this.prisma.product.count({ where }),
    ])
    return { items, total, page, pageSize: 20 }
  }

  @Put(':id/flags')
  async flags(@Param('id') id: number, @Body() b: { pinned?: boolean; hidden?: boolean }) {
    return this.prisma.product.update({ where: { id }, data: { pinned: b.pinned ?? undefined, hidden: b.hidden ?? undefined } })
  }

  @Get(':id')
  detail(@Param('id') id: number) {
    return this.prisma.product.findUnique({
      where: { id },
      include: { snapshots: { orderBy: { capturedAt: 'desc' }, take: 50 } },
    })
  }
}
