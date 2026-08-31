import { getTranslations } from 'next-intl/server'
import { setRequestLocale } from 'next-intl/server'
import { api, type Meta, type ProductList } from '@/lib/api'
import { fromSearchParams, toQuery } from '@/lib/query'
import { fmtTimeAgo } from '@/lib/format'
import { ProductFilters } from '@/components/product/filters'
import { ProductGrid } from '@/components/product/grid'
import { Risers, fetchRisers } from '@/components/product/risers'
import { Link } from '@/i18n/navigation'
import { Button } from '@/components/ui/button'

export const revalidate = 60

export default async function HomePage({
  params,
  searchParams,
}: {
  params: { locale: string }
  searchParams: Record<string, string | string[] | undefined>
}) {
  setRequestLocale(params.locale)
  const f = fromSearchParams(searchParams)
  const [list, meta, risers, t] = await Promise.all([
    api<ProductList>(`/api/products${toQuery({ ...f, pageSize: 24 })}`),
    api<Meta>('/api/meta'),
    f.page === 1 ? fetchRisers() : Promise.resolve([]),
    getTranslations({ locale: params.locale, namespace: 'home' }),
  ])

  const stale = list?.lastSyncAt ? Date.now() - new Date(list.lastSyncAt).getTime() > 30 * 60000 : false
  const hasMore = list ? list.page * list.pageSize < list.total : false

  return (
    <div className="container py-6">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">{t('title')}</h1>
        {list?.lastSyncAt && (
          <p className={`font-mono text-xs ${stale ? 'text-warning' : 'text-muted-foreground'}`}>
            {t('dataAsOf', { time: fmtTimeAgo(list.lastSyncAt, params.locale) })}
          </p>
        )}
      </div>

      {f.page === 1 && <Risers items={risers} />}

      <div className="mb-5 border-b border-border pb-5">
        <ProductFilters
          f={f}
          countries={meta?.countries ?? ['US']}
          categories={meta?.categories ?? []}
        />
      </div>

      <ProductGrid items={list?.items ?? null} state={list === null ? 'error' : 'ready'} />

      {hasMore && (
        <div className="mt-8 flex justify-center">
          <Link href={`/${toQuery({ ...f, page: f.page! + 1 })}`}>
            <Button variant="outline">{t('loadMore')}</Button>
          </Link>
        </div>
      )}
    </div>
  )
}
