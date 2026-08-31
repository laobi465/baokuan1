export const PLATFORMS = ['tiktok', 'amazon'] as const
export const WINDOWS = ['7d', '30d', '120d'] as const

export interface FilterState {
  platform?: string
  country?: string
  category?: string
  window?: string
  page?: number
  pageSize?: number
}

export function toQuery(f: FilterState): string {
  const q = new URLSearchParams()
  for (const [k, v] of Object.entries(f)) if (v != null && v !== '' && !(k === 'page' && v === 1)) q.set(k, String(v))
  const s = q.toString()
  return s ? `?${s}` : ''
}

export function fromSearchParams(sp: Record<string, string | string[] | undefined>): FilterState {
  const one = (k: string): string | undefined => {
    const v = sp[k]
    return Array.isArray(v) ? v[0] : v
  }
  return {
    platform: one('platform'),
    country: one('country'),
    category: one('category'),
    window: one('window'),
    page: Number(one('page') ?? 1) || 1,
  }
}
