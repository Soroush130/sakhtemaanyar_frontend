/* A resident's own money: what they were charged, what they paid, and every payment they made. */
import { useState } from 'react'
import { Download } from 'lucide-react'
import { date, fa, faText, toman } from '../lib/format'
import { useApi } from '../lib/hooks'
import { daysFromNow, JalaliField } from '../components/money'
import { Attachments, Badge, Chips, Load, Modal } from '../components/ui'
import { PERIODS, range, Trend } from './report'

const FILTERS = [['', 'همه'], ['approved', 'تأیید شده'], ['pending', 'منتظر تأیید'], ['rejected', 'رد شده']]

export default function History({ unitId }) {
  const [period, setPeriod] = useState('all')
  const [custom, setCustom] = useState({ from: daysFromNow(-30), to: daysFromNow(0) })
  const [status, setStatus] = useState('')
  const [open, setOpen] = useState(null)
  const query = new URLSearchParams(range(period, custom)).toString()
  const state = useApi(`/units/${unitId}/report/?${query}`)

  // nothing to choose a period for when the plan has no report
  if (state.error?.status === 402) return <Load state={state} />

  return (
    <>
      <Chips label="بازه گزارش" options={PERIODS} value={period} onChange={setPeriod} />
      {period === 'custom' && (
        <div>
          <JalaliField label="از تاریخ" max={custom.to} value={custom.from} onChange={(from) => setCustom((c) => ({ ...c, from }))} />
          <JalaliField label="تا تاریخ" min={custom.from} value={custom.to} onChange={(to) => setCustom((c) => ({ ...c, to }))} />
        </div>
      )}
      <Load state={state}>
        {(data) => {
          const payments = data.payments.filter((p) => !status || p.status === status)
          const cards = [
            ...(data.opening ? [[data.opening > 0 ? 'بدهی از قبل' : 'طلب از قبل', toman(Math.abs(data.opening))]] : []),
            ['سهم من از هزینه‌ها', toman(data.charged)],
            ['پرداخت تأیید شده', toman(data.paid)],
            ['منتظر تأیید', toman(data.pending)],
            [data.debt < 0 ? 'بستانکاری تا امروز' : 'بدهی تا امروز', toman(Math.abs(data.debt))],
          ]
          return (
            <div className="d-grid gap-3">
              <div className="row g-2">
                {cards.map(([label, value]) => (
                  <div className="col-6" key={label}><div className="card p-3 h-100 stat"><span className="small muted">{label}</span><b>{value}</b></div></div>
                ))}
              </div>
              <a className="btn btn-success" href={`/api/units/${unitId}/report/?${query}&export=xlsx`} download>
                <Download size={18} /> دریافت فایل اکسل
              </a>
              <Trend months={data.trend} title="ماه به ماه" names={['سهم من', 'پرداخت من']} />

              <section className="card p-3">
                <h2 className="h6 fw-bold">سابقه پرداخت‌ها ({fa(data.payments.length)})</h2>
                {data.payments.length > 0 && <Chips label="نمایش" options={FILTERS} value={status} onChange={setStatus} />}
                {payments.length === 0 && <p className="muted mb-0">پرداختی در این بخش نیست.</p>}
                {payments.map((p) => (
                  <button type="button" key={p.id} className="cost-line" onClick={() => setOpen(p)}>
                    <span>
                      {toman(p.amount)}
                      <span className="small muted d-block">{date(p.created_at)}{p.files_count > 0 && ' · رسید دارد'}</span>
                      {p.status === 'rejected' && <span className="small text-danger d-block">دلیل رد: {p.reject_reason || 'با مدیر تماس بگیرید.'}</span>}
                      <span className="cost-more">دیدن جزئیات</span>
                    </span>
                    <span><Badge code={p.status}>{p.status_label}</Badge></span>
                  </button>
                ))}
              </section>

              <section className="card p-3">
                <h2 className="h6 fw-bold">سهم من از هر هزینه</h2>
                {data.costs.length === 0 && <p className="muted mb-0">در این بازه هزینه‌ای برای شما ثبت نشده است.</p>}
                {data.costs.map((c) => (
                  <div key={c.id} className="d-flex justify-content-between gap-2 border-top py-2">
                    <span>{c.title}<span className="small muted d-block">{date(c.created_at)} · کل هزینه {toman(c.amount)}</span></span>
                    <span className="text-nowrap">{toman(c.share)}</span>
                  </div>
                ))}
              </section>
            </div>
          )
        }}
      </Load>
      {open && (
        <Modal title="جزئیات پرداخت" onClose={() => setOpen(null)}>
          <p className="h4 fw-bold mb-1">{toman(open.amount)}</p>
          <p className="small muted">{date(open.created_at)} · <Badge code={open.status}>{open.status_label}</Badge></p>
          {open.description && <p style={{ whiteSpace: 'pre-line' }}>{faText(open.description)}</p>}
          {open.reject_reason && <p className="text-danger">دلیل رد: {open.reject_reason}</p>}
          <Attachments items={open.attachments} />
          {!open.attachments.length && <p className="muted small mb-0">رسیدی برای این پرداخت گذاشته نشده است.</p>}
        </Modal>
      )}
    </>
  )
}
