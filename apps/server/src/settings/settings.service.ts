import { Injectable } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'

export interface SiteSettings {
  siteName: string
  domain: string
  timezone: string
  languages: string[]
  defaultIntervalMin: number
  seoTitleTemplate: string
  seoDescription: string
  robotsEnabled: boolean
  registrationEnabled: boolean
  contactEmail: string
}

const DEFAULTS: SiteSettings = {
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

@Injectable()
export class SettingsService {
  constructor(private prisma: PrismaService) {}

  async get(): Promise<SiteSettings> {
    const rows = await this.prisma.setting.findMany()
    const map = Object.fromEntries(rows.map((r) => [r.key, r.value]))
    return { ...DEFAULTS, ...(map as Partial<SiteSettings>) } as SiteSettings
  }

  async update(patch: Partial<SiteSettings>): Promise<SiteSettings> {
    for (const [k, v] of Object.entries(patch)) {
      if (!(k in DEFAULTS) || v === undefined) continue
      await this.prisma.setting.upsert({
        where: { key: k },
        update: { value: v as object },
        create: { key: k, value: v as object },
      })
    }
    return this.get()
  }
}
