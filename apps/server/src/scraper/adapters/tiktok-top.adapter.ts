import { RawProduct } from '@trendpick/shared'
import { SourceAdapter, SourceFetchConfig } from '../source-adapter'
import { fetchWithBackoff } from '../http'

const API = 'https://ads.tiktok.com/creative_radar_api/v1/top_products/v5/list'
const HEADERS: Record<string, string> = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
  Referer: 'https://ads.tiktok.com/business/creativecenter/topproducts/pc/en',
  Accept: 'application/json',
}

interface TtItem {
  product_id: string
  product_name: string
  sales_price?: number
  image_url?: string
  category_name?: string
  purchase_link?: string
  gross_sales_growth_rate?: number
  impression?: number
  ctr?: number
  conversion_rate?: number
  ad_count?: number
}

export function toRawTikTok(it: TtItem, country: string, rank: number): RawProduct {
  return {
    sourceId: 'tiktok-top',
    platform: 'tiktok',
    externalId: it.product_id,
    title: it.product_name,
    url: it.purchase_link ?? `https://www.tiktok.com/shop/product/${it.product_id}`,
    imageUrl: it.image_url ?? '',
    price: typeof it.sales_price === 'number' ? it.sales_price : null,
    currency: 'USD',
    country,
    category: it.category_name || 'General',
    rank,
    growthPct: typeof it.gross_sales_growth_rate === 'number' ? it.gross_sales_growth_rate : null,
    window: '7d',
    metrics: {
      impressions: it.impression ?? 0,
      ctr: it.ctr ?? 0,
      conversionRate: it.conversion_rate ?? 0,
      adCount: it.ad_count ?? 0,
    },
  }
}

export function parseTikTokList(json: unknown, country: string): RawProduct[] {
  const list = (json as { data?: { list?: unknown[] } })?.data?.list ?? []
  return list
    .filter((x) => (x as TtItem)?.product_id && (x as TtItem)?.product_name)
    .map((x, i) => toRawTikTok(x as TtItem, country, i + 1))
}

export class TikTokTopAdapter implements SourceAdapter {
  readonly id = 'tiktok-top'
  readonly name = 'TikTok Creative Center Top Products'

  async fetch(config: SourceFetchConfig): Promise<RawProduct[]> {
    const out: RawProduct[] = []
    const countries = config.countries.length ? config.countries : ['US']
    for (const country of countries) {
      const rankBase = out.length
      const items = await this.fetchCountry(country)
      items.forEach((it, i) => out.push(toRawTikTok(it, country, rankBase + i + 1)))
    }
    return out
  }

  private async fetchCountry(country: string): Promise<TtItem[]> {
    const url = `${API}?period=7&country=${encodeURIComponent(country)}&industry=ALL&page=1&limit=20&order_by=gmv`
    const res = await fetchWithBackoff(url, { headers: HEADERS })
    if (!res.ok) throw new Error(`tiktok-top HTTP ${res.status}`)
    const json = (await res.json()) as unknown
    const list = (json as { data?: { list?: unknown[] } })?.data?.list ?? []
    return list.filter((x) => (x as TtItem)?.product_id && (x as TtItem)?.product_name) as TtItem[]
  }
}
