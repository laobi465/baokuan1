import { describe, expect, it } from 'vitest'
import { fmtGrowth, fmtPrice, fmtTimeAgo } from './format'

describe('format', () => {
  it('formats price and growth', () => {
    expect(fmtPrice(29.99)).toBe('$29.99')
    expect(fmtPrice(null)).toBe('—')
    expect(fmtGrowth(312.5)).toBe('+313%')
    expect(fmtGrowth(null)).toBe('—')
    expect(fmtGrowth(0)).toBe('0%')
  })

  it('formats relative time', () => {
    expect(fmtTimeAgo(null)).toBe('—')
    expect(fmtTimeAgo(new Date(Date.now() - 30 * 60000).toISOString())).toBe('30m ago')
    expect(fmtTimeAgo(new Date(Date.now() - 2 * 3600000).toISOString())).toBe('2h ago')
    expect(fmtTimeAgo(new Date().toISOString(), 'zh')).toBe('刚刚')
  })
})
