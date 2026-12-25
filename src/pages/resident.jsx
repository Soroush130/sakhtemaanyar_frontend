import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Store, CalendarDays, CreditCard, House, Megaphone, Paperclip, Wrench } from 'lucide-react'
import { api } from '../lib/api'
import { date, fa, faText, noon, toman } from '../lib/format'
import { useApi, useTitle } from '../lib/hooks'
import { TopBar } from '../components/layout'
import { has, PlanNote } from '../components/plan'
import { Attachments, Badge, Load, Modal, useConfirm, useToast } from '../components/ui'

/** What the building's plan does not give is left out of the menu. */
export const residentLinks = (id, building) => [
  [`/units/${id}`, 'خانه', House, true],
  [`/units/${id}/pay`, 'پرداخت', CreditCard, true],
  has(building, 'maintenance') && [`/units/${id}/maintenance`, 'تعمیرات', Wrench, true],
  has(building, 'events') && [`/units/${id}/events`, 'رویدادها', CalendarDays, true],
  [`/market?for=unit-${id}`, 'بازار', Store, true],
  [`/units/${id}/announcements`, 'پیام‌های مدیر', Megaphone],
].filter(Boolean)

export const unitLabel = (unit) => unit && `واحد ${faText(unit.number)} · طبقه ${faText(unit.floor)}`

/** What is still to be paid: the debt minus what already waits for the manager. */
export const stillToPay = (data) => Math.max(Math.round(data.total.owed - data.pending), 0)

/** A manager can join a mobile number to a unit; whoever that is not true of takes it back here. */
function LeaveUnit({ unitId }) {
  const confirm = useConfirm()
  const toast = useToast()
  const navigate = useNavigate()
  const leave = async () => {
    if (!await confirm({ title: 'از این واحد خارج می‌شوید؟', text: 'دیگر هزینه‌ها و پرداخت‌های آن را نمی‌بینید.', ok: 'بله، خارج شوم', danger: true })) return
    try {
      const data = await api(`/units/${unitId}/leave/`, { method: 'POST' })
      toast(data.message)
      navigate('/buildings?all=1', { replace: true })
    } catch (e) {
      toast(e.message, true)
    }
  }
  return <button type="button" className="btn btn-link btn-sm muted" onClick={leave}>این واحد من نیست؛ خروج از واحد</button>
}

