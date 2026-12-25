import { lazy, Suspense } from 'react'
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { VersionToast } from './components/layout'
import { useSeo } from './lib/seo'
import { useAuth } from './lib/auth'
import { Notifications, Profile } from './pages/account'
import Announcements from './pages/announcements'
import Book from './pages/book'
import Cart from './pages/cart'
import Market, { Seller } from './pages/market'
import Orders, { OrderPage } from './pages/orders'
import { ShopProduct, ShopProducts, ShopStore, ShopStores } from './pages/shop'
import { Login } from './pages/auth'
import SelectBuilding from './pages/buildings'
import { Events, MaintenanceDetail, MaintenanceList } from './pages/community'
import CompleteMembership from './pages/complete'
import Learn from './pages/learn'
import Costs from './pages/costs'
import Pay from './pages/pay'
import Settings from './pages/settings'
import Subscription from './pages/subscription'
import Landing from './pages/landing'
import { Privacy, Terms } from './pages/legal'
import { ManagerDashboard, Memberships, PaymentHistory, Units } from './pages/manager'
import Report from './pages/report'
import ResidentDashboard from './pages/resident'

// downloaded only by those who open it
const Panel = lazy(() => import('./panel'))
const ShopPanel = lazy(() => import('./shop-panel'))

/** Signed-in pages. The server enforces access; this only sends visitors to the login page. */
function Private({ children }) {
  const { user } = useAuth()
  const location = useLocation()
  return user ? children : <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
}

const PRIVATE = [
  ['/buildings', <SelectBuilding />],
  ['/join/:code', <SelectBuilding />],
  ['/complete/:requestId', <CompleteMembership />],
  ['/profile', <Profile />],
  ['/market', <Market />],
  ['/market/:businessId', <Seller />],
  ['/orders', <Orders />],
  ['/orders/:orderId', <OrderPage />],
  ['/learn', <Learn />],
  ['/notifications', <Notifications />],
  ['/buildings/:buildingId/manage', <ManagerDashboard />],
  ['/buildings/:buildingId/units', <Units />],
  ['/buildings/:buildingId/memberships', <Memberships />],
  ['/buildings/:buildingId/payments', <PaymentHistory />],
  ['/buildings/:buildingId/report', <Report />],
  ['/buildings/:buildingId/costs', <Costs />],
  ['/buildings/:buildingId/settings', <Settings />],
  ['/buildings/:buildingId/subscription', <Subscription />],
  ['/units/:unitId/pay', <Pay />],
  ['/buildings/:buildingId/maintenance', <MaintenanceList />],
  ['/buildings/:buildingId/events', <Events />],
  ['/buildings/:buildingId/announcements', <Announcements />],
  ['/units/:unitId', <ResidentDashboard />],
  ['/units/:unitId/maintenance', <MaintenanceList />],
  ['/units/:unitId/events', <Events />],
  ['/units/:unitId/announcements', <Announcements />],
  ['/maintenance/:requestId', <MaintenanceDetail />],
]

export default function App() {
  const { ready, user, error, refresh } = useAuth()
  const location = useLocation()
  useSeo(location.pathname)
  if (!ready) return <div className="text-center muted py-5">در حال بارگذاری…</div>
  if (error && !user && location.pathname !== '/') {
    return (
      <div className="alert alert-danger m-3" role="alert">
        {error.message} <button type="button" className="btn btn-sm btn-outline-danger" onClick={refresh}>تلاش دوباره</button>
      </div>
    )
  }
  return (
    <>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/terms" element={<Terms />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/shop" element={<ShopProducts />} />
        <Route path="/shop/stores" element={<ShopStores />} />
        <Route path="/shop/stores/:businessId" element={<ShopStore key={location.pathname} />} />
        <Route path="/shop/products/:listingId" element={<ShopProduct key={location.pathname} />} />
        <Route path="/shop/book/:listingId" element={<Book key={location.pathname} />} />
        <Route path="/cart" element={<Cart />} />
        {/* not keyed by URL like the pages below: its frame and menu stay while its pages change */}
        <Route path="/business/*" element={<Private><Suspense fallback={<div className="text-center muted py-5">در حال بارگذاری…</div>}><ShopPanel /></Suspense></Private>} />
        <Route path="/panel/*" element={<Suspense fallback={<div className="text-center muted py-5">در حال بارگذاری…</div>}><Panel /></Suspense>} />
        {/* old addresses: signing up and signing in are now the same page */}
        <Route path="/register" element={<Navigate to="/login" replace state={location.state} />} />
        <Route path="/forgot-password" element={<Navigate to="/login" replace />} />
        {PRIVATE.map(([path, page]) => (
          // keyed by URL so a page never keeps state from another building or unit
          <Route key={path} path={path} element={<Private><div key={location.pathname}>{page}</div></Private>} />
        ))}
        <Route path="*" element={<main className="auth"><div className="card text-center"><h1 className="h4">این صفحه پیدا نشد</h1><Link to="/">بازگشت به صفحه اصلی</Link></div></main>} />
      </Routes>
      {!location.pathname.startsWith('/panel') && <VersionToast />}
    </>
  )
}
