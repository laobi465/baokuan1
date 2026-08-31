import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Eye, EyeOff, Pin, PinOff, Search } from 'lucide-react'
import { api, ApiError } from '@/lib/api'
import { Badge, Button, Card, Input, Select, Skeleton, Table } from '@/components/ui'

interface ProductRow {
  id: number
  title: string
  platform: string
  country: string
  price: number | null
  growthPct: number | null
  score: number
  pinned: boolean
  hidden: boolean
  imageUrl: string | null
}

interface ListResp {
  items: ProductRow[]
  total: number
  page: number
  pageSize: number
}

const fmtMoney = (p: number | null) => (p == null ? '—' : `$${p.toFixed(2)}`)
const fmtGrowth = (g: number | null) => (g == null ? '—' : `${g > 0 ? '+' : ''}${g.toFixed(0)}%`)

export function Products() {
  const [items, setItems] = useState<ProductRow[] | null>(null)
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [platform, setPlatform] = useState('')
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')

  const load = (p = page, s = search, pl = platform, st = status) => {
    const q = new URLSearchParams({ page: String(p) })
    if (s) q.set('search', s)
    if (pl) q.set('platform', pl)
    if (st) q.set('status', st)
    api<ListResp>(`/api/admin/products?${q}`)
      .then((d) => {
        setItems(d.items)
        setTotal(d.total)
        setPage(d.page)
      })
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : 'Failed to load'))
  }

  useEffect(() => {
    setItems(null)
    load(1)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [platform, status])

  useEffect(() => {
    const t = setTimeout(() => load(1, search), 300)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search])

  const setFlag = async (id: number, body: { pinned?: boolean; hidden?: boolean }) => {
    await api(`/api/admin/products/${id}/flags`, { method: 'PUT', body: JSON.stringify(body) })
    load()
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative">
          <Search size={14} className="pointer-events-none absolute left-2.5 top-2.5 text-muted-foreground" />
          <Input className="w-56 pl-8" placeholder="Search title" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select value={platform} onChange={(e) => setPlatform(e.target.value)}>
          <option value="">Platform: all</option>
          <option value="tiktok">tiktok</option>
          <option value="amazon">amazon</option>
        </Select>
        <Select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">Status: all</option>
          <option value="normal">normal</option>
          <option value="pinned">pinned</option>
          <option value="hidden">hidden</option>
        </Select>
        {error && <span className="text-sm text-destructive">{error}</span>}
      </div>

      {items === null ? (
        <div className="space-y-2">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-12" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <p className="py-12 text-center text-sm text-muted-foreground">No products match</p>
      ) : (
        <Card className="overflow-hidden">
          <Table head={['', 'title', 'platform', 'price', 'growth', 'score', 'status', 'actions']}>
            {items.map((p) => (
              <tr key={p.id} className="border-b border-border/60 last:border-0 hover:bg-muted/40">
                <td className="px-3 py-2">
                  {p.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.imageUrl} alt="" className="h-14 w-10 rounded-[4px] object-cover" width={40} height={56} />
                  ) : (
                    <div className="h-14 w-10 rounded-[4px] bg-muted" />
                  )}
                </td>
                <td className="max-w-72 truncate px-3 py-2">
                  <Link to={`/products/${p.id}`} className="hover:text-accent-strong">
                    {p.title}
                  </Link>
                  <div className="font-mono text-[11px] text-muted-foreground">
                    {p.platform} · {p.country}
                  </div>
                </td>
                <td className="px-3 py-2 font-mono text-[13px]">{p.platform}</td>
                <td className="px-3 py-2 font-mono text-[13px]">{fmtMoney(p.price)}</td>
                <td className={`px-3 py-2 font-mono text-[13px] ${p.growthPct && p.growthPct > 0 ? 'text-accent-strong' : 'text-muted-foreground'}`}>
                  {fmtGrowth(p.growthPct)}
                </td>
                <td className="px-3 py-2 font-mono text-[13px]">{p.score}</td>
                <td className="px-3 py-2">
                  {p.pinned && <Badge variant="success">pinned</Badge>}
                  {p.hidden && <Badge variant="danger">hidden</Badge>}
                  {!p.pinned && !p.hidden && <Badge variant="outline">normal</Badge>}
                </td>
                <td className="px-3 py-2">
                  <div className="flex gap-1">
                    <Button variant="ghost" size="sm" title={p.pinned ? 'Unpin' : 'Pin'} onClick={() => setFlag(p.id, { pinned: !p.pinned })}>
                      {p.pinned ? <PinOff size={14} /> : <Pin size={14} />}
                    </Button>
                    <Button variant="ghost" size="sm" title={p.hidden ? 'Unhide' : 'Hide'} onClick={() => setFlag(p.id, { hidden: !p.hidden })}>
                      {p.hidden ? <Eye size={14} /> : <EyeOff size={14} />}
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </Table>
        </Card>
      )}

      <div className="flex items-center gap-2 font-mono text-xs text-muted-foreground">
        <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => load(page - 1)}>
          Prev
        </Button>
        <span>
          {page} / {Math.max(1, Math.ceil(total / 20))} ({total})
        </span>
        <Button variant="outline" size="sm" disabled={page * 20 >= total} onClick={() => load(page + 1)}>
          Next
        </Button>
      </div>
    </div>
  )
}
