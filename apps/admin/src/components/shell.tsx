import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import {
  Database,
  LayoutDashboard,
  Menu,
  Package,
  RefreshCw,
  Settings as SettingsIcon,
  Users,
  X,
} from 'lucide-react'
import { logout, getVersion, setVersion } from '@/lib/auth'
import { api } from '@/lib/api'
import { UpdateBanner } from './update-banner'

const NAV = [
  { group: 'Operations', items: [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/products', label: 'Products', icon: Package },
    { to: '/sources', label: 'Sources', icon: Database },
    { to: '/users', label: 'Users', icon: Users },
  ]},
  { group: 'System', items: [
    { to: '/settings', label: 'Settings', icon: SettingsIcon },
    { to: '/update', label: 'Online Update', icon: RefreshCw },
  ]},
]

const CRUMBS: Record<string, string> = {
  '/': 'Dashboard',
  '/products': 'Products',
  '/sources': 'Sources',
  '/users': 'Users',
  '/settings': 'Settings',
  '/update': 'Online Update',
}

export function Shell() {
  const loc = useLocation()
  const [open, setOpen] = useState(false)
  const [version, setVersionState] = useState(getVersion())

  useEffect(() => {
    api<{ current: string }>('/api/admin/update/check')
      .then((d) => {
        if (d?.current) {
          setVersion(d.current)
          setVersionState(d.current)
        }
      })
      .catch(() => undefined)
  }, [])

  const crumb = loc.pathname.startsWith('/products/') ? 'Product Detail' : CRUMBS[loc.pathname] ?? ''

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-12 items-center gap-2 border-b border-border px-4 font-semibold tracking-tight">
        <span className="h-1.5 w-1.5 rounded-[2px] bg-accent" aria-hidden />
        trendpick
        <span className="ml-auto text-[11px] font-normal text-muted-foreground">Admin</span>
      </div>
      <nav className="flex-1 space-y-4 overflow-y-auto p-2">
        {NAV.map((g) => (
          <div key={g.group}>
            <p className="px-2 pb-1 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">{g.group}</p>
            <div className="space-y-0.5">
              {g.items.map((it) => (
                <NavLink
                  key={it.to}
                  to={it.to}
                  end={it.to === '/'}
                  onClick={() => setOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-2 rounded-[6px] px-2 py-1.5 text-sm transition-colors ${
                      isActive ? 'bg-muted font-medium text-foreground' : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground'
                    }`
                  }
                >
                  <it.icon size={15} />
                  {it.label}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>
      <div className="border-t border-border p-3 font-mono text-[11px] text-muted-foreground">v{version ?? '—'}</div>
    </div>
  )

  return (
    <div className="flex min-h-screen">
      <aside className="hidden w-60 shrink-0 border-r border-border lg:block">{sidebar}</aside>
      {open && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-60 border-r border-border bg-background">{sidebar}</div>
          <div className="flex-1 bg-foreground/20" onClick={() => setOpen(false)}>
            <button className="mt-3 ml-3 text-background" aria-label="close">
              <X size={18} />
            </button>
          </div>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-40 flex h-12 items-center gap-3 border-b border-border bg-background/95 px-4 backdrop-blur">
          <button className="lg:hidden" onClick={() => setOpen(true)} aria-label="open menu">
            <Menu size={18} />
          </button>
          <span className="font-mono text-xs text-muted-foreground">/ {crumb}</span>
          <div className="ml-auto flex items-center gap-2">
            <span className="hidden h-2 w-2 rounded-full bg-accent sm:block" aria-hidden />
            <span className="hidden text-xs text-muted-foreground sm:block">admin</span>
            <button onClick={logout} className="rounded-[6px] px-2 py-1 text-sm text-muted-foreground hover:bg-muted hover:text-foreground">
              Log out
            </button>
          </div>
        </header>
        <main className="flex-1 p-4 sm:p-6">
          <UpdateBanner />
          <Outlet />
        </main>
      </div>
    </div>
  )
}
