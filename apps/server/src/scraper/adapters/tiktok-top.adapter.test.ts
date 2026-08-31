import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseTikTokList } from './tiktok-top.adapter'

describe('parseTikTokList', () => {
  const json = JSON.parse(readFileSync(join(__dirname, '__fixtures__', 'tiktok-top.json'), 'utf8'))

  it('normalizes items with rank and metrics', () => {
    const raws = parseTikTokList(json, 'US')
    expect(raws).toHaveLength(2)
    expect(raws[0]).toMatchObject({
      platform: 'tiktok',
      externalId: '7291234567890123456',
      country: 'US',
      rank: 1,
      growthPct: 312.5,
      price: 29.99,
    })
    expect(raws[1].rank).toBe(2)
  })

  it('drops malformed entries', () => {
    expect(parseTikTokList({ data: { list: [{ product_id: '1' }, null] } }, 'US')).toHaveLength(0)
  })
})
