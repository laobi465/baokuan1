import { describe, expect, it, vi } from 'vitest'
import { RawProduct } from '@trendpick/shared'
import { IngestService } from './ingest.service'

function makeRaw(over: Partial<RawProduct> = {}): RawProduct {
  return {
    sourceId: 'tiktok-top',
    platform: 'tiktok',
    externalId: 'E1',
    title: 'Test Product',
    url: 'https://t.com/1',
    imageUrl: 'https://t.com/1.jpg',
    price: 19.9,
    currency: 'USD',
    country: 'US',
    category: 'Kitchen',
    rank: 1,
    growthPct: 100,
    window: '7d',
    metrics: {},
    ...over,
  }
}

function makePrisma() {
  const store: any[] = []
  const snapStore: any[] = []
  return {
    store,
    snapStore,
    product: {
      findUnique: vi.fn(({ where: { platform_externalId: key } }: any) =>
        store.find((p) => p.platform === key.platform && p.externalId === key.externalId) ?? null,
      ),
      create: vi.fn(async ({ data }: any) => {
        const p = { id: store.length + 1, ...data }
        store.push(p)
        return p
      }),
      update: vi.fn(async ({ where: { id }, data }: any) => {
        const p = store.find((x) => x.id === id)
        Object.assign(p, data)
        return p
      }),
      deleteMany: vi.fn(async () => ({ count: 0 })),
    },
    productSnapshot: {
      create: vi.fn(async ({ data }: any) => {
        const s = { id: snapStore.length + 1, ...data }
        snapStore.push(s)
        return s
      }),
      findMany: vi.fn(async () => [{ capturedAt: new Date() }]),
      deleteMany: vi.fn(async () => ({ count: 0 })),
    },
  } as any
}

describe('IngestService.ingest', () => {
  it('creates new product with snapshot and score', async () => {
    const prisma = makePrisma()
    const svc = new IngestService(prisma)
    const r = await svc.ingest([makeRaw()])
    expect(r.inserted).toBe(1)
    expect(prisma.productSnapshot.create).toHaveBeenCalled()
    expect(prisma.store[0].score).toBeGreaterThan(0)
  })

  it('updates existing product instead of duplicating', async () => {
    const prisma = makePrisma()
    const svc = new IngestService(prisma)
    await svc.ingest([makeRaw({ rank: 1 })])
    await svc.ingest([makeRaw({ rank: 3, growthPct: 50 })])
    expect(prisma.store).toHaveLength(1)
    expect(prisma.store[0].rank).toBe(3)
    expect(prisma.product.create).toHaveBeenCalledTimes(1)
  })
})
