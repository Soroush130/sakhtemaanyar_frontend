import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Bell, BellRing, Building2, ClipboardList, GraduationCap, LogOut, Menu, ShoppingBag, ShoppingCart, Store, User } from 'lucide-react'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { fa } from '../lib/format'
import { Modal, useToast } from './ui'

/**
 * The brick bar of every signed-in page: who and where on the first row, the panel's pages as tabs below it
 * (a bottom bar on phones). links: [[to, label, Icon, isPhoneTab]]; heading: the page's own name.
 */
export function TopBar({ title, subtitle, heading, back, links = [], narrow, shopButton = links.length > 0 }) {
  const { logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [{ unread, shop }, setNews] = useState({ unread: 0, shop: null })
  const [menu, setMenu] = useState(null) // 'account' or 'more'
  const close = () => setMenu(null)
  const signOut = () => logout().then(() => navigate('/login'))
  const tabs = links.filter((l) => l[3])
  const rest = links.filter((l) => !l[3])
  const Title = heading ? 'strong' : 'h1'

  useEffect(() => {
    api('/notifications/unread-count/').then((d) => setNews({ unread: d.count, shop: d.shop })).catch(() => {})
  }, [location.pathname])

  return (
    <>
      <header className="topbar">
        <div className="page topbar-row">
          {back
            ? <Link to={back} className="topbar-icon" aria-label="بازگشت"><ArrowRight size={20} /></Link>
            : <Link to="/buildings?all=1" className="topbar-mark" aria-label="ساختمان‌های من" title="ساختمان‌های من"><Building2 size={22} /></Link>}
          <div className="topbar-id">
            <Title>{title || '\u00a0'}</Title>
            <small>{subtitle || '\u00a0'}</small>
          </div>
          <NavLink to="/learn" className="topbar-icon" aria-label="آموزش" title="آموزش">
            <GraduationCap size={20} />
          </NavLink>
          <NavLink to="/notifications" className="topbar-icon" aria-label="اعلان‌ها" title="اعلان‌ها">
            <Bell size={20} />{unread > 0 && <span className="badge">{fa(unread)}</span>}
          </NavLink>
          <button type="button" className="topbar-icon" aria-label="حساب من" title="حساب من" onClick={() => setMenu('account')}>
            <User size={20} />
          </button>
        </div>
        {links.length > 0 && (
          <nav className="page topbar-tabs d-none d-lg-flex" aria-label="بخش‌ها">
            {links.map(([to, label, Icon]) => <NavLink key={to} to={to} end><Icon size={17} />{label}</NavLink>)}
          </nav>
        )}
      </header>
      {shop && shopButton && <ShopDoor shop={shop} narrow={narrow} />}
      {heading && <div className={`page page-heading${narrow ? ' page-narrow' : ''}`}><h1>{heading}</h1></div>}
      {tabs.length > 0 && (
        <nav className="tabbar d-lg-none" aria-label="منوی اصلی">
          {tabs.map(([to, label, Icon]) => <NavLink key={to} to={to} end><Icon size={24} />{label}</NavLink>)}
          {rest.length > 0 && <button type="button" onClick={() => setMenu('more')}><Menu size={24} />بیشتر</button>}
        </nav>
      )}
      {menu === 'more' && (
        <Modal title="بیشتر" onClose={close}>
          <div className="menu-list">
            {rest.map(([to, label, Icon]) => <Link key={to} to={to} onClick={close}><Icon size={22} />{label}</Link>)}
          </div>
        </Modal>
      )}
      {menu === 'account' && (
        <Modal title="حساب من" onClose={close}>
          <div className="menu-list">
            {shop && <Link to="/business" onClick={close} className="menu-shop"><Store size={22} />پنل فروشگاه من{shop.todo > 0 && <span className="badge">{fa(shop.todo)}</span>}</Link>}
            <Link to="/profile" onClick={close}><User size={22} />پروفایل من</Link>
            <Link to="/buildings?all=1" onClick={close}><Building2 size={22} />ساختمان‌های من</Link>
            <span className="menu-head">خرید</span>
            <Link to="/shop" onClick={close}><ShoppingBag size={22} />فروشگاه و خدمات</Link>
            <Link to="/cart" onClick={close}><ShoppingCart size={22} />سبد خرید</Link>
            <Link to="/orders" onClick={close}><ClipboardList size={22} />خریدهای من</Link>
            <span className="menu-head">سایر</span>
            {!shop && <Link to="/business" onClick={close}><Store size={22} />ثبت فروشگاه یا شرکت خدماتی</Link>}
            <Link to="/learn" onClick={close}><GraduationCap size={22} />آموزش کار با سامانه</Link>
            <PushButton />
            <button type="button" onClick={signOut}><LogOut size={22} />خروج</button>
          </div>
        </Modal>
      )}
    </>
  )
}

const keyBytes = (base64) => {
  const raw = atob((base64 + '='.repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(raw, (c) => c.charCodeAt(0))
}

/** The way from the building panels into one's own shop, where everything about selling is done. */
function ShopDoor({ shop, narrow }) {
  return (
    <div className={`page${narrow ? ' page-narrow' : ''}`}>
      <Link to="/business" className="shop-door">
        <Store size={26} />
        <span className="flex-grow-1">
          <strong>پنل فروشگاه من</strong>
          <small>{shop.name}</small>
        </span>
        {shop.todo > 0 ? <span className="badge text-bg-danger">{fa(shop.todo)} کار منتظر شما</span> : <ArrowLeft size={20} />}
      </Link>
    </div>
  )
}

/** Offers browser notifications once, only when the server has a VAPID key. */
function PushButton() {
  const { vapidKey } = useAuth()
  const toast = useToast()
  const supported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
  const [ask, setAsk] = useState(false)
  useEffect(() => {
    // offered until this device is subscribed: signing out drops the subscription
    if (!supported || !vapidKey || Notification.permission === 'denied') return
    navigator.serviceWorker.getRegistration()
      .then((registration) => registration?.pushManager.getSubscription())
      .then((found) => setAsk(found === null))
      .catch(() => {})
  }, [supported, vapidKey])
  if (!ask) return null

  const subscribe = async () => {
    try {
      if (await Notification.requestPermission() !== 'granted') return setAsk(false)
      const registration = await navigator.serviceWorker.ready
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true, applicationServerKey: keyBytes(vapidKey),
      })
      const browser = /Firefox/.test(navigator.userAgent) ? 'firefox' : /Edg/.test(navigator.userAgent) ? 'edge'
        : /Chrome/.test(navigator.userAgent) ? 'chrome' : 'safari'
      await api('/webpush/save_information', {
        method: 'POST',
        body: { subscription: subscription.toJSON(), browser },
      })
      toast('اعلان مرورگر فعال شد.')
      setAsk(false)
    } catch {
      toast('فعال‌سازی اعلان انجام نشد.', true)
    }
  }
  return <button type="button" onClick={subscribe}><BellRing size={22} />فعال‌سازی اعلان</button>
}

/** Shows the changelog once after an admin publishes a new AppVersion. */
export function VersionToast() {
  const [info, setInfo] = useState(null)
  useEffect(() => {
    api('/public/version/')
      .then((d) => d.version && localStorage.getItem('lastSeenAppVersion') !== d.version && setInfo(d))
      .catch(() => {})
  }, [])
  if (!info) return null
  const close = () => { localStorage.setItem('lastSeenAppVersion', info.version); setInfo(null) }
  return (
    <aside className="version-note" aria-label="نسخه جدید">
      <strong>نسخه جدید {info.version}</strong>
      <p className="small my-2" style={{ whiteSpace: 'pre-line' }}>{info.changelog}</p>
      <button type="button" className="btn btn-sm btn-primary" onClick={close}>متوجه شدم</button>
    </aside>
  )
}
