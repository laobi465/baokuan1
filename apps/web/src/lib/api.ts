const BASE = process.env.API_INTERNAL_URL ?? 'http://localhost:4000'

export async function api<T>(path: string, init?: RequestInit): Promise<T | null> {
  try {
    const res = await fetch(`${BASE}${path}`, { ...init, signal: AbortSignal.timeout(8000) })
    if (!res.ok) return null
    return (await res.json()) as T
  } catch {
    return null
  }
}

export interface ProductItem {
  id: number
  slug: string
  title: string
  price: number | null
  currency: string | null
  growthPct: number | null
  platform: string
  country: string
  category: string | null
  imageUrl: string | null
  rank: number | null
  score: number
  pinned: boolean
  isNew: boolean
  firstSeenAt: string
  lastSeenAt: string
}
export interface ProductList {
  items: ProductItem[]
  total: number
  page: number
  pageSize: number
  lastSyncAt: string | null
}

export interface SnapshotPoint {
  capturedAt: string
  rank: number
  growthPct: number | null
  score: number
}

export interface ProductDetail extends ProductItem {
  url: string
  metrics: Record<string, number | string>
  snapshots: SnapshotPoint[]
  related: ProductItem[]
}

export interface Meta {
  platforms: string[]
  countries: string[]
  categories: string[]
  windows: string[]
}
