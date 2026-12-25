/* The shop's dashboard: what waits, what the numbers are, and the way to every part. */
import { Link } from 'react-router-dom'
import { ChevronLeft, Download, Plus } from 'lucide-react'
import { fa, toman } from '../lib/format'
import { useApi, useTitle } from '../lib/hooks'
import { Load } from '../components/ui'
import { dayName } from '../pages/book'
import { PageHead, sectionIcon } from '../panel/head'
import { OrderTable } from './orders'

export default function Home({ sections, onChange }) {
  useTitle('پنل کسب‌وکار')
  const todo = useApi('/market/business/orders/?state=todo')
  const schedule = useApi('/market/business/schedule/')
  const wallet = useApi('/market/business/wallet/')
  const catalogue = useApi('/market/business/listings/')
  const reload = () => { todo.reload(); schedule.reload(); wallet.reload(); onChange() }
  const bookings = schedule.data?.bookings || []
  const cards = [
    ['منتظر شما', todo.data?.counts.todo, '/business/orders'],
    ['سفارش‌های در جریان', todo.data?.counts.open, '/business/orders?state=open'],
    ['محصول و خدمت', catalogue.data?.listings.length, '/business/catalogue'],
    ['رزرو پیش رو', schedule.data && bookings.length, '/business/calendar'],
  ]
  const counts = todo.data?.counts
  const waiting = [
    ['درخواست خدمت منتظر تأیید', counts?.requests],
    ['سفارش محصول آماده‌ی ارسال', counts?.goods],
    ['کاری که وقتش رسیده', counts?.due],
  ]
  return (
    <>
      <PageHead title="پیشخوان" note="نگاهی به فروشگاه و کارهایی که منتظر شماست">
        <Link to="/business/catalogue?new=1" className="btn btn-primary"><Plus size={18} /> افزودن محصول یا خدمت</Link>
      </PageHead>
      <div className="stats mb-3">
        {cards.map(([label, value, to]) => (
          <Link key={label} to={to} className="card p-3 text-decoration-none">
            <span className="muted small">{label}</span><b>{value === undefined || value === null ? '…' : fa(value)}</b>
          </Link>
        ))}
      </div>

      <section className="card p-3 mb-4">
        <h2 className="h6 fw-bold">منتظر رسیدگی</h2>
        <div className="menu-list waiting-list mb-2">
          {waiting.map(([label, count]) => (
            <Link key={label} to="/business/orders">
              <span className="flex-grow-1">{label}</span>
              <span className={`badge ${count ? 'text-bg-warning' : 'text-bg-secondary'}`}>{fa(count || 0)}</span>
              <ChevronLeft size={16} className="muted" />
            </Link>
          ))}
        </div>
        <Load state={todo}>{(data) => data.orders.length > 0 && <OrderTable orders={data.orders.slice(0, 8)} onDone={reload} />}</Load>
      </section>

      <div className="row g-3 mb-4">
        <div className="col-lg-6">
          <section className="card p-3 h-100">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
              <h2 className="h6 fw-bold mb-0">حساب فروشگاه</h2>
              <a className="btn btn-success btn-sm" href="/api/market/business/report/?export=xlsx" download><Download size={16} /> فایل اکسل فروش</a>
            </div>
            {[['قابل تسویه', wallet.data?.balance], ['نزد سایت تا پایان سفارش', wallet.data?.held], ['واریزشده تا امروز', wallet.data?.paid]].map(([label, amount]) => (
              <div key={label} className="d-flex justify-content-between gap-2 py-1"><span>{label}</span><span className="text-nowrap">{amount === undefined ? '…' : toman(amount)}</span></div>
            ))}
            <Link to="/business/money" className="btn btn-outline-primary mt-2">درخواست تسویه</Link>
          </section>
        </div>
        <div className="col-lg-6">
          <section className="card p-3 h-100">
            <h2 className="h6 fw-bold">رزروهای پیش رو</h2>
            {bookings.length === 0 && <p className="muted mb-0">رزرو تأییدشده‌ای در راه نیست.</p>}
            {bookings.slice(0, 5).map((b) => (
              <Link key={b.id} to={`/business/orders/${b.id}`} className="d-flex justify-content-between gap-2 py-2 border-bottom text-decoration-none">
                <strong>{dayName(b.date)}</strong><span className="small text-end">{b.title} · {b.buyer}</span>
              </Link>
            ))}
          </section>
        </div>
      </div>

      <h2 className="h6 fw-bold">بخش‌های پنل</h2>
      <div className="section-grid">
        {sections.map((section) => {
          const Icon = sectionIcon(section.name)
          return (
            <section key={section.name} className="card p-3">
              <h3><span className="menu-window"><Icon size={18} /></span>{section.name}</h3>
              <div>{section.items.map(([to, title]) => <Link key={to} to={to}>{title}</Link>)}</div>
            </section>
          )
        })}
      </div>
    </>
  )
}
