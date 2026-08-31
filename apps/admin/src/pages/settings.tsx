import { useEffect, useState } from 'react'
import { Save } from 'lucide-react'
import { api, apiRaw, ApiError } from '@/lib/api'
import { Button, Card, Input, Skeleton, Switch, Textarea } from '@/components/ui'

interface SiteSettings {
  siteName: string
  domain: string
  timezone: string
  languages: string[]
  defaultIntervalMin: number
  seoTitleTemplate: string
  seoDescription: string
  robotsEnabled: boolean
  registrationEnabled: boolean
  contactEmail: string
}

const TIMEZONES = ['UTC', 'America/New_York', 'America/Los_Angeles', 'Europe/London', 'Asia/Shanghai', 'Asia/Tokyo', 'Australia/Sydney']

export function Settings() {
  const [form, setForm] = useState<SiteSettings | null>(null)
  const [dirty, setDirty] = useState(false)
  const [msg, setMsg] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  // 安全分组（改密）
  const [cur, setCur] = useState('')
  const [next, setNext] = useState('')
  const [pwMsg, setPwMsg] = useState('')

  useEffect(() => {
    api<SiteSettings>('/api/settings')
      .then((d) => {
        setForm(d)
        setDirty(false)
      })
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : 'Failed to load'))
  }, [])

  const patch = <K extends keyof SiteSettings>(k: K, v: SiteSettings[K]) => {
    setForm((f) => (f ? { ...f, [k]: v } : f))
    setDirty(true)
  }

  const save = async () => {
    if (!form) return
    setSaving(true)
    setMsg('')
    try {
      const d = await api<SiteSettings>('/api/settings/admin', { method: 'PUT', body: JSON.stringify(form) })
      setForm(d)
      setDirty(false)
      setMsg('Saved')
      setTimeout(() => setMsg(''), 3000)
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Save failed')
    } finally {
      setSaving(false)
    }
  }

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    setPwMsg('')
    const { status, body } = await apiRaw<{ message?: string }>('/api/admin/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword: cur, newPassword: next }),
    })
    if (status === 201 || status === 200) {
      setPwMsg('Password updated')
      setCur('')
      setNext('')
    } else {
      setPwMsg(body.message ?? 'Password change failed')
    }
  }

  if (error) return <p className="py-12 text-center text-sm text-destructive">{error}</p>
  if (!form) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-72" />
        <Skeleton className="h-56" />
      </div>
    )
  }

  return (
    <div className="grid max-w-3xl gap-6 lg:grid-cols-[160px_1fr]">
      <nav className="hidden space-y-1 lg:block">
        {[
          { id: 'general', label: 'General' },
          { id: 'seo', label: 'SEO' },
          { id: 'features', label: 'Features' },
          { id: 'security', label: 'Security' },
        ].map((s) => (
          <a key={s.id} href={`#${s.id}`} className="block rounded-[6px] px-2 py-1.5 text-sm text-muted-foreground hover:bg-muted hover:text-foreground">
            {s.label}
          </a>
        ))}
      </nav>

      <div className="space-y-6">
        <Card id="general" className="scroll-mt-16 p-5">
          <h2 className="mb-3 font-mono text-xs uppercase tracking-wider text-muted-foreground">General</h2>
          <div className="space-y-3">
            <label className="block">
              <span className="mb-1 block text-sm text-muted-foreground">Site name</span>
              <Input value={form.siteName} onChange={(e) => patch('siteName', e.target.value)} />
            </label>
            <label className="block">
              <span className="mb-1 block text-sm text-muted-foreground">Domain</span>
              <Input placeholder="example.com" value={form.domain} onChange={(e) => patch('domain', e.target.value)} />
              <span className="mt-1 block text-xs text-muted-foreground">Affects sitemap and SEO links only. Reverse proxy binding is configured in your BT panel.</span>
            </label>
            <label className="block">
              <span className="mb-1 block text-sm text-muted-foreground">Contact email</span>
              <Input type="email" value={form.contactEmail} onChange={(e) => patch('contactEmail', e.target.value)} />
            </label>
            <label className="block">
              <span className="mb-1 block text-sm text-muted-foreground">Timezone</span>
              <select
                className="h-9 w-full rounded-[6px] border border-border bg-white px-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
                value={form.timezone}
                onChange={(e) => patch('timezone', e.target.value)}
              >
                {TIMEZONES.map((z) => (
                  <option key={z} value={z}>
                    {z}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </Card>

        <Card id="seo" className="scroll-mt-16 p-5">
          <h2 className="mb-3 font-mono text-xs uppercase tracking-wider text-muted-foreground">SEO</h2>
          <div className="space-y-3">
            <label className="block">
              <span className="mb-1 block text-sm text-muted-foreground">Title template</span>
              <Input value={form.seoTitleTemplate} onChange={(e) => patch('seoTitleTemplate', e.target.value)} />
            </label>
            <label className="block">
              <span className="mb-1 block text-sm text-muted-foreground">Default description ({form.seoDescription.length}/160)</span>
              <Textarea rows={3} maxLength={160} value={form.seoDescription} onChange={(e) => patch('seoDescription', e.target.value)} />
            </label>
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Robots indexing enabled</span>
              <Switch checked={form.robotsEnabled} onChange={(v) => patch('robotsEnabled', v)} label="robots" />
            </div>
          </div>
        </Card>

        <Card id="features" className="scroll-mt-16 p-5">
          <h2 className="mb-3 font-mono text-xs uppercase tracking-wider text-muted-foreground">Features</h2>
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">User registration</span>
            <Switch checked={form.registrationEnabled} onChange={(v) => patch('registrationEnabled', v)} label="registration" />
          </div>
        </Card>

        <div className="flex items-center gap-3">
          <Button onClick={save} disabled={!dirty || saving}>
            <Save size={14} /> Save
          </Button>
          {msg && <span className="text-sm text-accent-strong">{msg}</span>}
        </div>

        <Card id="security" className="scroll-mt-16 p-5">
          <h2 className="mb-3 font-mono text-xs uppercase tracking-wider text-muted-foreground">Security — change password</h2>
          <form onSubmit={changePassword} className="space-y-3">
            <Input type="password" placeholder="Current password" value={cur} onChange={(e) => setCur(e.target.value)} required autoComplete="current-password" />
            <Input type="password" placeholder="New password (min 8)" value={next} onChange={(e) => setNext(e.target.value)} required minLength={8} autoComplete="new-password" />
            {pwMsg && <p className={`text-sm ${pwMsg === 'Password updated' ? 'text-accent-strong' : 'text-destructive'}`}>{pwMsg}</p>}
            <Button type="submit" variant="outline">
              Update password
            </Button>
          </form>
        </Card>
      </div>
    </div>
  )
}
