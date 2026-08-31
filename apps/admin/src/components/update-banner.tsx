import { useEffect, useRef, useState } from 'react'
import { api } from '@/lib/api'

interface UpdateStatusFile {
  status: 'idle' | 'running' | 'success' | 'failed' | 'rolled_back'
  step: string
  fromVersion: string
  toVersion: string
  message: string
  updatedAt?: string
}

export function UpdateBanner() {
  const [status, setStatus] = useState<UpdateStatusFile | null>(null)
  const [flash, setFlash] = useState<{ kind: 'success' | 'error'; msg: string } | null>(null)
  const seenRef = useRef<string | null>(null)

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    const tick = async () => {
      try {
        const d = await api<{ file: UpdateStatusFile | null }>('/api/admin/update/status')
        const s = d?.file ?? null
        setStatus(s)
        if (s && s.status !== 'running' && s.status !== 'idle') {
          const key = `${s.status}:${s.updatedAt ?? s.toVersion}`
          if (seenRef.current !== key) {
            seenRef.current = key
            setFlash({
              kind: s.status === 'success' ? 'success' : 'error',
              msg: s.message,
            })
            setTimeout(() => setFlash(null), 6000)
          }
        }
      } catch {
        /* ignore polling errors */
      }
      timer = setTimeout(tick, 10000)
    }
    tick()
    return () => clearTimeout(timer)
  }, [])

  if (status?.status === 'running') {
    return (
      <div className="mb-4 rounded-[6px] border border-warning/30 bg-amber-50 px-3 py-2 text-sm text-warning">
        Update in progress — actions paused
      </div>
    )
  }
  if (flash) {
    return (
      <div
        className={`mb-4 rounded-[6px] border px-3 py-2 text-sm ${
          flash.kind === 'success' ? 'border-accent/30 bg-accent-soft text-accent-strong' : 'border-destructive/30 bg-red-50 text-destructive'
        }`}
      >
        {flash.msg}
      </div>
    )
  }
  return null
}
