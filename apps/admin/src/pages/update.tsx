import { useEffect, useRef, useState } from 'react'
import { Check, RefreshCw } from 'lucide-react'
import { api, ApiError } from '@/lib/api'
import { Badge, Button, Card, ConfirmDialog, Select, Skeleton, Spinner, Table } from '@/components/ui'

interface CheckResp {
  current: string
  latest: string | null
  updateAvailable: boolean
  notes: string
  url: string | null
}

interface UpdateFile {
  status: 'idle' | 'running' | 'success' | 'failed' | 'rolled_back'
  step: string
  fromVersion: string
  toVersion: string
  message: string
}

interface HistoryRow {
  id: number
  fromVersion: string
  toVersion: string
  status: string
  startedAt: string
  finishedAt: string | null
}

const STEPS = ['pull', 'backup', 'restart', 'verify']

export function UpdatePage() {
  const [tab, setTab] = useState<'update' | 'history'>('update')
  const [check, setCheck] = useState<CheckResp | null>(null)
  const [file, setFile] = useState<UpdateFile | null>(null)
  const [history, setHistory] = useState<HistoryRow[] | null>(null)
  const [error, setError] = useState('')
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [running, setRunning] = useState(false)
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const refresh = () => {
    api<CheckResp>('/api/admin/update/check')
      .then(setCheck)
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : 'Failed'))
  }

  useEffect(() => {
    refresh()
    return () => {
      if (pollRef.current) clearInterval(pollRef.current)
    }
  }, [])

  const startPoll = () => {
    if (pollRef.current) clearInterval(pollRef.current)
    pollRef.current = setInterval(async () => {
      try {
        const d = await api<{ file: UpdateFile | null }>('/api/admin/update/status')
        setFile(d?.file ?? null)
        const s = d?.file?.status
        if (s && s !== 'running') {
          if (pollRef.current) clearInterval(pollRef.current)
          setRunning(false)
          refresh()
        }
      } catch {
        /* ignore */
      }
    }, 2000)
  }

  const execute = async () => {
    setConfirmOpen(false)
    setRunning(true)
    try {
      await api('/api/admin/update/execute', { method: 'POST', body: JSON.stringify({ version: check?.latest }) })
      startPoll()
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Update failed to start')
      setRunning(false)
    }
  }

  const loadHistory = async () => {
    setHistory(null)
    api<HistoryRow[]>('/api/admin/update/history').then(setHistory).catch(() => setHistory([]))
  }

  const onTab = (t: 'update' | 'history') => {
    setTab(t)
    if (t === 'history') loadHistory()
  }

  const activeStep = file?.status === 'running' ? STEPS.indexOf(file.step) : -1
  const done = file?.status === 'success'
  const failed = file?.status === 'failed' || file?.status === 'rolled_back'

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-1">
        {(
          [
            ['update', 'Update'],
            ['history', 'History'],
          ] as const
        ).map(([v, label]) => (
          <button
            key={v}
            onClick={() => onTab(v)}
            className={`rounded-[4px] px-3 py-1 text-sm font-medium ${
              tab === v ? 'bg-foreground text-background' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}

      {tab === 'update' ? (
        check === null ? (
          <Skeleton className="h-56" />
        ) : (
          <Card className="p-5">
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-mono text-2xl">{check.current}</span>
              <span className="text-muted-foreground">→</span>
              <span className={`font-mono text-2xl ${check.updateAvailable ? 'text-accent-strong' : 'text-muted-foreground'}`}>
                {check.latest ?? '—'}
              </span>
              {check.updateAvailable ? <Badge variant="success">update available</Badge> : <Badge variant="outline">up to date</Badge>}
            </div>

            {check.notes && (
              <pre className="mt-4 max-h-48 overflow-auto whitespace-pre-wrap rounded-[6px] bg-muted p-3 font-mono text-xs leading-5">
                {check.notes}
              </pre>
            )}

            <div className="mt-4 flex items-center gap-2">
              <Button onClick={() => setConfirmOpen(true)} disabled={!check.updateAvailable || running || file?.status === 'running'}>
                {running || file?.status === 'running' ? <Spinner /> : <RefreshCw size={14} />}
                {check.updateAvailable ? `Update to ${check.latest}` : 'Check again'}
              </Button>
              <Button variant="outline" onClick={refresh}>
                Check for updates
              </Button>
            </div>

            {file?.status === 'running' && (
              <div className="mt-5">
                <div className="flex items-center gap-2">
                  {STEPS.map((s, i) => (
                    <div key={s} className="flex items-center gap-2">
                      <span
                        className={`flex h-6 w-6 items-center justify-center rounded-full border text-[11px] ${
                          i < activeStep
                            ? 'border-accent bg-accent-soft text-accent-strong'
                            : i === activeStep
                              ? 'border-warning bg-amber-50 text-warning'
                              : 'border-border text-muted-foreground'
                        }`}
                      >
                        {i < activeStep ? <Check size={12} /> : i === activeStep ? <Spinner className="h-3 w-3" /> : i + 1}
                      </span>
                      <span className="font-mono text-xs text-muted-foreground">{s}</span>
                      {i < STEPS.length - 1 && <span className="h-px w-6 bg-border" />}
                    </div>
                  ))}
                </div>
                <p className="mt-3 font-mono text-xs text-muted-foreground">{file.message}</p>
              </div>
            )}

            {done && (
              <div className="mt-4 rounded-[6px] border border-accent/30 bg-accent-soft px-3 py-2 text-sm text-accent-strong">
                Updated to {file.toVersion}
              </div>
            )}
            {failed && (
              <div className="mt-4 rounded-[6px] border border-destructive/30 bg-red-50 px-3 py-2 text-sm text-destructive">
                <pre className="whitespace-pre-wrap font-mono text-xs">{file.message}</pre>
              </div>
            )}
          </Card>
        )
      ) : history === null ? (
        <Skeleton className="h-40" />
      ) : history.length === 0 ? (
        <p className="py-12 text-center text-sm text-muted-foreground">No update history</p>
      ) : (
        <Card className="overflow-hidden">
          <Table head={['from', 'to', 'status', 'started', 'finished']}>
            {history.map((h) => (
              <tr key={h.id} className="border-b border-border/60 last:border-0">
                <td className="px-3 py-2 font-mono text-[13px]">{h.fromVersion}</td>
                <td className="px-3 py-2 font-mono text-[13px]">{h.toVersion}</td>
                <td className="px-3 py-2">
                  <Badge variant={h.status === 'success' ? 'success' : h.status === 'running' ? 'warning' : 'danger'}>{h.status}</Badge>
                </td>
                <td className="px-3 py-2 font-mono text-[13px] text-muted-foreground">{new Date(h.startedAt).toLocaleString()}</td>
                <td className="px-3 py-2 font-mono text-[13px] text-muted-foreground">{h.finishedAt ? new Date(h.finishedAt).toLocaleString() : '—'}</td>
              </tr>
            ))}
          </Table>
        </Card>
      )}

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Start update"
        message={`A database backup (pg_dump) will be taken before pulling ${check?.latest ?? ''} and restarting services. The site may be briefly unavailable.`}
        confirmLabel="Update"
        onConfirm={execute}
      />
    </div>
  )
}
