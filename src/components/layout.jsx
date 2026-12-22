import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight, Bell, BellRing, Building2, LogOut, Menu, User } from 'lucide-react'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { fa } from '../lib/format'
import { Modal, useToast } from './ui'

/** The brick bar of every signed-in page. links: [[to, label, Icon, isPhoneTab]] */
export function TopBar({ title, subtitle, back, links = [] }) {
  const { logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [unread, setUnread] = useState(0)
  const nav = useRef(null)
  const [more, setMore] = useState(false)
  const signOut = () => logout().then(() => navigate('/login'))
  const tabs = links.filter((l) => l[3])
  const rest = links.filter((l) => !l[3])

  // On phones the menu is one scrolling row: keep the current page in view.
  useEffect(() => {
    nav.current?.querySelector('.active')?.scrollIntoView({ block: 'nearest', inline: 'center' })
  }, [location.pathname])

  useEffect(() => {
    api('/notifications/unread-count/').then((d) => setUnread(d.count)).catch(() => {})
  }, [location.pathname])

  return (
    <header className="topbar">
      <div className="page py-3">
        <div className="d-flex align-items-center gap-2 mb-2">
          {back && <Link to={back} className="pill" aria-label="بازگشت"><ArrowRight size={16} /></Link>}
          <div className="flex-grow-1">
            <h1>{title}</h1>
            {subtitle && <small>{subtitle}</small>}
          </div>
          {tabs.length > 0 && (
            <Link to="/notifications" className="pill bell d-md-none" aria-label="اعلان‌ها">
              <Bell size={18} /> {unread > 0 && <span className="badge">{fa(unread)}</span>}
            </Link>
          )}
        </div>
        <nav className={`topbar-nav${tabs.length ? ' has-tabs' : ''}`} ref={nav}>
          {links.map(([to, label]) => <NavLink key={to} to={to} end className="pill">{label}</NavLink>)}
          <NavLink to="/notifications" className="pill">
            <Bell size={15} /> اعلان‌ها {unread > 0 && <span className="badge">{fa(unread)}</span>}
          </NavLink>
          <PushButton />
          <NavLink to="/profile" className="pill"><User size={15} /> پروفایل</NavLink>
          <button type="button" className="pill" onClick={signOut}>
            <LogOut size={15} /> خروج
          </button>
        </nav>
      </div>
      {tabs.length > 0 && (
        <nav className="tabbar d-md-none" aria-label="منوی اصلی">
          {tabs.map(([to, label, Icon]) => <NavLink key={to} to={to} end><Icon size={24} />{label}</NavLink>)}
          <button type="button" onClick={() => setMore(true)}><Menu size={24} />بیشتر</button>
        </nav>
      )}
      {more && (
        <Modal title="بیشتر" onClose={() => setMore(false)}>
          <div className="menu-list">
            {rest.map(([to, label, Icon = Building2]) => <Link key={to} to={to} onClick={() => setMore(false)}><Icon size={22} />{label}</Link>)}
            <Link to="/profile"><User size={22} />پروفایل من</Link>
            <PushButton />
            <button type="button" onClick={signOut}><LogOut size={22} />خروج</button>
          </div>
        </Modal>
      )}
    </header>
  )
}

const keyBytes = (base64) => {
  const raw = atob((base64 + '='.repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(raw, (c) => c.charCodeAt(0))
}

/** Offers browser notifications once, only when the server has a VAPID key. */
function PushButton() {
  const { vapidKey } = useAuth()
  const toast = useToast()
  const supported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
  const [ask, setAsk] = useState(supported && Notification.permission === 'default')
  if (!ask || !vapidKey) return null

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
        body: { status_type: 'subscribe', subscription: subscription.toJSON(), browser, user_agent: navigator.userAgent, group: null },
      })
      toast('اعلان مرورگر فعال شد.')
      setAsk(false)
    } catch {
      toast('فعال‌سازی اعلان انجام نشد.', true)
    }
  }
  return <button type="button" className="pill" onClick={subscribe}><BellRing size={15} /> فعال‌سازی اعلان</button>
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
    <div className="toast-stack" style={{ insetInlineStart: 'auto', insetInlineEnd: '1rem' }}>
      <div className="toast-note">
        <strong>نسخه جدید {info.version}</strong>
        <p className="small my-2" style={{ whiteSpace: 'pre-line' }}>{info.changelog}</p>
        <button type="button" className="btn btn-sm btn-primary" onClick={close}>متوجه شدم</button>
      </div>
    </div>
  )
}
