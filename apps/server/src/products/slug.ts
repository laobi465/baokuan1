import { createHash } from 'crypto'

/** 标题转语义 slug；平台+externalId 哈希后缀防冲突 */
export function buildSlug(title: string, platform: string, externalId: string): string {
  const base =
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
      .slice(0, 60)
      .replace(/-$/, '') || 'product'
  const suffix = createHash('sha1').update(`${platform}:${externalId}`).digest('hex').slice(0, 6)
  return `${base}-${suffix}`
}
