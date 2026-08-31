import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Eye, EyeOff, ExternalLink, Pin, PinOff } from 'lucide-react'
import { api, ApiError } from '@/lib/api'
import { Badge, Button, Card, Skeleton, Table } from '@/components/ui'

interface Snapshot {
  id: number
  capturedAt: string
  rank: number
  growthPct: number | null
  score: number
  metrics: Record<string, number | string>
}

interface ProductDetailData {
  id: number
  title: string
  platform: string
  country: string
  category: string
  price: number | null
  currency: string | null
  growthPct: number | null
  score: number
  pinned: boolean
  hidden: boolean
  imageUrl: string | null
  url: string
  snapshots: Snapshot[]
}

function Sparkline({ values }: { values: number[] }) {
  const path = useMemo(() => {
    if (values.length < 2) return ''
    const min = Math.min(...values)
    const max = Math.max(...values)
    const range = max - min || 1
    const w = 40
    const h = 16
    return values
      .map((v, i) => {
        const x = (i / (values.length - 1)) * w
        const y = h - 2 - ((v - min) / range) * (h - 4)
        return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`
      })
      .join(' ')
  }, [values])
  return (
    <svg viewBox="0 0 40 16" className="h-4 w-10" aria-hidden>
      {path && <path d={path} fill="none" stroke="var(--accent)" strokeWidth="1.5" />}
    </svg>
  )
}

export function ProductDetail() {
  const { id } = useParams()
  const [data, setData] = useState<ProductDetailData | null>(null)
  const [error, setError] = useState('')

  const load = () => {
    setError('')
    setData(null)
    api<ProductDetailData>(`/api/admin/products/${id}`)
      .then(setData)
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : 'Failed to load'))
  }

  useEffect(load, [id])

  const setFlag = async (body: { pinned?: boolean; hidden?: boolean }) => {
    await api(`/api/admin/products/${id}/flags`, { method: 'PUT', body: JSON.stringify(body) })
    load()
  }

  if (error) return <p className="py-12 text-center text-sm text-destructive">{error}</p>
  if (!data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-40" />
        <Skeleton className="h-64" />
      </div>
    )
  }

  const scoreSeries = data.snapshots.map((s) => s.score)

  return (
    <div className="space-y-6">
      <Link to="/products" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft size={14} /> Products
      </Link>

      <Card className="p-5">
        <div className="flex flex-col gap-4 sm:flex-row">
          {data.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={data.imageUrl} alt={data.title} className="h-48 w-32 shrink-0 rounded-[6px] object-cover" width={128} height={192} />
          ) : (
            <div className="h-48 w-32 shrink-0 rounded-[6px] bg-muted" />
          )}
          <div className="min-w-0 flex-1">
            <h1 className="text-xl font-semibold tracking-tight">{data.title}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-3 font-mono text-sm">
              <span className="text-lg">
                {data.price != null ? `${data.currency ?? '$'}${data.price.toFixed(2)}` : '—'}
              </span>
              <span className={data.growthPct && data.growthPct > 0 ? 'text-accent-strong' : 'text-muted-foreground'}>
                {data.growthPct != null ? `+${data.growthPct.toFixed(0)}%` : '—'}
              </span>
              <Badge variant="outline">score {data.score}</Badge>
              {data.pinned && <Badge variant="success">pinned</Badge>}
              {data.hidden && <Badge variant="danger">hidden</Badge>}
            </div>
            <div className="mt-2 font-mono text-xs text-muted-foreground">
              {data.platform} · {data.country} · {data.category}
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={() => setFlag({ pinned: !data.pinned })}>
                {data.pinned ? <PinOff size={14} /> : <Pin size={14} />} {data.pinned ? 'Unpin' : 'Pin'}
              </Button>
              <Button variant="outline" size="sm" onClick={() => setFlag({ hidden: !data.hidden })}>
                {data.hidden ? <Eye size={14} /> : <EyeOff size={14} />} {data.hidden ? 'Unhide' : 'Hide'}
              </Button>
              <a href={data.url} target="_blank" rel="nofollow noopener">
                <Button variant="ghost" size="sm">
                  <ExternalLink size={14} /> Source
                </Button>
              </a>
            </div>
          </div>
        </div>
      </Card>

      <Card className="p-4">
        <h2 className="mb-2 font-mono text-xs uppercase tracking-wider text-muted-foreground">Snapshot history (50)</h2>
        {data.snapshots.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">No snapshots yet</p>
        ) : (
          <Table head={['captured', 'rank', 'growth', 'score', 'trend']}>
            {data.snapshots.map((s) => (
              <tr key={s.id} className="border-b border-border/60 last:border-0">
                <td className="px-3 py-2 font-mono text-[13px]">{new Date(s.capturedAt).toISOString().replace('T', ' ').slice(0, 19)}</td>
                <td className="px-3 py-2 font-mono text-[13px]">{s.rank}</td>
                <td className="px-3 py-2 font-mono text-[13px]">{s.growthPct != null ? `+${s.growthPct.toFixed(0)}%` : '—'}</td>
                <td className="px-3 py-2 font-mono text-[13px]">{s.score}</td>
                <td className="px-3 py-2">
                  <Sparkline values={scoreSeries.slice(0, data.snapshots.indexOf(s) + 1)} />
                </td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    </div>
  )
}
