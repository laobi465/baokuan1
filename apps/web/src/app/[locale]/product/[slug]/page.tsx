import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { ExternalLink, Image as ImageIcon } from 'lucide-react'
import { api, type ProductDetail } from '@/lib/api'
import { fmtGrowth, fmtPrice } from '@/lib/format'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { FavStar } from '@/components/product/fav-star'
import { HistoryPanel } from '@/components/product/history-panel'
import { ProductCard } from '@/components/product/product-card'
import { Link } from '@/i18n/navigation'

export const revalidate = 300

const SITE = process.env.SITE_URL ?? 'http://localhost:3000'

export async function generateMetadata({
  params,
}: {
  params: { locale: string; slug: string }
}): Promise<Metadata> {
  const p = await api<ProductDetail>(`/api/products/${params.slug}`)
  if (!p) return { title: 'Not found' }
  const title = `${p.title} — Trend & Price History | TrendPick`
  const desc = `${p.title}: rank #${p.rank ?? '—'} on ${p.platform} ${p.country}, score ${p.score}. Track price, rank and growth history.`
  return {
    title,
    description: desc,
    alternates: {
      canonical: `/product/${params.slug}`,
      languages: { en: `/product/${p.slug}`, zh: `/zh/product/${p.slug}` },
    },
    openGraph: { title, description: desc, type: 'website', images: p.imageUrl ? [p.imageUrl] : [] },
  }
}

export default async function ProductPage({ params }: { params: { locale: string; slug: string } }) {
  setRequestLocale(params.locale)
  const p = await api<ProductDetail>(`/api/products/${params.slug}`)
  if (!p) notFound()
  const t = await getTranslations({ locale: params.locale, namespace: 'product' })
  const growth = p.growthPct

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: p.title,
    image: p.imageUrl ?? undefined,
    url: `${SITE}/product/${p.slug}`,
    offers:
      p.price != null
        ? { '@type': 'Offer', price: p.price, priceCurrency: p.currency ?? 'USD', availability: 'https://schema.org/InStock' }
        : undefined,
  }
  const breadcrumbLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: SITE },
      { '@type': 'ListItem', position: 2, name: p.platform, item: `${SITE}/?platform=${p.platform}` },
      { '@type': 'ListItem', position: 3, name: p.category ?? '' },
      { '@type': 'ListItem', position: 4, name: p.title, item: `${SITE}/product/${p.slug}` },
    ],
  }

  return (
    <div className="container py-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }} />

      <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-1.5 font-mono text-xs text-muted-foreground">
        <Link href="/" className="hover:text-foreground">
          Home
        </Link>
        <span>/</span>
        <Link href={`/?platform=${p.platform}`} className="hover:text-foreground">
          {p.platform}
        </Link>
        <span>/</span>
        <span className="max-w-40 truncate">{p.category ?? '—'}</span>
      </nav>

      <div className="flex flex-col gap-8 lg:flex-row">
        <div className="relative aspect-[2/3] w-full overflow-hidden rounded-[6px] border border-border bg-muted lg:w-96 lg:shrink-0">
          {p.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={p.imageUrl} alt={p.title} className="h-full w-full object-cover" width={384} height={576} />
          ) : (
            <div className="flex h-full items-center justify-center text-muted-foreground">
              <ImageIcon size={32} />
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-semibold tracking-tight">{p.title}</h1>
          <div className="mt-3 flex flex-wrap items-baseline gap-4">
            <span className="font-mono text-2xl">{fmtPrice(p.price, p.currency ?? undefined)}</span>
            <span
              className={`font-mono text-lg ${
                growth && growth > 0 ? 'text-accent-strong' : growth && growth < 0 ? 'text-destructive' : 'text-muted-foreground'
              }`}
            >
              {fmtGrowth(growth)}
            </span>
            <Badge variant="outline">
              {t('score')} {p.score}
            </Badge>
          </div>
          <dl className="mt-4 space-y-1 font-mono text-xs text-muted-foreground">
            <div className="flex gap-2">
              <dt>platform</dt>
              <dd className="text-foreground">{p.platform}</dd>
            </div>
            <div className="flex gap-2">
              <dt>country</dt>
              <dd className="text-foreground">{p.country}</dd>
            </div>
            <div className="flex gap-2">
              <dt>category</dt>
              <dd className="text-foreground">{p.category ?? '—'}</dd>
            </div>
            <div className="flex gap-2">
              <dt>rank</dt>
              <dd className="text-foreground">{p.rank ?? '—'}</dd>
            </div>
          </dl>
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <a href={p.url} target="_blank" rel="nofollow noopener">
              <Button variant="outline">
                <ExternalLink size={14} />
                {t('viewSource')}
              </Button>
            </a>
            <Card className="inline-flex items-center gap-2 px-3 py-1.5">
              <FavStar productId={p.id} />
              <span className="text-sm text-muted-foreground">Favorite</span>
            </Card>
          </div>
        </div>
      </div>

      <HistoryPanel snapshots={p.snapshots} />

      {p.related.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-3 font-mono text-xs uppercase tracking-wider text-muted-foreground">{t('related')}</h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {p.related.map((r) => (
              <ProductCard key={r.id} p={r} />
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
