import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseAmazonHtml } from './amazon.adapter'

const html = readFileSync(join(__dirname, '__fixtures__', 'amazon-movers.html'), 'utf8')

describe('parseAmazonHtml', () => {
  it('extracts rank, asin, title, price, growth', () => {
    const raws = parseAmazonHtml(html, 'amazon-movers', 'Kitchen')
    expect(raws).toHaveLength(2)
    expect(raws[0]).toMatchObject({
      externalId: 'B08N5WRWNW',
      title: 'Portable Blender for Shakes and Smoothies',
      price: 24.99,
      growthPct: 250,
      rank: 1,
    })
    expect(raws[1]).toMatchObject({ externalId: 'B07FJ8GM8C', growthPct: 88, price: 12.99 })
  })

  it('handles items missing price', () => {
    const raws = parseAmazonHtml(
      '<div class="zg-grid-general-faceout"><a class="a-link-normal" href="/dp/B08XYZ0001"><span>Thing</span></a></div>',
      'amazon-best',
      'X',
    )
    expect(raws[0].price).toBeNull()
    expect(raws[0].rank).toBe(1)
    expect(raws[0].externalId).toBe('B08XYZ0001')
  })
})
