'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { useRouter } from '@/i18n/navigation'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { setToken } from '@/lib/auth'
import { Link } from '@/i18n/navigation'

export default function RegisterPage() {
  const t = useTranslations('auth')
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      })
      if (res.status === 409) {
        setError(t('taken'))
        return
      }
      if (!res.ok) {
        setError(t('invalid'))
        return
      }
      const d = (await res.json()) as { token: string }
      setToken(d.token)
      router.replace('/favorites')
      router.refresh()
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="container flex justify-center py-16">
      <Card className="w-full max-w-sm p-6">
        <h1 className="text-lg font-semibold">{t('register')}</h1>
        <form onSubmit={submit} className="mt-4 space-y-3">
          <Input type="email" placeholder={t('email')} value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
          <Input type="password" placeholder={t('password')} value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} autoComplete="new-password" />
          {error && <p className="text-sm text-destructive">{error}</p>}
          <Button type="submit" className="w-full" disabled={busy}>
            {t('register')}
          </Button>
        </form>
        <p className="mt-4 text-center text-sm text-muted-foreground">
          {t('hasAccount')}{' '}
          <Link href="/login" className="text-accent-strong underline underline-offset-4">
            {t('login')}
          </Link>
        </p>
      </Card>
    </div>
  )
}
