import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { apiRaw, setToken } from '@/lib/api'
import { setMustChange, clearMustChange } from '@/lib/auth'
import { Button, Card, Input } from '@/components/ui'

export function Login() {
  const nav = useNavigate()
  const loc = useLocation()
  const force = new URLSearchParams(loc.search).get('force') === '1'

  const [mode, setMode] = useState<'login' | 'change'>('login')
  const [account, setAccount] = useState('')
  const [password, setPassword] = useState('')
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (force) setMode('change')
  }, [force])

  async function doLogin(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    const { status, body } = await apiRaw<{ token?: string; mustChangePassword?: boolean; message?: string }>(
      '/api/admin/auth/login',
      { method: 'POST', body: JSON.stringify({ account, password }) },
    )
    setBusy(false)
    if (status !== 201 && status !== 200) {
      setError(body.message ?? 'Login failed')
      return
    }
    if (body.token) setToken(body.token)
    setMustChange(!!body.mustChangePassword)
    if (body.mustChangePassword) {
      setMode('change')
    } else {
      clearMustChange()
      nav('/', { replace: true })
    }
  }

  async function doChange(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters')
      setBusy(false)
      return
    }
    if (newPassword !== confirm) {
      setError('Passwords do not match')
      setBusy(false)
      return
    }
    const { status, body } = await apiRaw<{ message?: string }>('/api/admin/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    })
    setBusy(false)
    if (status !== 201 && status !== 200) {
      setError(body.message ?? 'Password change failed')
      return
    }
    clearMustChange()
    nav('/', { replace: true })
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <Card className="w-full max-w-sm p-6">
        <div className="mb-5 flex items-center gap-2 font-semibold tracking-tight">
          <span className="h-1.5 w-1.5 rounded-[2px] bg-accent" aria-hidden />
          trendpick
          <span className="text-xs font-normal text-muted-foreground">Admin Console</span>
        </div>

        {mode === 'login' ? (
          <form onSubmit={doLogin} className="space-y-3">
            <Input placeholder="Account (admin email)" value={account} onChange={(e) => setAccount(e.target.value)} required autoComplete="username" />
            <Input type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" />
            {error && <p className="text-sm text-destructive">{error}</p>}
            <Button type="submit" className="w-full" disabled={busy}>
              {busy ? 'Signing in...' : 'Sign in'}
            </Button>
          </form>
        ) : (
          <form onSubmit={doChange} className="space-y-3">
            <p className="text-sm text-muted-foreground">You must set a new password before continuing.</p>
            <Input
              type="password"
              placeholder="Current password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
              autoComplete="current-password"
            />
            <Input
              type="password"
              placeholder="New password (min 8)"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
              minLength={8}
              autoComplete="new-password"
            />
            <Input
              type="password"
              placeholder="Confirm new password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              required
              autoComplete="new-password"
            />
            {error && <p className="text-sm text-destructive">{error}</p>}
            <Button type="submit" className="w-full" disabled={busy}>
              {busy ? 'Saving...' : 'Update password'}
            </Button>
          </form>
        )}
      </Card>
    </div>
  )
}
