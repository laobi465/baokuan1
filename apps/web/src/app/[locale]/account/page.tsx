'use client'

import { useEffect, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { useRouter } from '@/i18n/navigation'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { authFetch, getToken } from '@/lib/auth'

export default function AccountPage() {
  const t = useTranslations('auth')
  const locale = useLocale()
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [msg, setMsg] = useState('')

  useEffect(() => {
    if (!getToken()) {
      window.location.href = '/login'
      return
    }
    authFetch('/api/auth/me')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setEmail(d?.email ?? ''))
      .catch(() => undefined)
  }, [])

  async function changePassword(e: React.FormEvent) {
    e.preventDefault()
    setMsg('')
    const res = await authFetch('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword: current, newPassword: next }),
    })
    if (res.ok) {
      setMsg(t('changed'))
      setCurrent('')
      setNext('')
    } else {
      setMsg(t('invalid'))
    }
  }

  return (
    <div className="container max-w-lg py-8">
      <h1 className="mb-5 text-2xl font-semibold tracking-tight">{email || '—'}</h1>
      <Card className="p-5">
        <h2 className="text-sm font-semibold">{t('changePassword')}</h2>
        <form onSubmit={changePassword} className="mt-3 space-y-3">
          <Input type="password" placeholder={t('currentPassword')} value={current} onChange={(e) => setCurrent(e.target.value)} required autoComplete="current-password" />
          <Input type="password" placeholder={t('newPassword')} value={next} onChange={(e) => setNext(e.target.value)} required minLength={6} autoComplete="new-password" />
          {msg && <p className="text-sm text-accent-strong">{msg}</p>}
          <Button type="submit">{t('changePassword')}</Button>
        </form>
      </Card>
      <div className="mt-4 flex items-center gap-2">
        <span className="text-sm text-muted-foreground">Language</span>
        <Select
          value={locale}
          onChange={(e) => router.replace('/account', { locale: e.target.value })}
        >
          <option value="en">EN</option>
          <option value="zh">中文</option>
        </Select>
      </div>
    </div>
  )
}
