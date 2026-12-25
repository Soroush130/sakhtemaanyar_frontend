/* The shop panel (/business): the same shell as the admin panel, for running one's own shop. */
import { useEffect, useState } from 'react'
import { Link, Navigate, NavLink, Route, Routes, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { Bell, Building2, ChevronDown, ExternalLink, GraduationCap, LayoutDashboard, LogOut, Menu, X } from 'lucide-react'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { fa } from '../lib/format'
import { useApi, useTitle } from '../lib/hooks'
import { TopBar } from '../components/layout'
import { Load } from '../components/ui'
import { PageHead, sectionIcon } from '../panel/head'
import '../panel/panel.css'
import Catalogue from './catalogue'
import Home from './home'
import { OrderDetail, OrderList } from './orders'
import ProfileForm from './profile'
import { NotificationList } from '../pages/account'
import { GuideList } from '../pages/learn'
import Schedule from './schedule'
import { Sales, Wallet } from '../pages/wallet'

const STATUS_NOTE = {
  pending: ['alert-warning', 'فروشگاه ثبت شد و منتظر تأیید است. می‌توانید از همین حالا محصولات و خدماتتان را اضافه کنید.'],
  approved: ['alert-success', 'فروشگاه شما تأیید شده است.'],
  rejected: ['alert-danger', 'ثبت شما رد شد. مشخصات را اصلاح و ذخیره کنید تا دوباره بررسی شود.'],
  suspended: ['alert-danger', 'فروشگاه شما متوقف شده است.'],
}

const SECTIONS = [
  { name: 'فروش', items: [['/business/orders', 'سفارش‌ها و درخواست‌ها'], ['/business/calendar', 'تقویم رزرو']] },
  { name: 'کالا و خدمت', items: [['/business/catalogue', 'محصولات و خدمات']] },
  { name: 'مالی', items: [['/business/money', 'پول من و تسویه'], ['/business/report', 'گزارش فروش']] },
  { name: 'فروشگاه', items: [['/business/profile', 'مشخصات و مجوز']] },
]

export default function ShopPanel() {
  const [params] = useSearchParams()
  const state = useApi('/market/business/')
  // addresses from before the panel had pages of its own
  const old = params.get('view')
  if (old) return <Navigate to={old === 'list' ? '/business/catalogue' : `/business/${old}`} replace />
  if (state.data?.business) return <Shell data={state.data} reload={state.reload} />
  return <Register state={state} />
}

/** Before there is a shop there is no panel: one form, in the ordinary frame of the site. */
function Register({ state }) {
  useTitle('ثبت کسب‌وکار')
  return (
    <>
      <TopBar title="ثبت کسب‌وکار" back="/buildings?all=1" />
      <main className="page page-narrow">
        <Load state={state}>
          {(data) => (
            <>
              <h2 className="h5 fw-bold">ثبت فروشگاه یا شرکت خدماتی</h2>
              <p className="muted">ثبت‌نام رایگان است. مدیران و ساکنان ساختمان‌ها می‌توانند از شما خرید کنند یا خدمت سفارش بدهند.</p>
              <ProfileForm data={data} reload={state.reload} />
            </>
          )}
        </Load>
      </main>
    </>
  )
}

function Shell({ data, reload }) {
  const { business } = data
  const { user, logout } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false) // the menu drawer, on phones
  const [news, setNews] = useState({ count: 0, todo: 0, building: false })
  useEffect(() => { setOpen(false); window.scrollTo(0, 0) }, [location.pathname])
  const refresh = () => api('/notifications/unread-count/').then((d) => setNews({ count: d.count, todo: d.shop?.todo || 0, building: d.building })).catch(() => {})
  useEffect(() => { refresh() }, [location.pathname])
  const [tone, note] = STATUS_NOTE[business.status]
  const page = (element) => <div key={location.pathname}>{element}</div>

  return (
    <div className="panel">
      <header className="panel-bar">
        <button type="button" className="panel-icon d-lg-none" onClick={() => setOpen(!open)} aria-expanded={open} aria-label="منو">
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
        <Link to="/business" className="panel-title"><img src="/brand/mark-on-dark.svg" alt="" />پنل کسب‌وکار</Link>
        <span className="panel-user d-none d-sm-block">{business.name}<small>{user.full_name || user.phone}</small></span>
        <Link to="/business/notifications" className="panel-icon position-relative" aria-label="اعلان‌ها" title="اعلان‌ها">
          <Bell size={18} />{news.count > 0 && <span className="panel-count">{fa(news.count)}</span>}
        </Link>
        <Link to="/business/learn" className="panel-icon" aria-label="آموزش" title="آموزش"><GraduationCap size={18} /></Link>
        {news.building && <Link to="/buildings?all=1" className="panel-icon" aria-label="پنل ساختمان" title="پنل ساختمان"><Building2 size={18} /></Link>}
        <button type="button" className="panel-icon" aria-label="خروج" title="خروج" onClick={() => logout().then(() => navigate('/login'))}><LogOut size={18} /></button>
      </header>
      {open && <button type="button" className="panel-shade d-lg-none" aria-label="بستن منو" onClick={() => setOpen(false)} />}
      <SideMenu open={open} todo={news.todo} id={business.id} approved={business.status === 'approved'} />
      <main className="panel-main">
        {business.status !== 'approved' && (
          <div className={`alert ${tone}`}>
            {note}
            {business.status_reason && <span className="d-block fw-bold">دلیل: {business.status_reason}</span>}
          </div>
        )}
        <Routes>
          <Route index element={page(<Home sections={SECTIONS} onChange={refresh} />)} />
          <Route path="orders" element={page(<OrderList onChange={refresh} />)} />
          <Route path="orders/:orderId" element={page(<OrderDetail onChange={refresh} />)} />
          <Route path="catalogue" element={page(<Catalogue />)} />
          <Route path="calendar" element={page(<><PageHead section="فروش" title="تقویم رزرو" note="روزهایی که مشتری می‌تواند خدمت رزرو کند" /><Schedule /></>)} />
          <Route path="money" element={page(<><PageHead section="مالی" title="پول من و تسویه" /><Wallet /></>)} />
          <Route path="report" element={page(<><PageHead section="مالی" title="گزارش فروش" /><Sales /></>)} />
          <Route path="profile" element={page(
            <>
              <PageHead section="فروشگاه" title="مشخصات و مجوز" />
              <div className="record">
                <div className={`alert ${tone}`}>{note}{business.status_reason && <span className="d-block fw-bold">دلیل: {business.status_reason}</span>}</div>
                <ProfileForm data={data} reload={reload} />
              </div>
            </>,
          )} />
          <Route path="notifications" element={page(<><PageHead section="فروشگاه" title="اعلان‌ها" /><div className="record"><NotificationList /></div></>)} />
          <Route path="learn" element={page(<><PageHead section="فروشگاه" title="آموزش" /><div className="record"><GuideList /></div></>)} />
          <Route path="*" element={<div className="card p-4 text-center">این صفحه پیدا نشد.</div>} />
        </Routes>
      </main>
    </div>
  )
}

