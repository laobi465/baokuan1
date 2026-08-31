import { Navigate, Route, Routes } from 'react-router-dom'
import { Guard } from './components/guard'
import { Shell } from './components/shell'
import { Login } from './pages/login'
import { Dashboard } from './pages/dashboard'
import { Products } from './pages/products'
import { ProductDetail } from './pages/product-detail'
import { Sources } from './pages/sources'
import { Users } from './pages/users'
import { Settings } from './pages/settings'
import { UpdatePage } from './pages/update'

export function AppRouter() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<Guard />}>
        <Route element={<Shell />}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/products" element={<Products />} />
          <Route path="/products/:id" element={<ProductDetail />} />
          <Route path="/sources" element={<Sources />} />
          <Route path="/users" element={<Users />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/update" element={<UpdatePage />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
