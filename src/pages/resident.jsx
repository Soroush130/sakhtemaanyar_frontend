import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Building2, CalendarDays, House, Wrench } from 'lucide-react'
import { api, formData } from '../lib/api'
import { date, fa, faText, latin, toman } from '../lib/format'
import { useApi, useTitle } from '../lib/hooks'
import { TopBar } from '../components/layout'
import { Badge, Field, FilePicker, Load, Modal, MoneyField, More, Submit, useFields, useSubmit, useToast } from '../components/ui'

export const residentLinks = (id) => [
  [`/units/${id}`, 'خانه', House, true],
  [`/units/${id}/maintenance`, 'تعمیرات', Wrench, true],
  [`/units/${id}/events`, 'رویدادها', CalendarDays, true],
  ['/buildings?all=1', 'ساختمان‌های من', Building2],
]

const rest = (part) => (part.debt > 0 ? `${fa(part.owed)} بدهکار` : part.credit > 0 ? `${fa(part.credit)} بستانکار` : 'تسویه')

export default function ResidentDashboard() {
  const { unitId } = useParams()
  const state = useApi(`/units/${unitId}/dashboard/`)
  const [paying, setPaying] = useState(false)
  useTitle('داشبورد ساکن')
  const unit = state.data?.unit

  return (
    <>
      <TopBar title={state.data?.building.name || 'داشبورد ساکن'} links={residentLinks(unitId)}
              subtitle={unit && `واحد ${faText(unit.number)} · طبقه ${faText(unit.floor)}`} />
      <main className="page page-narrow">
        <Load state={state}>
          {(data) => {
            const { month, total } = data
            const debt = total.owed
            const pending = data.payments.filter((p) => p.status === 'pending').reduce((sum, p) => sum + p.amount, 0)
            const remaining = Math.max(Math.round(debt - pending), 0)
            return (
              <div className="d-grid gap-3">
                <section className="card p-4 text-center">
                  <span className="muted">{debt > 0 ? 'بدهی شما' : total.credit > 0 ? 'بستانکار هستید' : 'بدهی ندارید'}</span>
                  <p className={`display-4 fw-bold mb-0 ${debt > 0 ? 'text-danger' : 'text-success'}`}>{fa(debt > 0 ? debt : total.credit)}</p>
                  <span className="muted">تومان</span>
                  {pending > 0 && <div className="alert alert-warning mt-3 mb-0">{toman(pending)} ثبت کرده‌اید و منتظر تأیید مدیر است.</div>}
                  {remaining > 0 && (
                    <button type="button" className="btn btn-primary btn-lg mt-3" onClick={() => setPaying(true)}>
                      واریز کردم، ثبت می‌کنم
                    </button>
                  )}
                  <More label="جزئیات حساب">
                    <table className="sy-balance">
                      <thead><tr><th /><th>{faText(data.month_name)}</th><th>از ابتدا</th></tr></thead>
                      <tbody>
                        <tr><th>سهم هزینه</th><td>{fa(month.expense)}</td><td>{fa(total.expense)}</td></tr>
                        <tr><th>پرداخت تأیید شده</th><td>{fa(month.paid)}</td><td>{fa(total.paid)}</td></tr>
                        <tr><th>مانده</th><td>{rest(month)}</td><td>{rest(total)}</td></tr>
                      </tbody>
                    </table>
                  </More>
                </section>
                <Link to={`/units/${unitId}/maintenance?new=1`} className="btn btn-outline-primary btn-lg"><Wrench size={20} /> چیزی خراب شده؟ خبر بدهید</Link>

                <section className="card p-3">
                  <h2 className="h6 fw-bold">هزینه‌های {faText(data.month_name)}</h2>
                  {data.costs.length === 0 && <p className="muted mb-0">در این ماه هزینه‌ای ثبت نشده است.</p>}
                  {data.costs.map((c) => (
                    <div key={c.id} className="d-flex justify-content-between border-top py-2"><span>{c.title}</span><span>{toman(c.amount)}</span></div>
                  ))}
                </section>

                <section className="card p-3">
                  <h2 className="h6 fw-bold">سابقه پرداخت‌ها</h2>
                  {data.payments.length === 0 && <p className="muted mb-0">هنوز پرداختی ثبت نکرده‌اید.</p>}
                  {data.payments.map((p) => (
                    <div key={p.id} className="d-flex justify-content-between align-items-center border-top py-2">
                      <div>
                        <div className="fw-semibold">{toman(p.amount)}</div>
                        <div className="small muted">
                          {date(p.created_at)}
                          {p.files_count > 0 && ` · ${fa(p.files_count)} رسید`}
                        </div>
                      </div>
                      <Badge code={p.status}>{p.status_label}</Badge>
                    </div>
                  ))}
                </section>
                {paying && <PayModal unitId={unitId} debt={remaining} onClose={() => setPaying(false)}
                                     onDone={() => { setPaying(false); state.reload() }} />}
              </div>
            )
          }}
        </Load>
      </main>
    </>
  )
}

function PayModal({ unitId, debt, onClose, onDone }) {
  const toast = useToast()
  const [values, bind] = useFields({ amount: String(debt), description: '' })
  const [files, setFiles] = useState([])
  const { submit, busy } = useSubmit(async () => {
    if (!Number(values.amount)) throw new Error('مبلغ را وارد کنید.')
    if (Number(values.amount) > debt) throw new Error(`مبلغ نمی‌تواند از بدهی (${toman(debt)}) بیشتر باشد.`)
    const data = await api(`/units/${unitId}/payments/`, { method: 'POST', body: formData(values, files) })
    toast(data.message)
    onDone()
  })
  return (
    <Modal title="چقدر واریز کردید؟" onClose={onClose}>
      <form onSubmit={submit}>
        <MoneyField label="مبلغ" {...bind('amount')} />
        <FilePicker label="عکس رسید (اگر دارید)" files={files} onChange={setFiles} />
        <More label="افزودن توضیح">
          <Field aria-label="توضیح" textarea placeholder="مثال: کارت به کارت از بانک ملت" {...bind('description')} />
        </More>
        <Submit busy={busy} className="btn btn-primary btn-lg w-100">ثبت پرداخت</Submit>
      </form>
    </Modal>
  )
}
