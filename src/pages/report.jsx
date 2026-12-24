/* Full report of any period, with charts and an Excel file. */
import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { Download, Share2 } from 'lucide-react'
import { date, fa, faText, jalali, toman } from '../lib/format'
import { useApi } from '../lib/hooks'
import { daysFromNow, JalaliField } from '../components/money'
import { Chips, Load } from '../components/ui'
import ShareReport from '../components/share'
import { ManagerPage } from './manager'

export const PERIODS = [['month', 'این ماه'], ['quarter', '۳ ماه اخیر'], ['year', 'امسال'], ['all', 'از ابتدا'], ['custom', 'دلخواه']]
const COLORS = ['#944123', '#d9826b', '#c8943f', '#5f7550', '#5a2415', '#a4475a', '#c6ac93']
const percent = (value, total) => `${total > 0 ? Math.min((value / total) * 100, 100) : 0}%`

export function range(period, custom) {
  const now = jalali()
  if (period === 'month') return { from: `${now.year}/${now.month}/1` }
  if (period === 'quarter') {
    const month = now.month > 2 ? now.month - 2 : now.month + 10
    return { from: `${now.month > 2 ? now.year : now.year - 1}/${month}/1` }
  }
  if (period === 'year') return { from: `${now.year}/1/1` }
  return period === 'custom' ? custom : {}
}

