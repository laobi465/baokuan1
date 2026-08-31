'use client'

import { useEffect, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Link, useRouter } from '@/i18n/navigation'
import { Button } from '@/components/ui/button'
import { clearToken, getToken } from '@/lib/auth'

export function UserMenu() {
  const t = useTranslations('nav')
  const router = useRouter()
  const [email, setEmail] = useState<string | null>(null)
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!getToken()) return
    fetch('/api/auth/me', { headers: { Authorization: `Bearer ${getToken() ?? ''}` } })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setEmail(d?.email ?? null))
      .catch(() => undefined)
  }, [])

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [])

  if (!email) {
    return (
      <div className="flex items-center gap-2">
        <Link href="/login">
          <Button variant="outline" size="sm">
            {t('login')}
          </Button>
        </Link>
        <Link href="/register">
          <Button size="sm">{t('signup')}</Button>
        </Link>
      </div>
    )
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="flex h-8 w-8 items-center justify-center rounded-full bg-foreground font-mono text-xs text-background"
      >
        {email.slice(0, 2).toUpperCase()}
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-10 z-50 w-40 rounded-[6px] border border-border bg-white p-1 shadow-sm">
          <Link href="/favorites" className="block rounded-[4px] px-2 py-1.5 text-sm hover:bg-muted" onClick={() => setOpen(false)}>
            {t('favorites')}
          </Link>
          <Link href="/account" className="block rounded-[4px] px-2 py-1.5 text-sm hover:bg-muted" onClick={() => setOpen(false)}>
            {t('account')}
          </Link>
          <button
            type="button"
            className="block w-full rounded-[4px] px-2 py-1.5 text-left text-sm hover:bg-muted"
            onClick={() => {
              clearToken()
              setEmail(null)
              setOpen(false)
              router.replace('/')
              router.refresh()
            }}
          >
            {t('logout')}
          </button>
        </div>
      )}
    </div>
  )
}
