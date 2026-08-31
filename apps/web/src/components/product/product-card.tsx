'use client'

import { Image as ImageIcon } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Link } from '@/i18n/navigation'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { FavStar } from './fav-star'
import { fmtGrowth, fmtPrice } from '@/lib/format'
import type { ProductItem } from '@/lib/api'

export function ProductCard({ p, isNew = false, compact = false }: { p: ProductItem; isNew?: boolean; compact?: boolean }) {
  const t = useTranslations('product')
  const growth = p.growthPct
  return (
    <Link href={`/product/${p.slug}`} className="group block">
      <Card className={`h-full overflow-hidden transition-colors group-hover:border-zinc-400 ${compact ? 'w-40' : ''}`}>
        <div className="relative aspect-[2/3] w-full overflow-hidden bg-muted">
          {p.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={p.imageUrl} alt={p.title} className="h-full w-full object-cover" loading="lazy" width={400} height={600} />
          ) : (
            <div className="flex h-full items-center justify-center text-muted-foreground">
              <ImageIcon size={20} />
            </div>
          )}
          {p.rank != null && (
            <span className="absolute left-1.5 top-1.5 font-mono text-sm font-semibold text-white mix-blend-difference">
              {p.rank}
            </span>
          )}
          {isNew && (
            <span className="absolute right-1.5 top-1.5 rounded-[4px] bg-accent-soft px-1.5 py-0.5 font-mono text-[11px] text-accent-strong">
              {t('new')}
            </span>
          )}
          <FavStar productId={p.id} className="absolute bottom-1.5 right-1.5" />
        </div>
        <div className="p-3">
          <p className="line-clamp-2 min-h-10 text-[15px] font-medium leading-5">{p.title}</p>
          <div className="mt-2 flex items-baseline justify-between font-mono text-sm">
            <span>{fmtPrice(p.price, p.currency ?? undefined)}</span>
            <span
              className={
                growth && growth > 0
                  ? 'text-accent-strong'
                  : growth && growth < 0
                    ? 'text-destructive'
                    : 'text-muted-foreground'
              }
            >
              {fmtGrowth(growth)}
            </span>
          </div>
          <div className="mt-1.5 flex items-center justify-between font-mono text-[11px] text-muted-foreground">
            <span>
              {p.platform} · {p.country}
            </span>
            <Badge variant="outline">
              {t('score')} {p.score}
            </Badge>
          </div>
        </div>
      </Card>
    </Link>
  )
}
