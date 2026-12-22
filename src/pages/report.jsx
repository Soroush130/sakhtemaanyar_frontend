import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { date, fa, faText, toman } from '../lib/format'
import { useApi } from '../lib/hooks'
import { Field } from '../components/ui'
import { ManagerPage } from './manager'

const percent = (value, total) => `${total > 0 ? Math.min((value / total) * 100, 100) : 0}%`
const UNIT_STATUS = { paid: ['success', 'پرداخت کامل'], pending: ['warning', 'پرداخت ناقص'], unpaid: ['danger', 'پرداخت‌نشده'] }

export default function Report() {
  const { buildingId } = useParams()
  const [month, setMonth] = useState('')
  const state = useApi(`/buildings/${buildingId}/report/${month ? `?month=${month}` : ''}`)

  return (
    <ManagerPage title="گزارش مالی ماهانه" state={state}>
      {(data) => {
        const top = Math.max(...data.trend.flatMap((t) => [t.expense, t.received]), 1)
        const { paid, pending, unpaid } = data.payment_status
        const all = paid + pending + unpaid
        return (
          <>
            <Field label="ماه گزارش" value={data.month} onChange={setMonth}
                   options={[...data.months].reverse().map((m) => [m.key, faText(m.label)])} />
            <div className="row g-2 mb-3">
              {[['هزینه ماه', toman(data.total_expense)], ['دریافتی ماه', toman(data.total_received)],
                ['مانده', <bdi dir="ltr">{fa(data.balance)}</bdi>], ['واحدهای بدهکار', fa(data.debtors)]].map(([label, value]) => (
                <div className="col-6 col-md-3" key={label}><div className="card p-3 h-100 stat"><span className="small muted">{label}</span><b>{value}</b></div></div>
              ))}
            </div>

            <div className="row g-3 mb-3">
              <div className="col-lg-7">
                <div className="card p-3 h-100">
                  <h2 className="h6 fw-bold">روند ۶ ماه اخیر</h2>
                  <div className="columns">
                    {data.trend.map((t) => (
                      <div key={t.label} title={`${t.label}: هزینه ${fa(t.expense)}، دریافتی ${fa(t.received)}`}>
                        <span>
                          <i style={{ height: percent(t.expense, top), background: 'var(--sy-coral)' }} />
                          <i style={{ height: percent(t.received, top), background: 'var(--sy-brick-deep)' }} />
                        </span>
                        {t.label}
                      </div>
                    ))}
                  </div>
                  <div className="small muted mt-2">
                    <span style={{ color: 'var(--sy-coral)' }}>■</span> هزینه <span style={{ color: 'var(--sy-brick-deep)' }}>■</span> دریافتی
                  </div>
                </div>
              </div>
              <div className="col-lg-5">
                <div className="card p-3 h-100">
                  <h2 className="h6 fw-bold">هزینه به تفکیک دسته</h2>
                  {Object.keys(data.categories).length === 0 && <p className="muted">در این ماه هزینه‌ای ثبت نشده است.</p>}
                  {Object.entries(data.categories).map(([name, value]) => (
                    <div key={name} className="mb-2">
                      <div className="d-flex justify-content-between small"><span>{name}</span><span>{toman(value)}</span></div>
                      <div className="bar"><i style={{ width: percent(value, data.total_expense), background: 'var(--sy-brick)' }} /></div>
                    </div>
                  ))}
                  <h2 className="h6 fw-bold mt-3">وضعیت دریافت</h2>
                  <div className="bar">
                    <i style={{ width: percent(paid, all), background: 'var(--sy-ok)' }} />
                    <i style={{ width: percent(pending, all), background: 'var(--sy-wait)' }} />
                    <i style={{ width: percent(unpaid, all), background: 'var(--sy-bad)' }} />
                  </div>
                  <div className="small muted mt-1">تایید شده {fa(paid)} · در انتظار {fa(pending)} · باقی‌مانده {fa(unpaid)}</div>
                </div>
              </div>
            </div>

            <div className="card p-3 mb-3 table-responsive">
              <h2 className="h6 fw-bold">ریز هزینه‌ها</h2>
              <table className="table stack">
                <thead><tr><th>عنوان</th><th>دسته</th><th>تاریخ</th><th>مبلغ</th><th>سهم هر ضریب</th></tr></thead>
                <tbody>
                  {data.expense_items.map((item, i) => (
                    <tr key={i}><td data-label="عنوان">{item.title}</td><td data-label="دسته">{item.category}</td><td data-label="تاریخ">{date(item.date)}</td><td data-label="مبلغ">{fa(item.amount)}</td><td data-label="سهم هر ضریب">{fa(item.per_unit_share)}</td></tr>
                  ))}
                  <tr><th colSpan={3}>جمع</th><th colSpan={2}>{toman(data.total_expense)}</th></tr>
                </tbody>
              </table>
            </div>

            <div className="card p-3">
              <h2 className="h6 fw-bold">وضعیت واحدها</h2>
              <div className="d-flex flex-wrap gap-2">
                {data.unit_status.map((u) => (
                  <span key={u.unit} className={`badge text-bg-${UNIT_STATUS[u.status][0]}`}>
                    واحد {faText(u.unit)} · {u.name}: {UNIT_STATUS[u.status][1]}
                  </span>
                ))}
              </div>
            </div>
          </>
        )
      }}
    </ManagerPage>
  )
}
