/* The admin panel (/panel): its own sign-in, menu and pages. The server enforces every permission. */
import { useCallback, useEffect, useState } from 'react'
import { Link, NavLink, Route, Routes, useLocation, useParams } from 'react-router-dom'
import { Download, ChevronDown, ChevronLeft, ExternalLink, LayoutDashboard, LogOut, Menu, X } from 'lucide-react'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { toman, fa, latin } from '../lib/format'
import { useApi, useTitle } from '../lib/hooks'
import { Field, Load, Submit, useSubmit } from '../components/ui'
import ListPage from './list'
import RecordPage from './record'
import SmsPage from './sms'
import { LinkReport, LinksReport } from './links'
import { PageHead, sectionIcon, sectionsOf } from './head'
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
  const [open, setOpen] = useState(false) // the menu drawer, on phones
  useEffect(() => { setOpen(false); window.scrollTo(0, 0) }, [location.pathname])

  const signOut = () => logout().then(onSignOut)

  return (
    <Load state={state}>
      {({ resources }) => {
        const sections = sectionsOf(resources, user)
        return (
          <div className="panel">
            <header className="panel-bar">
              <button type="button" className="panel-icon d-lg-none" onClick={() => setOpen(!open)} aria-expanded={open} aria-label="منو">
                {open ? <X size={20} /> : <Menu size={20} />}
              </button>
              <Link to="/panel" className="panel-title"><img src="/brand/mark-on-dark.svg" alt="" />پنل مدیریت</Link>
              <span className="panel-user d-none d-sm-block">
                {user.full_name || user.phone}<small>{user.is_superuser ? 'مدیر کل' : 'مدیر سامانه'}</small>
              </span>
              <Link to="/" className="panel-icon" aria-label="دیدن سایت" title="دیدن سایت"><ExternalLink size={18} /></Link>
              <button type="button" className="panel-icon" onClick={signOut} aria-label="خروج" title="خروج"><LogOut size={18} /></button>
            </header>
            {open && <button type="button" className="panel-shade d-lg-none" aria-label="بستن منو" onClick={() => setOpen(false)} />}
            <SideMenu sections={sections} open={open} />
            <main className="panel-main">
              <Routes>
                <Route index element={<Home sections={sections} />} />
                <Route path="sms" element={<SmsPage />} />
                <Route path="links" element={<LinksReport />} />
                <Route path="links/:id" element={<LinkReport />} />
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

/** One box per section of the site; only the one in use is open. */
function SideMenu({ sections, open }) {
  const { pathname } = useLocation()
  const current = sections.find((s) => s.items.some((i) => pathname === i.to || pathname.startsWith(`${i.to}/`)))?.name
  const [shown, setShown] = useState(current || null)
  useEffect(() => { if (current) setShown(current) }, [current])

  return (
    <nav className={`panel-menu${open ? ' open' : ''}`} aria-label="منوی پنل">
      <NavLink to="/panel" end className="panel-home"><LayoutDashboard size={19} /> پیشخوان</NavLink>
      {sections.map((section) => {
        const Icon = sectionIcon(section.name)
        const expanded = shown === section.name
        return (
          <section key={section.name} className={`menu-group${expanded ? ' open' : ''}${current === section.name ? ' current' : ''}`}>
            <button type="button" aria-expanded={expanded} onClick={() => setShown(expanded ? null : section.name)}>
              <span className="menu-window"><Icon size={18} /></span>
              <span>{section.name}</span>
              <ChevronDown size={16} className="menu-arrow" />
            </button>
            {expanded && (
              <ul>
                {section.items.map((item) => <li key={item.to}><NavLink to={item.to}>{item.title}</NavLink></li>)}
              </ul>
            )}
          </section>
        )
      })}
    </nav>
  )
}

function Resource({ resources, page: Page }) {
  const { resource, id } = useParams()
  const meta = resources.find((r) => r.key === resource)
  if (!meta) return <div className="card p-4 text-center">این بخش وجود ندارد یا به آن دسترسی ندارید.</div>
  // keyed, so nothing typed or ticked survives moving to another list or record
  return <Page key={`${resource}/${id || ''}`} meta={meta} />
}

function Home({ sections }) {
  const state = useApi('/panel/stats/')
  useTitle('پنل مدیریت')
  return (
    <Load state={state}>
      {(data) => (
        <>
          <PageHead title="پیشخوان" note="نگاهی به سایت و کارهایی که منتظر شماست" />
          <div className="stats mb-3">
            {data.cards.map((c) => (
              <Link key={c.label} to={c.to === 'sms' ? '/panel/sms' : `/panel/r/${c.to}`} className="card p-3 text-decoration-none">
                <span className="muted small">{c.label}</span><b>{fa(c.count)}</b>
              </Link>
            ))}
          </div>
          {data.market && (
            <section className="card p-3 mb-4">
              <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
                <h2 className="h6 fw-bold mb-0">حساب بازار خدمات</h2>
                <a className="btn btn-success" href="/api/panel/market/excel/" download><Download size={16} /> فایل اکسل</a>
              </div>
              {data.market.map((m) => (
                <div key={m.label} className="d-flex justify-content-between gap-2 py-1"><span>{m.label}</span><span className="text-nowrap">{toman(m.amount)}</span></div>
              ))}
            </section>
          )}
          {data.waiting.length > 0 && (
            <section className="card p-3 mb-4">
              <h2 className="h6 fw-bold">منتظر رسیدگی</h2>
              <div className="menu-list waiting-list">
                {data.waiting.map((w) => (
                  <Link key={w.label} to={`/panel/r/${w.to}`}>
                    <span className="flex-grow-1">{w.label}</span>
                    <span className={`badge ${w.count ? 'text-bg-warning' : 'text-bg-secondary'}`}>{fa(w.count)}</span>
                    <ChevronLeft size={16} className="muted" />
                  </Link>
                ))}
              </div>
            </section>
          )}
          <h2 className="h6 fw-bold">بخش‌های پنل</h2>
          <div className="section-grid">
            {sections.map((section) => {
              const Icon = sectionIcon(section.name)
              return (
                <section key={section.name} className="card p-3">
                  <h3><span className="menu-window"><Icon size={18} /></span>{section.name}</h3>
                  <div>{section.items.map((item) => <Link key={item.to} to={item.to}>{item.title}</Link>)}</div>
                </section>
              )
            })}
          </div>
        </>
      )}
    </Load>
  )
}
