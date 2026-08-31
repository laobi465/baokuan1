import * as cheerio from 'cheerio'
import { RawProduct } from '@trendpick/shared'
import { SourceAdapter, SourceFetchConfig } from '../source-adapter'
import { fetchWithBackoff } from '../http'

const HEADERS: Record<string, string> = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
  'Accept-Language': 'en-US,en;q=0.9',
}

const ITEM_SELECTORS = ['.zg-grid-general-faceout', 'div[data-testid="list-item"]', '.p13n-sc-uncoverable-faceout']
const TITLE_SELECTORS = [
  '._cDEzb_p13n-sc-css-line-clamp-3_g3dy1',
  '.p13n-sc-truncate-fallback',
  'a.a-link-normal span',
  'a.a-link-normal',
]
const PRICE_SELECTORS = ['.p13n-sc-price', '._cDEzb_p13n-sc-price_2m-b9G', '.a-price .a-offscreen']

export function parseAmazonHtml(html: string, sourceId: string, category: string): RawProduct[] {
  const $ = cheerio.load(html)
  let $items = $()
  for (const sel of ITEM_SELECTORS) {
    $items = $(sel)
    if ($items.length) break
  }
  const raws: RawProduct[] = []
  $items.each((i, el) => {
    const $el = $(el)
    const rank = parseInt($el.find('.zg-bdg-text').first().text().replace('#', ''), 10) || i + 1
    let title = ''
    for (const sel of TITLE_SELECTORS) {
      title = $el.find(sel).first().text().trim()
      if (title) break
    }
    const href = $el.find('a.a-link-normal').first().attr('href') ?? ''
    const url = href.startsWith('http') ? href : `https://www.amazon.com${href}`
    const imageUrl = $el.find('img').first().attr('src') ?? ''
    let priceText = ''
    for (const sel of PRICE_SELECTORS) {
      priceText = $el.find(sel).first().text().trim()
      if (priceText) break
    }
    const price = priceText ? parseFloat(priceText.replace(/[^0-9.]/g, '')) || null : null
    const growthMatch = $el.text().match(/up\s+(\d+)%/i)
    const asin = url.match(/\/(?:dp|product)\/([A-Z0-9]{10})/)?.[1] ?? `noid-${sourceId}-${rank}`
    if (!title) return
    raws.push({
      sourceId,
      platform: 'amazon',
      externalId: asin,
      title,
      url,
      imageUrl,
      price,
      currency: 'USD',
      country: 'US',
      category,
      rank,
      growthPct: growthMatch ? Number(growthMatch[1]) : null,
      window: '7d',
      metrics: { growthText: growthMatch?.[1] ?? '', priceText },
    })
  })
  return raws
}

export class AmazonMoversAdapter implements SourceAdapter {
  readonly id: string = 'amazon-movers'
  readonly name: string = 'Amazon Movers & Shakers'

  async fetch(config: SourceFetchConfig): Promise<RawProduct[]> {
    return this.fetchList('https://www.amazon.com/gp/movers-and-shakers', config)
  }

  protected async fetchList(baseUrl: string, config: SourceFetchConfig): Promise<RawProduct[]> {
    const out: RawProduct[] = []
    const cats = config.categories.length ? config.categories : ['all']
    for (const cat of cats) {
      const path = cat === 'all' ? '' : `/${encodeURIComponent(cat)}`
      const res = await fetchWithBackoff(`${baseUrl}${path}`, { headers: HEADERS })
      if (!res.ok) throw new Error(`${this.id} HTTP ${res.status}`)
      out.push(...parseAmazonHtml(await res.text(), this.id, cat === 'all' ? 'General' : cat))
    }
    return out
  }
}

export class AmazonBestAdapter extends AmazonMoversAdapter {
  readonly id = 'amazon-best'
  readonly name = 'Amazon Best Sellers'

  async fetch(config: SourceFetchConfig): Promise<RawProduct[]> {
    return this.fetchList('https://www.amazon.com/gp/bestsellers', config)
  }
}