/** The admin panel's menu: one box per part of the shop, only the one in use open. */
function SideMenu({ open, todo, id, approved }) {
  const { pathname } = useLocation()
  const current = SECTIONS.find((s) => s.items.some(([to]) => pathname === to || pathname.startsWith(`${to}/`)))?.name
  const [shown, setShown] = useState(current || 'فروش')
  useEffect(() => { if (current) setShown(current) }, [current])

  return (
    <nav className={`panel-menu${open ? ' open' : ''}`} aria-label="منوی پنل">
      <NavLink to="/business" end className="panel-home"><LayoutDashboard size={19} /> پیشخوان</NavLink>
      {SECTIONS.map((section) => {
        const Icon = sectionIcon(section.name)
        const expanded = shown === section.name
        return (
          <section key={section.name} className={`menu-group${expanded ? ' open' : ''}${current === section.name ? ' current' : ''}`}>
            <button type="button" aria-expanded={expanded} onClick={() => setShown(expanded ? null : section.name)}>
              <span className="menu-window"><Icon size={18} /></span>
              <span>{section.name}</span>
              {section.name === 'فروش' && todo > 0 && <span className="badge text-bg-danger">{fa(todo)}</span>}
              <ChevronDown size={16} className="menu-arrow" />
            </button>
            {expanded && (
              <ul>
                {section.items.map(([to, title]) => <li key={to}><NavLink to={to}>{title}</NavLink></li>)}
              </ul>
            )}
          </section>
        )
      })}
      {approved && <Link to={`/shop/stores/${id}`} className="panel-home"><ExternalLink size={18} /> صفحه‌ی فروشگاه در سایت</Link>}
    </nav>
  )
}
