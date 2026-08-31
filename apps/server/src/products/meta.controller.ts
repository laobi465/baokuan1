import { Controller, Get } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'

@Controller('meta')
export class MetaController {
  constructor(private prisma: PrismaService) {}

  @Get()
  async meta() {
    const [cats, ctry] = await Promise.all([
      this.prisma.product.findMany({ select: { category: true }, distinct: ['category'], take: 100 }),
      this.prisma.product.findMany({ select: { country: true }, distinct: ['country'], take: 50 }),
    ])
    return {
      platforms: ['tiktok', 'amazon'],
      countries: ctry.map((c) => c.country).filter(Boolean),
      categories: cats.map((c) => c.category).filter(Boolean),
      windows: ['7d', '30d', '120d'],
    }
  }
}