export default function Report() {
  const { buildingId } = useParams()
  const [period, setPeriod] = useState('month')
  const [custom, setCustom] = useState({ from: daysFromNow(-30), to: daysFromNow(0) })
  const query = new URLSearchParams(range(period, custom)).toString()
  const state = useApi(`/buildings/${buildingId}/report/?${query}`)
  const [sharing, setSharing] = useState(false)

  return (
    <ManagerPage title="گزارش مالی" state={{ ...state, data: state.data }}>
      {(data) => (
        <>
          <button type="button" className="btn btn-primary btn-lg w-100 mb-3" onClick={() => setSharing(true)}>
            <Share2 size={20} /> فرستادن گزارش در گروه همسایه‌ها
          </button>
          {sharing && <ShareReport buildingId={buildingId} onClose={() => setSharing(false)} />}
          <Chips label="بازه گزارش" options={PERIODS} value={period} onChange={setPeriod} />
          {period === 'custom' && (
            <div className="row g-2">
              <div className="col-md-6"><JalaliField label="از تاریخ" max={custom.to} value={custom.from} onChange={(from) => setCustom((c) => ({ ...c, from }))} /></div>
              <div className="col-md-6"><JalaliField label="تا تاریخ" min={custom.from} value={custom.to} onChange={(to) => setCustom((c) => ({ ...c, to }))} /></div>
            </div>
          )}
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
            <span className="muted">{faText(data.period)}</span>
            <a className="btn btn-success" href={`/api/buildings/${buildingId}/report/?${query}&export=xlsx`} download>
              <Download size={18} /> دریافت فایل اکسل
            </a>
          </div>

          <div className="row g-2 mb-3">
            {[['هزینه', toman(data.total_expense)], ['دریافتی', toman(data.total_received)],
              ['مانده', <bdi dir="ltr">{fa(data.balance)}</bdi>], ['منتظر تأیید', toman(data.pending)]].map(([label, value]) => (
              <div className="col-6 col-md-3" key={label}><div className="card p-3 h-100 stat"><span className="small muted">{label}</span><b>{value}</b></div></div>
            ))}
          </div>

          {data.opening_fund > 0 && <p className="small muted">مانده شامل {toman(data.opening_fund)} موجودی اول دوره است.</p>}

          <div className="row g-3 mb-3">
            <div className="col-lg-7"><Trend months={data.trend} /></div>
            <div className="col-lg-5"><Categories items={data.categories} total={data.total_expense} /></div>
          </div>

          <Debts units={data.units} count={data.debtors} />

          <div className="card p-3 mb-3 table-responsive">
            <h2 className="h6 fw-bold">وضعیت واحدها</h2>
            <table className="table stack">
              <thead><tr><th>واحد</th><th>ساکن</th><th>سهم هزینه در بازه</th><th>پرداخت در بازه</th><th>مانده تا امروز</th></tr></thead>
              <tbody>
                {data.units.map((u, i) => (
                  <tr key={i}>
                    <td data-label="واحد">{faText(u.number)}{!u.active && ' (غیرفعال)'}</td><td data-label="ساکن">{u.resident}{u.is_manager && ' (مدیر)'}{u.owner && <span className="d-block small muted">مالک: {u.owner}{u.owner_owed > 0 && ` · بدهی ${toman(u.owner_owed)}`}</span>}</td>
                    <td data-label="سهم هزینه">{fa(u.charged)}</td><td data-label="پرداخت">{fa(u.paid)}</td>
                    <td data-label="مانده">{u.debt > 0 ? `${fa(u.debt)} بدهکار` : u.debt < 0 ? `${fa(-u.debt)} بستانکار` : 'تسویه'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="card p-3 table-responsive">
            <h2 className="h6 fw-bold">ریز هزینه‌ها</h2>
            {data.costs.length === 0 ? <p className="muted mb-0">در این بازه هزینه‌ای ثبت نشده است.</p> : (
              <table className="table stack">
                <thead><tr><th>عنوان</th><th>دسته</th><th>تاریخ</th><th>مبلغ</th></tr></thead>
                <tbody>
                  {data.costs.map((c) => (
                    <tr key={c.id}><td data-label="عنوان">{c.title}</td><td data-label="دسته">{c.category}</td><td data-label="تاریخ">{date(c.created_at)}</td><td data-label="مبلغ">{fa(c.amount)}</td></tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}
    </ManagerPage>
  )
}

export function Trend({ months, title = 'هزینه و دریافتی ماه به ماه', names = ['هزینه', 'دریافتی'] }) {
  const top = Math.max(...months.flatMap((t) => [t.expense, t.received]), 1)
  return (
    <div className="card p-3 h-100">
      <h2 className="h6 fw-bold">{title}</h2>
      {months.length === 0 ? <p className="muted mb-0">در این بازه چیزی ثبت نشده است.</p> : (
        <>
          <div className="columns columns-scroll">
            {months.map((t) => (
              <div key={t.label} title={`${faText(t.label)}: ${names[0]} ${fa(t.expense)}، ${names[1]} ${fa(t.received)}`}>
                <span>
                  <i style={{ height: percent(t.expense, top), background: 'var(--sy-coral)' }} />
                  <i style={{ height: percent(t.received, top), background: 'var(--sy-brick-deep)' }} />
                </span>
                {t.label.split(' ')[0]}
              </div>
            ))}
          </div>
          <div className="small muted mt-2">
            <span style={{ color: 'var(--sy-coral)' }}>■</span> {names[0]} <span style={{ color: 'var(--sy-brick-deep)' }}>■</span> {names[1]}
          </div>
        </>
      )}
    </div>
  )
}

function Categories({ items, total }) {
  let start = 0
  const slices = items.map((item, i) => {
    const from = start
    start += total > 0 ? (item.amount / total) * 100 : 0
    return `${COLORS[i % COLORS.length]} ${from}% ${start}%`
  })
  return (
    <div className="card p-3 h-100">
      <h2 className="h6 fw-bold">هزینه‌ها کجا خرج شده</h2>
      {items.length === 0 ? <p className="muted mb-0">در این بازه هزینه‌ای ثبت نشده است.</p> : (
        <>
          <div className="donut" role="img" aria-label="سهم هر دسته از هزینه‌ها" style={{ background: `conic-gradient(${slices.join(', ')})` }} />
          {items.map((item, i) => (
            <div key={item.name} className="d-flex justify-content-between small border-top py-1">
              <span><span style={{ color: COLORS[i % COLORS.length] }}>■</span> {item.name}</span>
              <span>{toman(item.amount)} ({fa(Math.round((item.amount / total) * 100))}٪)</span>
            </div>
          ))}
        </>
      )}
    </div>
  )
}

function Debts({ units, count }) {
  const owing = units.filter((u) => u.active && u.debt > 0).sort((a, b) => b.debt - a.debt)
  const top = owing[0]?.debt || 1
  return (
    <div className="card p-3 mb-3">
      <h2 className="h6 fw-bold">بدهکارها تا امروز ({fa(count)} واحد)</h2>
      {owing.length === 0 && <p className="muted mb-0">هیچ واحدی بدهی ندارد.</p>}
      {owing.map((u, i) => (
        <div key={i} className="mb-2">
          <div className="d-flex justify-content-between small"><span>واحد {faText(u.number)} · {u.resident}</span><span>{toman(u.debt)}</span></div>
          <div className="bar"><i style={{ width: percent(u.debt, top), background: 'var(--sy-bad)' }} /></div>
        </div>
      ))}
    </div>
  )
}
