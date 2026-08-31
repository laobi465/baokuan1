export function fmtPrice(p: number | null | undefined, currency = 'USD'): string {
  if (p == null) return '—'
  return new Intl.NumberFormat('en-US', { style: 'currency', currency, maximumFractionDigits: 2 }).format(p)
}

export function fmtGrowth(g: number | null | undefined): string {
  if (g == null) return '—'
  return `${g > 0 ? '+' : ''}${g.toFixed(0)}%`
}

export function fmtTimeAgo(iso: string | null | undefined, locale = 'en'): string {
  if (!iso) return '—'
  const diff = Date.now() - new Date(iso).getTime()
  const m = Math.round(diff / 60000)
  if (m < 1) return locale === 'zh' ? '刚刚' : 'just now'
  if (m < 60) return locale === 'zh' ? `${m} 分钟前` : `${m}m ago`
  const h = Math.round(m / 60)
  if (h < 24) return locale === 'zh' ? `${h} 小时前` : `${h}h ago`
  return new Date(iso).toLocaleDateString(locale === 'zh' ? 'zh-CN' : 'en-US')
}
