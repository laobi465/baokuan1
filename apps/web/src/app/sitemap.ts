import type { MetadataRoute } from 'next'
import { api, type ProductList } from '@/lib/api'

const SITE = process.env.SITE_URL ?? 'http://localhost:3000'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const list = await api<ProductList>('/api/products?pageSize=60&sort=newest')
  const items = list?.items ?? []
  return [
    { url: `${SITE}/`, changeFrequency: 'hourly', priority: 1 },
    { url: `${SITE}/zh`, changeFrequency: 'hourly', priority: 0.5 },
    ...items.map((p) => ({
      url: `${SITE}/product/${p.slug}`,
      lastModified: new Date(p.firstSeenAt),
      changeFrequency: 'daily' as const,
      priority: 0.7,
    })),
  ]
}
