import { getTranslations } from 'next-intl/server'
import { ProductCard } from './product-card'
import { api, type ProductItem } from '@/lib/api'

export async function Risers({ items }: { items: ProductItem[] }) {
  const t = await getTranslations('home')
  if (!items.length) return null
  return (
    <section aria-label={t('risers')} className="mb-6">
      <h2 className="mb-2 font-mono text-xs uppercase tracking-wider text-muted-foreground">{t('risers')}</h2>
      <div className="flex gap-4 overflow-x-auto pb-1">
        {items.map((p) => (
          <div key={p.id} className="shrink-0">
            <ProductCard p={p} compact />
          </div>
        ))}
      </div>
    </section>
  )
}

export async function fetchRisers(): Promise<ProductItem[]> {
  const list = await api<{ items: ProductItem[] }>('/api/products?sort=growth&window=7d&pageSize=5')
  return list?.items ?? []
}
