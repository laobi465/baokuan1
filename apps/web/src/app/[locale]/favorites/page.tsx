'use client'

import { useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Star } from 'lucide-react'
import { ProductCard } from '@/components/product/product-card'
import { Skeleton } from '@/components/ui/skeleton'
import { authFetch, getToken } from '@/lib/auth'
import type { ProductItem } from '@/lib/api'

export default function FavoritesPage() {
  const t = useTranslations('fav')
  const [items, setItems] = useState<ProductItem[] | null>(null)
  const [removed, setRemoved] = useState<Set<number>>(new Set())

  useEffect(() => {
    if (!getToken()) {
      window.location.href = '/login'
      return
    }
    authFetch('/api/favorites')
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .then((d) => setItems(d.items ?? []))
      .catch(() => setItems([]))
  }, [])

  useEffect(() => {
    const onRemoved = (e: Event) => {
      const { productId } = (e as CustomEvent<{ productId: number }>).detail
      setRemoved((s) => new Set([...s, productId]))
    }
    window.addEventListener('tp-fav-removed', onRemoved)
    return () => window.removeEventListener('tp-fav-removed', onRemoved)
  }, [])

  const visible = (items ?? []).filter((p) => !removed.has(p.id))

  return (
    <div className="container py-6">
      <h1 className="mb-5 text-2xl font-semibold tracking-tight">{t('title')}</h1>
      {items === null ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i}>
              <Skeleton className="aspect-[2/3] w-full" />
              <Skeleton className="mt-2 h-4 w-3/4" />
            </div>
          ))}
        </div>
      ) : visible.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-16 text-muted-foreground">
          <Star size={24} />
          <p className="font-medium text-foreground">{t('empty')}</p>
          <p className="text-sm">{t('emptyHint')}</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
          {visible.map((p) => (
            <ProductCard key={p.id} p={p} />
          ))}
        </div>
      )}
    </div>
  )
}
