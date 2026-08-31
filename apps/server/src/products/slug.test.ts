import { describe, expect, it } from 'vitest'
import { buildSlug } from './slug'

describe('buildSlug', () => {
  it('makes url-safe slug with stable suffix', () => {
    const a = buildSlug('Wireless Earbuds Pro!!', 'tiktok', '123')
    expect(a).toMatch(/^wireless-earbuds-pro-[a-f0-9]{6}$/)
    expect(a).toBe(buildSlug('Wireless Earbuds Pro!!', 'tiktok', '123'))
  })
  it('falls back for non-latin titles', () => {
    const s = buildSlug('手机壳', 'tiktok', '9')
    expect(s).toMatch(/^(product-)?[a-f0-9]{6}$/)
  })
})
