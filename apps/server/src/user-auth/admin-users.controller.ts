import { Body, Controller, Get, Param, Put, Query, UseGuards } from '@nestjs/common'
import { AdminGuard } from '../admin-auth/admin.guard'
import { PrismaService } from '../prisma/prisma.service'

@UseGuards(AdminGuard)
@Controller('admin/users')
export class AdminUsersController {
  constructor(private prisma: PrismaService) {}

  @Get()
  list(@Query('search') search?: string, @Query('page') page = '1') {
    const p = Math.max(1, Number(page) || 1)
    const where = search ? { email: { contains: search } } : {}
    return this.prisma.user.findMany({
      where,
      select: { id: true, email: true, status: true, plan: true, createdAt: true, _count: { select: { favorites: true } } },
      orderBy: { createdAt: 'desc' },
      skip: (p - 1) * 20,
      take: 20,
    })
  }

  @Put(':id/status')
  setStatus(@Param('id') id: number, @Body() body: { status: 'active' | 'disabled' }) {
    return this.prisma.user.update({ where: { id }, data: { status: body.status } })
  }
}
