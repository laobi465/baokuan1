import { useEffect, useState } from 'react'
import { AlertTriangle, Boxes, Camera, Flame } from 'lucide-react'
import { api, ApiError } from '@/lib/api'
import { Badge, Button, Card, Skeleton, Table } from '@/components/ui'

interface DashboardData {
  kpis: { products: number; new24h: number; snapshots24h: number; activeUsers: number; favorites: number; failureRate: number }
  sources: {
    sourceId: string
    status: string
    consecutiveFailures: number
    lastSuccessAt: string | null
    lastFailureAt: string | null
    lastError: string | null
  }[]
  topMovers: { title: string; platform: string; growthPct: number | null; score: number }[]
  lastSyncAt: string | null
  version: string
}

function ago(iso: string | null): string {
  if (!iso) return '—'
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000)
  if (m < 1) return 'just now'
  if (m < 60) return `${m}m ago`
  return `${Math.round(m / 60)}h ago`
}

const statusBadge = (s: string) => {
  if (s === 'healthy') return <Badge variant="success">healthy</Badge>
  if (s === 'circuit_open') return <Badge variant="danger">circuit open</Badge>
  return <Badge variant="warning">{s}</Badge>
}

export function Dashboard() {
  const [data, setData] = useState<DashboardData | null>(null)
  const [error, setError] = useState('')

  const load = () => {
    setError('')
    setData(null)
    api<DashboardData>('/api/admin/dashboard')
      .then(setData)
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : 'Failed to load'))
  }

  useEffect(load, [])

  if (error) {
    return (
      <div className="flex flex-col items-center gap-3 py-16 text-muted-foreground">
        <AlertTriangle size={24} />
        <p>{error}</p>
        <Button variant="outline" size="sm" onClick={load}>
          Retry
        </Button>
      </div>
    )
  }

  if (!data) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
        <Skeleton className="h-40" />
        <Skeleton className="h-40" />
      </div>
    )
  }

  const { kpis, sources, topMovers } = data
  const kpiItems = [
    { label: 'tracked products', value: kpis.products, icon: Boxes },
    { label: 'new 24h', value: kpis.new24h, icon: Flame },
    { label: 'snapshots 24h', value: kpis.snapshots24h, icon: Camera },
    { label: 'failure rate', value: `${kpis.failureRate}%`, icon: AlertTriangle, warn: kpis.failureRate > 5 },
  ]

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {kpiItems.map((k) => (
          <Card key={k.label} className="p-4">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <k.icon size={14} />
              {k.label}
            </div>
            <p className={`mt-2 font-mono text-2xl ${k.warn ? 'text-warning' : ''}`}>{k.value}</p>
          </Card>
        ))}
      </div>

      <Card className="p-4">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="font-mono text-xs uppercase tracking-wider text-muted-foreground">Source health</h2>
          <span className="font-mono text-xs text-muted-foreground">last sync {ago(data.lastSyncAt)}</span>
        </div>
        {sources.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">No sources configured yet</p>
        ) : (
          <Table head={['source', 'status', 'failures', 'last success', 'last error']}>
            {sources.map((s) => (
              <tr key={s.sourceId} className="border-b border-border/60 last:border-0">
                <td className="px-3 py-2 font-mono text-[13px]">{s.sourceId}</td>
                <td className="px-3 py-2">{statusBadge(s.status)}</td>
                <td className="px-3 py-2 font-mono text-[13px]">{s.consecutiveFailures}</td>
                <td className="px-3 py-2 font-mono text-[13px] text-muted-foreground">{ago(s.lastSuccessAt)}</td>
                <td className="max-w-64 truncate px-3 py-2 font-mono text-[12px] text-destructive">{s.lastError ?? '—'}</td>
              </tr>
            ))}
          </Table>
        )}
      </Card>

      {topMovers.length > 0 && (
        <Card className="p-4">
          <h2 className="mb-2 font-mono text-xs uppercase tracking-wider text-muted-foreground">Top movers (24h)</h2>
          <Table head={['title', 'platform', 'growth', 'score']}>
            {topMovers.map((m, i) => (
              <tr key={i} className="border-b border-border/60 last:border-0">
                <td className="max-w-96 truncate px-3 py-2">{m.title}</td>
                <td className="px-3 py-2 font-mono text-[13px]">{m.platform}</td>
                <td className={`px-3 py-2 font-mono text-[13px] ${m.growthPct && m.growthPct > 0 ? 'text-accent-strong' : 'text-muted-foreground'}`}>
                  {m.growthPct != null ? `+${m.growthPct.toFixed(0)}%` : '—'}
                </td>
                <td className="px-3 py-2 font-mono text-[13px]">{m.score}</td>
              </tr>
            ))}
          </Table>
        </Card>
      )}
    </div>
  )
}
