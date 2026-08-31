export interface SparkPoint {
  capturedAt: string
  score: number
}

/** 归一化点集 → polyline path（0 0 W H 坐标系）；空数据返回 '' */
export function buildPath(points: SparkPoint[], w = 320, h = 96): string {
  if (points.length === 0) return ''
  if (points.length === 1) return `M ${w / 2} ${h / 2}`
  const values = points.map((p) => p.score)
  const min = Math.min(...values)
  const max = Math.max(...values)
  const range = max - min || 1
  const stepX = w / (points.length - 1)
  return points
    .map((p, i) => {
      const x = i * stepX
      const y = h - 4 - ((p.score - min) / range) * (h - 8)
      return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`
    })
    .join(' ')
}

export function lastPoint(points: SparkPoint[], w = 320, h = 96): { x: number; y: number } | null {
  if (points.length === 0) return null
  const values = points.map((p) => p.score)
  const min = Math.min(...values)
  const max = Math.max(...values)
  const range = max - min || 1
  const p = points[points.length - 1]
  return { x: w, y: h - 4 - ((p.score - min) / range) * (h - 8) }
}
