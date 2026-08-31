import { describe, expect, it } from 'vitest'
import { buildPath, lastPoint } from './spark-path'

describe('spark path', () => {
  it('returns empty path for empty points', () => {
    expect(buildPath([])).toBe('')
    expect(lastPoint([])).toBeNull()
  })

  it('normalizes endpoints within canvas', () => {
    const points = [
      { capturedAt: '2026-08-01T00:00:00Z', score: 0 },
      { capturedAt: '2026-08-02T00:00:00Z', score: 50 },
      { capturedAt: '2026-08-03T00:00:00Z', score: 100 },
    ]
    const path = buildPath(points, 300, 90)
    const segs = path.split(' ')
    expect(segs[0]).toBe('M')
    // 起点 y 应接近底部（90-4=86），终点 y 接近顶部（4）
    expect(Number(segs[2])).toBeGreaterThan(80)
    expect(Number(segs[segs.length - 1])).toBeLessThan(10)
    const lp = lastPoint(points, 300, 90)!
    expect(lp.x).toBe(300)
    expect(lp.y).toBeLessThan(10)
  })
})
