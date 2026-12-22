import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight, Bell, BellRing, LogOut, User } from 'lucide-react'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { fa } from '../lib/format'
import { useToast } from './ui'

/** The brick bar of every signed-in page. links: [[to, label]] */
export function TopBar({ title, subtitle, back, links = [] }) {
  const { logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [unread, setUnread] = useState(0)
  const nav = useRef(null)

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
          <div>
            <h1>{title}</h1>
            {subtitle && <small>{subtitle}</small>}
          </div>
        </div>
        <nav className="topbar-nav" ref={nav}>
          {links.map(([to, label]) => <NavLink key={to} to={to} end className="pill">{label}</NavLink>)}
          <NavLink to="/notifications" className="pill">
            <Bell size={15} /> اعلان‌ها {unread > 0 && <span className="badge">{fa(unread)}</span>}
          </NavLink>
          <PushButton />
          <NavLink to="/profile" className="pill"><User size={15} /> پروفایل</NavLink>
          <button type="button" className="pill" onClick={() => logout().then(() => navigate('/login'))}>
            <LogOut size={15} /> خروج
          </button>
        </nav>
      </div>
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
