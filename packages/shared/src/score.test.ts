import { describe, it, expect } from 'vitest'
import { computeScore } from './score'

describe('computeScore', () => {
  it('rank 1 + max growth + daily presence = 100', () => {
    expect(computeScore({ rank: 1, maxRank: 20, growthPct: 500, seenDays7d: 7 })).toBe(100)
  })
  it('caps growth above 500% and clamps negative to 0', () => {
    expect(computeScore({ rank: 1, maxRank: 20, growthPct: 9999, seenDays7d: 7 })).toBe(100)
    expect(computeScore({ rank: 1, maxRank: 20, growthPct: -50, seenDays7d: 7 })).toBe(60)
  })
  it('bottom rank with no growth scores low', () => {
    const s = computeScore({ rank: 20, maxRank: 20, growthPct: 0, seenDays7d: 1 })
    expect(s).toBeLessThanOrEqual(10)
  })
  it('single item batch does not divide by zero', () => {
    expect(Number.isFinite(computeScore({ rank: 1, maxRank: 1, growthPct: 10, seenDays7d: 1 }))).toBe(true)
  })
})
