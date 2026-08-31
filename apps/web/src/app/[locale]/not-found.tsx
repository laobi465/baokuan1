'use client'

import { useTranslations } from 'next-intl'
import { Link } from '@/i18n/navigation'
import { Button } from '@/components/ui/button'

export default function NotFound() {
  const t = useTranslations('notFound')
  return (
    <div className="container flex flex-col items-center gap-4 py-24">
      <p className="font-mono text-6xl font-semibold text-muted-foreground/60">404</p>
      <p className="text-sm text-muted-foreground">{t('title')}</p>
      <Link href="/">
        <Button variant="outline">{t('back')}</Button>
      </Link>
    </div>
  )
}
