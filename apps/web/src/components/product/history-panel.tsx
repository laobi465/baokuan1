'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { Segmented } from '@/components/ui/segmented'
import { buildPath, lastPoint } from './spark-path'
import type { SnapshotPoint } from '@/lib/api'

type Metric = 'score' | 'rank' | 'growth'

export function HistoryPanel({ snapshots }: { snapshots: SnapshotPoint[] }) {
  const t = useTranslations('product')
  const [metric, setMetric] = useState<Metric>('score')

  const points = snapshots.map((s) => ({
    capturedAt: s.capturedAt,
    score: metric === 'score' ? s.score : metric === 'rank' ? -(s.rank ?? 0) : (s.growthPct ?? 0),
  }))
  const path = buildPath(points)
  const lp = lastPoint(points)
  const recent = [...snapshots].slice(-10).reverse()

  return (
    <section className="mt-8">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-mono text-xs uppercase tracking-wider text-muted-foreground">{t('history')}</h2>
        <Segmented
          ariaLabel={t('history')}
          options={[
            { value: 'score', label: 'Score' },
            { value: 'rank', label: 'Rank' },
            { value: 'growth', label: 'Growth' },
          ]}
          value={metric}
          onChange={(v) => setMetric(v as Metric)}
        />
      </div>
      {snapshots.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">—</p>
      ) : (
        <svg viewBox="0 0 320 96" preserveAspectRatio="none" className="h-24 w-full" role="img" aria-label={t('history')}>
          <path d={path} fill="none" stroke="var(--accent)" strokeWidth="1.5" />
          {lp && <circle cx={lp.x} cy={lp.y} r="2.5" fill="var(--accent-strong)" />}
        </svg>
      )}
      {recent.length > 0 && (
        <table className="mt-3 w-full font-mono text-xs">
          <thead>
            <tr className="border-b border-border text-left text-muted-foreground">
              <th className="py-1.5 font-medium">Date</th>
              <th className="py-1.5 font-medium">Rank</th>
              <th className="py-1.5 font-medium">Growth</th>
              <th className="py-1.5 font-medium">Score</th>
            </tr>
          </thead>
          <tbody>
            {recent.map((s, i) => (
              <tr key={i} className="border-b border-border/60">
                <td className="py-1.5">{new Date(s.capturedAt).toISOString().slice(0, 10)}</td>
                <td className="py-1.5">{s.rank}</td>
                <td className="py-1.5">{s.growthPct != null ? `+${s.growthPct.toFixed(0)}%` : '—'}</td>
                <td className="py-1.5">{s.score}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  )
}
