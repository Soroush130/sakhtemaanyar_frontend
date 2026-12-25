/* When a company can be booked: working days, days off, how many jobs a day, and what is booked. */
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { X } from 'lucide-react'
import { api } from '../lib/api'
import { fa, jalali, noon } from '../lib/format'
import { useApi } from '../lib/hooks'
import { DatePicker } from '../components/datepicker'
import { Empty, Field, Load, Submit, useSubmit, useToast } from '../components/ui'
import { dayName } from '../pages/book'

// the numbers the server goes by, in the order of the Iranian week
const WEEK = [[5, 'شنبه'], [6, 'یکشنبه'], [0, 'دوشنبه'], [1, 'سه‌شنبه'], [2, 'چهارشنبه'], [3, 'پنجشنبه'], [4, 'جمعه']]

/** The real day, as YYYY-MM-DD, behind a Persian date picked from the calendar. */
function toIso(picked) {
  const [y, m, d] = picked.split('/').map(Number)
  const today = new Date()
  for (let n = -1; n < 400; n += 1) {
    const day = new Date(today.getTime() + n * 86400000)
    const found = jalali(day)
    if (found.year === y && found.month === m && found.day === d) return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tehran' }).format(day)
  }
  return null
}

export default function Schedule() {
  const state = useApi('/market/business/schedule/')
  return <Load state={state}>{(data) => <Form data={data} reload={state.reload} />}</Load>
}

function Form({ data, reload }) {
  const toast = useToast()
  const [work, setWork] = useState(data.work_days)
  const [off, setOff] = useState(data.off_days)
  const [capacity, setCapacity] = useState(String(data.daily_capacity))
  const now = jalali()
  const { submit, busy } = useSubmit(async () => {
    await api('/market/business/schedule/', { method: 'PUT', body: { work_days: work, off_days: off, daily_capacity: capacity } })
    toast('تقویم ذخیره شد.')
    reload()
  })
  const toggle = (day) => setWork((w) => (w.includes(day) ? w.filter((d) => d !== day) : [...w, day]))
  const addOff = (picked) => {
    const iso = toIso(picked)
    if (iso) setOff((list) => [...new Set([...list, iso])].sort())
  }
  return (
    <div className="row g-3 align-items-start">
      <div className="col-lg-5">
      <section className="card p-3">
        <h2 className="h6 fw-bold">رزروهای پیش رو</h2>
        {data.bookings.length === 0 && <Empty>هنوز رزروی تأیید نشده است.</Empty>}
        {data.bookings.map((b) => (
          <Link key={b.id} to={`/business/orders/${b.id}`} className="d-flex justify-content-between gap-2 py-2 border-bottom text-decoration-none">
            <strong>{dayName(b.date)}</strong><span className="small text-end">{b.title} · {b.buyer}</span>
          </Link>
        ))}
      </section>
      </div>
      <div className="col-lg-7">
      <form className="card p-3" onSubmit={submit}>
        <p className="small muted">مشتری فقط روزهایی را می‌تواند رزرو کند که اینجا کاری باشد و هنوز جا داشته باشد (تا ۶۰ روز جلو). الان {fa(data.free)} روز خالی دارید.</p>
        <span className="form-label d-block">روزهای کاری</span>
        <div className="chips mb-3" role="group" aria-label="روزهای کاری">
          {WEEK.map(([key, name]) => <button type="button" key={key} aria-pressed={work.includes(key)} onClick={() => toggle(key)}>{name}</button>)}
        </div>
        <Field label="چند کار در یک روز انجام می‌دهید؟" options={[...new Set([1, 2, 3, 4, 5, 6, 8, 10, 15, 20, data.daily_capacity])].sort((a, b) => a - b).map((n) => [String(n), fa(n)])} value={capacity} onChange={setCapacity} />
        <span className="form-label d-block">روزهای تعطیل</span>
        <div className="d-flex flex-wrap gap-2 mb-2">
          {off.map((d) => (
            <button type="button" key={d} className="btn btn-sm btn-outline-danger" aria-label={`برداشتن ${dayName(d)}`} onClick={() => setOff(off.filter((x) => x !== d))}>
              {new Intl.DateTimeFormat('fa-IR', { calendar: 'persian', day: 'numeric', month: 'long' }).format(noon(d))} <X size={14} />
            </button>
          ))}
        </div>
        <div className="mb-3"><DatePicker label="افزودن روز تعطیل" value="" min={`${now.year}/${now.month}/${now.day}`} years={[now.year, now.year + 1]} onChange={addOff} compact /></div>
        <Submit busy={busy} className="btn btn-primary btn-lg w-100">ذخیره‌ی تقویم</Submit>
      </form>
      </div>
    </div>
  )
}
