'use client'

import { useTranslations } from 'next-intl'
import { usePathname, useRouter } from '@/i18n/navigation'
import { Segmented } from '@/components/ui/segmented'
import { Select } from '@/components/ui/select'
import { Button } from '@/components/ui/button'
import { toQuery, type FilterState } from '@/lib/query'

export function ProductFilters({
  f,
  countries,
  categories,
  variant = 'page',
}: {
  f: FilterState
  countries: string[]
  categories: string[]
  variant?: 'page' | 'header'
}) {
  const t = useTranslations('filter')
  const router = useRouter()
  const pathname = usePathname()

  function apply(next: Partial<FilterState>) {
    router.replace(`${pathname}${toQuery({ ...f, page: 1, ...next })}`)
  }

  const platformOptions = [
    { value: '', label: t('all') },
    { value: 'tiktok', label: 'TikTok' },
    { value: 'amazon', label: 'Amazon' },
  ]
  const windowOptions = [
    { value: '7d', label: '7d' },
    { value: '30d', label: '30d' },
    { value: '120d', label: '120d' },
  ]

  return (
    <div className={`flex flex-wrap items-center gap-2 ${variant === 'header' ? '' : ''}`}>
      <Segmented ariaLabel={t('platform')} options={platformOptions} value={f.platform ?? ''} onChange={(v) => apply({ platform: v })} />
      <Select aria-label={t('country')} value={f.country ?? ''} onChange={(e) => apply({ country: e.target.value })}>
        <option value="">{`${t('country')}: ${t('all')}`}</option>
        {countries.map((c) => (
          <option key={c} value={c}>
            {c}
          </option>
        ))}
      </Select>
      <Select aria-label={t('category')} value={f.category ?? ''} onChange={(e) => apply({ category: e.target.value })}>
        <option value="">{`${t('category')}: ${t('all')}`}</option>
        {categories.slice(0, 30).map((c) => (
          <option key={c} value={c}>
            {c}
          </option>
        ))}
      </Select>
      <Segmented ariaLabel={t('window')} options={windowOptions} value={f.window ?? '7d'} onChange={(v) => apply({ window: v })} />
      {(f.platform || f.country || f.category) && (
        <Button variant="ghost" size="sm" onClick={() => router.replace(pathname)}>
          Reset
        </Button>
      )}
    </div>
  )
}
