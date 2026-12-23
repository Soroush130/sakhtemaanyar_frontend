/* The admin panel (/panel): its own sign-in, menu and pages. The server enforces every permission. */
import { useCallback, useEffect, useState } from 'react'
import { Link, NavLink, Route, Routes, useLocation, useParams } from 'react-router-dom'
import { House, LogOut, Menu, MessageSquare, X } from 'lucide-react'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { fa, latin } from '../lib/format'
import { useApi, useTitle } from '../lib/hooks'
import { Field, Load, Submit, useSubmit } from '../components/ui'
import ListPage from './list'
import RecordPage from './record'
import SmsPage from './sms'
import './panel.css'

export default function Panel() {
  const [admin, setAdmin] = useState({ ready: false, user: null, error: null })
  const check = useCallback(() => api('/panel/me/')
    .then((d) => setAdmin({ ready: true, user: d.user, error: null }))
    .catch((error) => setAdmin((s) => ({ ...s, ready: true, error }))), [])

  useEffect(() => {
    check()
    window.addEventListener('sy:forbidden', check) // the session may have expired
    return () => window.removeEventListener('sy:forbidden', check)
  }, [check])

  if (!admin.ready) return <div className="text-center muted py-5">در حال بارگذاری…</div>
  if (!admin.user) {
    if (admin.error) return <div className="alert alert-danger m-3">{admin.error.message}</div>
    return <SignIn onDone={(user) => setAdmin({ ready: true, user, error: null })} />
  }
  return <Shell user={admin.user} onSignOut={() => setAdmin({ ready: true, user: null, error: null })} />
}

function SignIn({ onDone }) {
  const { refresh } = useAuth()
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  useTitle('ورود مدیر')
  const { submit, busy } = useSubmit(async () => {
    const data = await api('/panel/login/', { method: 'POST', body: { phone: latin(phone), password } })
    await refresh()
    onDone(data.user)
  })
  return (
    <main className="auth">
      <div className="card">
        <h1 className="h4 fw-bold text-center mb-3">ورود به پنل مدیریت</h1>
        <form onSubmit={submit}>
          <Field label="شماره موبایل" dir="ltr" inputMode="numeric" autoComplete="username" value={phone} onChange={setPhone} autoFocus />
          <Field label="رمز عبور" type="password" dir="ltr" autoComplete="current-password" value={password} onChange={setPassword} />
          <Submit busy={busy}>ورود</Submit>
        </form>
        <p className="text-center small mt-3 mb-0"><Link to="/">بازگشت به سایت</Link></p>
      </div>
    </main>
  )
}

function Shell({ user, onSignOut }) {
  const state = useApi('/panel/schema/')
  const location = useLocation()
  const { logout } = useAuth()
  const [open, setOpen] = useState(false)
  useEffect(() => { setOpen(false); window.scrollTo(0, 0) }, [location.pathname])

  const signOut = () => logout().then(onSignOut)

  return (
    <Load state={state}>
      {({ resources }) => {
        const sections = [...new Set(resources.map((r) => r.section))]
        return (
          <div className="panel">
            <header className="panel-bar">
              <button type="button" className="pill d-lg-none" onClick={() => setOpen(!open)} aria-expanded={open} aria-label="منو">
                {open ? <X size={18} /> : <Menu size={18} />}
              </button>
              <Link to="/panel" className="panel-title">پنل مدیریت</Link>
              <span className="panel-user d-none d-sm-inline">{user.full_name || user.phone}</span>
              <Link to="/" className="pill">سایت</Link>
              <button type="button" className="pill" onClick={signOut}><LogOut size={15} /> خروج</button>
            </header>
            <nav className={`panel-menu${open ? ' open' : ''}`} aria-label="منوی پنل">
              <NavLink to="/panel" end><House size={16} /> پیشخوان</NavLink>
              {user.is_superuser && <NavLink to="/panel/sms"><MessageSquare size={16} /> پیامک و کد ورود</NavLink>}
              {sections.map((section) => (
                <div key={section}>
                  <h2>{section}</h2>
                  {resources.filter((r) => r.section === section).map((r) => <NavLink key={r.key} to={`/panel/r/${r.key}`}>{r.title}</NavLink>)}
                </div>
              ))}
            </nav>
            <main className="panel-main">
              <Routes>
                <Route index element={<Home />} />
                <Route path="sms" element={<SmsPage />} />
                <Route path="r/:resource" element={<Resource resources={resources} page={ListPage} />} />
                <Route path="r/:resource/:id" element={<Resource resources={resources} page={RecordPage} />} />
                <Route path="*" element={<div className="card p-4 text-center">این صفحه پیدا نشد.</div>} />
              </Routes>
            </main>
          </div>
        )
      }}
    </Load>
  )
}

function Resource({ resources, page: Page }) {
  const { resource, id } = useParams()
  const meta = resources.find((r) => r.key === resource)
  if (!meta) return <div className="card p-4 text-center">این بخش وجود ندارد یا به آن دسترسی ندارید.</div>
  // keyed, so nothing typed or ticked survives moving to another list or record
  return <Page key={`${resource}/${id || ''}`} meta={meta} />
}

function Home() {
  const state = useApi('/panel/stats/')
  useTitle('پنل مدیریت')
  return (
    <Load state={state}>
      {(data) => (
        <>
          <h1 className="h5 fw-bold mb-3">پیشخوان</h1>
          <div className="stats mb-3">
            {data.cards.map((c) => (
              <Link key={c.label} to={c.to === 'sms' ? '/panel/sms' : `/panel/r/${c.to}`} className="card p-3 text-decoration-none">
                <span className="muted small">{c.label}</span><b>{fa(c.count)}</b>
              </Link>
            ))}
          </div>
          {data.waiting.length > 0 && (
            <section className="card p-3">
              <h2 className="h6 fw-bold">منتظر رسیدگی</h2>
              <div className="menu-list">
                {data.waiting.map((w) => (
                  <Link key={w.label} to={`/panel/r/${w.to}`}>
                    <span className="flex-grow-1">{w.label}</span>
                    <span className={`badge ${w.count ? 'text-bg-warning' : 'text-bg-secondary'}`}>{fa(w.count)}</span>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </Load>
  )
}
