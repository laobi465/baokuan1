import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { getToken } from '@/lib/api'
import { mustChange } from '@/lib/auth'

export function Guard() {
  const loc = useLocation()
  if (!getToken()) return <Navigate to="/login" replace />
  if (mustChange()) return <Navigate to="/login?force=1" replace state={{ from: loc }} />
  return <Outlet />
}
