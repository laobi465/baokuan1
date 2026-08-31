const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

export async function fetchWithBackoff(
  url: string,
  opts: { headers?: Record<string, string>; retries?: number; minDelayMs?: number; maxDelayMs?: number } = {},
): Promise<Response> {
  const retries = opts.retries ?? 2
  const minDelay = opts.minDelayMs ?? 800
  const maxDelay = opts.maxDelayMs ?? 2400
  let lastErr: Error | undefined
  for (let attempt = 0; attempt <= retries; attempt++) {
    if (attempt > 0) await sleep(2 ** attempt * 1000)
    await sleep(minDelay + Math.random() * (maxDelay - minDelay))
    try {
      const res = await fetch(url, { headers: opts.headers, signal: AbortSignal.timeout(20000) })
      if (res.ok) return res
      if (res.status === 429 || res.status >= 500) {
        lastErr = new Error(`HTTP ${res.status}`)
        continue
      }
      return res // 4xx 不重试
    } catch (e) {
      lastErr = e as Error
    }
  }
  throw lastErr ?? new Error('fetch failed')
}
