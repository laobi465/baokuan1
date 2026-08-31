import { Database } from 'lucide-react'
import { getTranslations } from 'next-intl/server'
import { ProductCard } from './product-card'
import { Skeleton } from '@/components/ui/skeleton'
import type { ProductItem } from '@/lib/api'

export async function ProductGrid({
  items,
  state,
}: {
  items: ProductItem[] | null
  state: 'loading' | 'ready' | 'error'
}) {
  const t = await getTranslations('home')

  if (state === 'error' || items === null) {
    return (
      <div className="flex flex-col items-center gap-3 py-16 text-muted-foreground">
        <p>{t('failed')}</p>
        <a href="?retry=1" className="text-sm text-accent-strong underline underline-offset-4">
          {t('retry')}
        </a>
      </div>
    )
  }

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 py-16 text-muted-foreground">
        <Database size={24} />
        <p className="font-medium text-foreground">{t('empty')}</p>
        <p className="text-sm">{t('emptyHint')}</p>
        <div className="mt-4 grid w-full grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i}>
              <Skeleton className="aspect-[2/3] w-full" />
              <Skeleton className="mt-2 h-4 w-3/4" />
              <Skeleton className="mt-1.5 h-4 w-1/2" />
            </div>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
      {items.map((p) => (
        <div key={p.id} className={p.isNew ? 'tp-enter' : undefined}>
          <ProductCard p={p} isNew={p.isNew} />
        </div>
      ))}
    </div>
  )
}
