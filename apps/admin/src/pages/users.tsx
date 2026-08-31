import { useEffect, useState } from 'react'
import { Ban, CheckCircle2, Search } from 'lucide-react'
import { api, ApiError } from '@/lib/api'
import { Badge, Button, Card, ConfirmDialog, Input, Skeleton, Table } from '@/components/ui'

interface UserRow {
  id: number
  email: string
  status: string
  plan: string
  createdAt: string
  _count: { favorites: number }
}

export function Users() {
  const [users, setUsers] = useState<UserRow[] | null>(null)
  const [search, setSearch] = useState('')
  const [error, setError] = useState('')
  const [confirm, setConfirm] = useState<UserRow | null>(null)

  const load = (s = search) => {
    const q = new URLSearchParams()
    if (s) q.set('search', s)
    setUsers(null)
    api<UserRow[]>(`/api/admin/users?${q}`)
      .then(setUsers)
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : 'Failed to load'))
  }

  useEffect(() => {
    const t = setTimeout(() => load(), 300)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search])

  const toggleStatus = async (u: UserRow) => {
    const next = u.status === 'disabled' ? 'active' : 'disabled'
    await api(`/api/admin/users/${u.id}/status`, { method: 'PUT', body: JSON.stringify({ status: next }) })
    load()
  }

  return (
    <div className="space-y-4">
      <div className="relative w-56">
        <Search size={14} className="pointer-events-none absolute left-2.5 top-2.5 text-muted-foreground" />
        <Input className="pl-8" placeholder="Search email" value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}

      {users === null ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-11" />
          ))}
        </div>
      ) : users.length === 0 ? (
        <p className="py-12 text-center text-sm text-muted-foreground">No users yet</p>
      ) : (
        <Card className="overflow-hidden">
          <Table head={['id', 'email', 'registered', 'status', 'favorites', 'actions']}>
            {users.map((u) => (
              <tr key={u.id} className="border-b border-border/60 last:border-0">
                <td className="px-3 py-2 font-mono text-[13px]">{u.id}</td>
                <td className="px-3 py-2">{u.email}</td>
                <td className="px-3 py-2 font-mono text-[13px] text-muted-foreground">
                  {new Date(u.createdAt).toISOString().slice(0, 10)}
                </td>
                <td className="px-3 py-2">
                  <Badge variant={u.status === 'active' ? 'success' : 'warning'}>{u.status}</Badge>
                </td>
                <td className="px-3 py-2 font-mono text-[13px]">{u._count.favorites}</td>
                <td className="px-3 py-2">
                  {u.status === 'active' ? (
                    <Button variant="ghost" size="sm" onClick={() => setConfirm(u)}>
                      <Ban size={14} /> Disable
                    </Button>
                  ) : (
                    <Button variant="ghost" size="sm" onClick={() => toggleStatus(u)}>
                      <CheckCircle2 size={14} /> Enable
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </Table>
        </Card>
      )}

      <ConfirmDialog
        open={confirm !== null}
        onClose={() => setConfirm(null)}
        title="Disable user"
        message={`${confirm?.email ?? ''} will be unable to log in or use favorites. This can be reverted.`}
        confirmLabel="Disable"
        danger
        onConfirm={() => {
          if (confirm) toggleStatus(confirm)
        }}
      />
    </div>
  )
}
