import { PrismaClient } from '@prisma/client'
import { hash } from 'bcryptjs'

export async function seed(prisma: PrismaClient) {
  if ((await prisma.admin.count()) === 0) {
    const email = process.env.ADMIN_EMAIL ?? 'admin'
    const password = process.env.ADMIN_INITIAL_PASSWORD ?? 'admin123'
    await prisma.admin.create({
      data: {
        email,
        passwordHash: await hash(password, 10),
        mustChangePassword: true,
      },
    })
  }
  const sources = [
    { id: 'tiktok-top', name: 'TikTok Creative Center Top Products', countries: 'US' },
    { id: 'amazon-movers', name: 'Amazon Movers & Shakers', countries: 'US' },
    { id: 'amazon-best', name: 'Amazon Best Sellers', countries: 'US' },
  ]
  for (const s of sources) {
    await prisma.sourceConfig.upsert({
      where: { id: s.id },
      update: {},
      create: { ...s, intervalMin: 15, categories: '' },
    })
    await prisma.sourceHealth.upsert({
      where: { sourceId: s.id },
      update: {},
      create: { sourceId: s.id },
    })
  }
  const settings: Record<string, unknown> = {
    siteName: 'TrendPick',
    domain: '',
    timezone: 'UTC',
    languages: ['en', 'zh'],
    defaultIntervalMin: 15,
    seoTitleTemplate: '%s | TrendPick',
    seoDescription: 'Real-time trending products from TikTok Shop and Amazon for e-commerce product research.',
    robotsEnabled: true,
    registrationEnabled: true,
    contactEmail: '',
  }
  for (const [key, value] of Object.entries(settings)) {
    await prisma.setting.upsert({
      where: { key },
      update: {},
      create: { key, value: value as object },
    })
  }
}
