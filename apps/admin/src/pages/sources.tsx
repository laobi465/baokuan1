import { useEffect, useState } from 'react'
import { Play, RefreshCcw, Save } from 'lucide-react'
import { api, ApiError } from '@/lib/api'
import { Badge, Button, Card, Input, Skeleton, Spinner, Switch } from '@/components/ui'

interface SourceItem {
  id: string
  name: string
  enabled: boolean
  intervalMin: number
  countries: string[]
  categories: string[]
  health: {
    status: string
    consecutiveFailures: number
    lastSuccessAt: string | null
    lastFailureAt: string | null
    lastError: string | null
  }
}

function ago(iso: string | null): string {
  if (!iso) return '—'
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000)
  if (m < 1) return 'just now'
  if (m < 60) return `${m}m ago`
  return `${Math.round(m / 60)}h ago`
}

export function Sources() {
  const [sources, setSources] = useState<SourceItem[] | null>(null)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState('')
  const [intervals, setIntervals] = useState<Record<string, number>>({})
  const [saved, setSaved] = useState('')

  const load = () => {
    api<SourceItem[]>('/api/admin/sources')
      .then((d) => {
        setSources(d)
        setIntervals(Object.fromEntries(d.map((s) => [s.id, s.intervalMin])))
      })
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : 'Failed to load'))
  }

  useEffect(load, [])

  const toggleEnabled = async (s: SourceItem) => {
    await api(`/api/admin/sources/${s.id}`, { method: 'PUT', body: JSON.stringify({ enabled: !s.enabled }) })
    load()
  }

  const saveInterval = async (s: SourceItem) => {
    const v = intervals[s.id]
    if (!v || v < 5 || v > 120) {
      setSaved('Interval must be between 5 and 120 minutes')
      return
    }
    await api(`/api/admin/sources/${s.id}`, { method: 'PUT', body: JSON.stringify({ intervalMin: v }) })
    setSaved('Saved — applies on next cycle')
    setTimeout(() => setSaved(''), 3000)
  }

  const runNow = async (id: string) => {
    setBusyId(id)
    try {
      await api('/api/admin/scrape/sources', { method: 'POST', body: JSON.stringify({ sourceId: id }) })
    } finally {
      setBusyId('')
      load()
    }
  }

  const resetCircuit = async (id: string) => {
    await api(`/api/admin/sources/${id}/reset`, { method: 'POST' })
    load()
  }

  if (error) return <p className="py-12 text-center text-sm text-destructive">{error}</p>
  if (!sources) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-32" />
        ))}
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {saved && <p className="text-sm text-accent-strong">{saved}</p>}
      {sources.map((s) => {
        const open = s.health.status === 'circuit_open'
        const failing = s.health.status === 'failing'
        return (
          <Card key={s.id} className={`p-5 ${open ? 'border-warning/50' : ''}`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-semibold">{s.name}</h2>
                  <Badge variant={s.enabled ? 'success' : 'outline'}>{s.enabled ? 'active' : 'disabled'}</Badge>
                  {open && <Badge variant="warning">circuit open — cooling down</Badge>}
                  {failing && <Badge variant="warning">failing</Badge>}
                </div>
                <p className="mt-0.5 font-mono text-xs text-muted-foreground">
                  {s.id} · last success {ago(s.health.lastSuccessAt)}
                  {s.health.consecutiveFailures > 0 ? ` · ${s.health.consecutiveFailures} consecutive failures` : ''}
                </p>
                {s.health.lastError && <p className="mt-1 max-w-2xl truncate font-mono text-xs text-destructive">{s.health.lastError}</p>}
              </div>
              <Switch checked={s.enabled} onChange={() => toggleEnabled(s)} label={`toggle ${s.id}`} />
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-2 text-sm text-muted-foreground">
                Frequency (min)
                <Input
                  type="number"
                  min={5}
                  max={120}
                  className="w-24"
                  value={intervals[s.id] ?? s.intervalMin}
                  onChange={(e) => setIntervals((p) => ({ ...p, [s.id]: Number(e.target.value) }))}
                />
              </label>
              <Button variant="outline" size="sm" onClick={() => saveInterval(s)}>
                <Save size={14} /> Save
              </Button>
              <Button variant="outline" size="sm" disabled={busyId === s.id} onClick={() => runNow(s.id)}>
                {busyId === s.id ? <Spinner /> : <Play size={14} />} Run now
              </Button>
              {(open || failing) && (
                <Button variant="success" size="sm" onClick={() => resetCircuit(s.id)}>
                  <RefreshCcw size={14} /> Reset circuit
                </Button>
              )}
            </div>
          </Card>
        )
      })}
    </div>
  )
}
