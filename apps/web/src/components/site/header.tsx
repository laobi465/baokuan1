import { getTranslations } from 'next-intl/server'
import { Link } from '@/i18n/navigation'
import { Logo } from './logo'
import { LangSelect } from './lang-select'
import { UserMenu } from './user-menu'

export async function Header() {
  return (
    <header className="sticky top-0 z-40 h-14 border-b border-border bg-background/95 backdrop-blur">
      <div className="container flex h-14 items-center justify-between gap-4">
        <Link href="/" className="shrink-0">
          <Logo />
        </Link>
        <div className="hidden flex-1 lg:block" />
        <div className="flex items-center gap-2">
          <LangSelect />
          <UserMenu />
        </div>
      </div>
    </header>
  )
}

export async function Footer() {
  const t = await getTranslations('footer')
  return (
    <footer className="border-t border-border">
      <div className="container flex h-12 items-center justify-between font-mono text-xs text-muted-foreground">
        <span>trendpick · © 2026</span>
        <div className="flex items-center gap-4">
          <Link href="/legal/privacy" className="hover:text-foreground">
            {t('privacy')}
          </Link>
          <Link href="/legal/terms" className="hover:text-foreground">
            {t('terms')}
          </Link>
          <a href="/sitemap.xml" className="hover:text-foreground">
            {t('sitemap')}
          </a>
        </div>
      </div>
    </footer>
  )
}