export default function ResidentDashboard() {
  const { unitId } = useParams()
  const state = useApi(`/units/${unitId}/dashboard/`)
  useTitle('داشبورد ساکن')
  const unit = state.data?.unit
  const [all, setAll] = useState(false)
  const [open, setOpen] = useState(null) // the cost being looked at

  return (
    <>
      <TopBar title={state.data?.building.name || 'داشبورد ساکن'} links={residentLinks(unitId, state.data?.building)} subtitle={unitLabel(unit)} narrow />
      <main className="page page-narrow">
        <Load state={state}>
          {(data) => {
            const { total, due, pending, building } = data
            const debt = total.owed
            const costs = all ? data.costs : data.costs.slice(0, 5)
            return (
              <div className="d-grid gap-3">
                {building.locked && <PlanNote className="">اشتراک این ساختمان فعال نیست؛ فعلاً ثبت پرداخت و درخواست بسته است.</PlanNote>}
                {data.role === 'owner' && <p className="alert alert-info mb-0">حساب مالک: فقط هزینه‌هایی که «با مالک» است. شارژ جاری پای ساکن است.</p>}
                {data.unit.is_manager && !(debt > 0) ? (
                  <section className="card p-4 text-center">
                    <span className="muted">سهم واحد شما از هزینه‌ها</span>
                    <p className="display-4 fw-bold mb-0">{fa(total.expense)}</p>
                    <span className="muted">تومان</span>
                    <p className="muted small mt-3 mb-0">شما مدیر ساختمان هستید؛ سهم‌تان پرداخت‌شده حساب می‌شود و بدهی ندارید.</p>
                  </section>
                ) : (
                  <section className="card p-4 text-center">
                    <span className="muted">{debt > 0 ? 'بدهی شما' : total.credit > 0 ? 'بستانکار هستید' : 'بدهی ندارید'}</span>
                    <p className={`display-4 fw-bold mb-0 ${debt > 0 ? 'text-danger' : 'text-success'}`}>{fa(debt > 0 ? debt : total.credit)}</p>
                    <span className="muted">تومان</span>
                    {pending > 0 && <div className="alert alert-warning mt-3 mb-0">{toman(pending)} ثبت کرده‌اید و منتظر تأیید مدیر است.</div>}
                    {stillToPay(data) > 0 && due.overdue > 0 && <div className="alert alert-danger mt-3 mb-0">مهلت {toman(due.overdue)} گذشته است.</div>}
                    {stillToPay(data) > 0 && due.next && (
                      <div className="alert alert-warning mt-3 mb-0">{toman(due.next.amount)} را تا {date(noon(due.next.date))} بپردازید.</div>
                    )}
                    {stillToPay(data) > 0 && !building.locked && <Link to={`/units/${unitId}/pay`} className="btn btn-primary btn-lg mt-3"><CreditCard size={22} /> پرداخت می‌کنم</Link>}
                  </section>
                )}
                {has(building, 'maintenance') && !building.locked && <Link to={`/units/${unitId}/maintenance?new=1`} className="btn btn-outline-primary btn-lg"><Wrench size={20} /> چیزی خراب شده؟ خبر بدهید</Link>}

                {(!data.unit.is_manager || data.payments.length > 0 || debt > 0) && <section className="card p-3">
                  <h2 className="h6 fw-bold">پرداخت‌های من</h2>
                  {data.payments.length === 0 && <p className="muted mb-0">هنوز پرداختی ثبت نکرده‌اید.</p>}
                  {data.payments.map((p, i) => (
                    <div key={p.id} className="border-top py-2">
                      <div className="d-flex justify-content-between align-items-center">
                        <div>
                          <div className="fw-semibold">{toman(p.amount)}</div>
                          <div className="small muted">
                            {date(p.created_at)}
                            {p.files_count > 0 && ` · ${fa(p.files_count)} رسید`}
                          </div>
                        </div>
                        <Badge code={p.status}>{p.status_label}</Badge>
                      </div>
                      {p.status === 'rejected' && (
                        <div className="small text-danger mt-1">
                          دلیل رد: {p.reject_reason || 'با مدیر تماس بگیرید.'}
                          {/* only the latest one can still need another try */}
                          {i === 0 && stillToPay(data) > 0 && !building.locked && <Link to={`/units/${unitId}/pay`} className="btn btn-sm btn-primary ms-2">دوباره ثبت می‌کنم</Link>}
                        </div>
                      )}
                    </div>
                  ))}
                  {has(building, 'reports') && <Link to={`/units/${unitId}/pay?view=history`} className="btn btn-link">همه پرداخت‌ها و گزارش</Link>}
                </section>}

                <section className="card p-3">
                  <h2 className="h6 fw-bold">هزینه‌های ساختمان</h2>
                  {data.costs.length === 0 && <p className="muted mb-0">هنوز هزینه‌ای ثبت نشده است.</p>}
                  {costs.map((c) => (
                    <button type="button" key={c.id} className="cost-line" onClick={() => setOpen(c)}>
                      <span>
                        {c.title}
                        <span className="small muted d-block">{date(c.created_at)}{c.due_date && ` · مهلت: ${date(noon(c.due_date))}`}</span>
                        <span className="cost-more">{c.files_count > 0 ? <><Paperclip size={14} /> دیدن فاکتور</> : 'دیدن جزئیات'}</span>
                      </span>
                      <span className="text-nowrap">{toman(c.amount)}</span>
                    </button>
                  ))}
                  {!all && data.costs.length > 5 && <button type="button" className="btn btn-link" onClick={() => setAll(true)}>دیدن بقیه</button>}
                </section>
                {data.plan && <p className="small muted text-center mb-0">پلن ساختمان: {data.plan}</p>}
                {!data.unit.is_manager && <LeaveUnit unitId={unitId} />}
                {open && <CostView cost={open} onClose={() => setOpen(null)} />}
              </div>
            )
          }}
        </Load>
      </main>
    </>
  )
}

function CostView({ cost, onClose }) {
  return (
    <Modal title={cost.title} onClose={onClose}>
      <p className="h4 fw-bold mb-1">{toman(cost.amount)}</p>
      <p className="small muted">{cost.category} · ثبت در {date(cost.created_at)}{cost.due_date && ` · مهلت: ${date(noon(cost.due_date))}`}</p>
      {cost.description && <p style={{ whiteSpace: 'pre-line' }}>{cost.description}</p>}
      <Attachments items={cost.attachments} />
      {!cost.attachments.length && <p className="muted small mb-0">برای این هزینه فاکتوری بارگذاری نشده است.</p>}
    </Modal>
  )
}
