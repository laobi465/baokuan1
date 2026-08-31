'use client'

import { useState } from 'react'
import { Star } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Link } from '@/i18n/navigation'
import { Dialog } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { authFetch, getToken } from '@/lib/auth'

export function FavStar({
  productId,
  active = false,
  className = '',
}: {
  productId: number
  active?: boolean
  className?: string
}) {
  const t = useTranslations('fav')
  const [fav, setFav] = useState(active)
  const [prompt, setPrompt] = useState(false)

  async function toggle(e: React.MouseEvent) {
    e.preventDefault()
    e.stopPropagation()
    if (!getToken()) {
      setPrompt(true)
      return
    }
    const next = !fav
    setFav(next)
    const res = next
      ? await authFetch('/api/favorites', { method: 'POST', body: JSON.stringify({ productId }) })
      : await authFetch(`/api/favorites/${productId}`, { method: 'DELETE' })
    if (!res.ok) setFav(!next)
    else if (!next) window.dispatchEvent(new CustomEvent('tp-fav-removed', { detail: { productId } }))
  }

  return (
    <>
      <button
        type="button"
        aria-label="favorite"
        aria-pressed={fav}
        onClick={toggle}
        className={`rounded-[4px] bg-white/90 p-1 shadow-sm transition-colors ${className}`}
      >
        <Star size={14} className={fav ? 'fill-accent text-accent' : 'text-muted-foreground'} />
      </button>
      <Dialog open={prompt} onClose={() => setPrompt(false)} title={t('save')}>
        <p>{t('loginRequired')}</p>
        <div className="mt-4 flex gap-2">
          <Link href="/login">
            <Button size="sm" variant="outline">
              Log in
            </Button>
          </Link>
          <Link href="/register">
            <Button size="sm">Create account</Button>
          </Link>
        </div>
      </Dialog>
    </>
  )
}
