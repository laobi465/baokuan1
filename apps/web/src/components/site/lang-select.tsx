'use client'

import { useLocale } from 'next-intl'
import { useTransition } from 'react'
import { usePathname, useRouter } from '@/i18n/navigation'
import { Select } from '@/components/ui/select'

export function LangSelect() {
  const locale = useLocale()
  const router = useRouter()
  const pathname = usePathname()
  const [pending, start] = useTransition()

  return (
    <Select
      aria-label="Language"
      value={locale}
      disabled={pending}
      onChange={(e) => {
        const next = e.target.value
        start(() => {
          router.replace(pathname, { locale: next })
        })
      }}
    >
      <option value="en">EN</option>
      <option value="zh">中文</option>
    </Select>
  )
}
