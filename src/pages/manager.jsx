import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { api, formData } from '../lib/api'
import { date, fa, faText, toman } from '../lib/format'
import { useApi, useTitle } from '../lib/hooks'
import { TopBar } from '../components/layout'
import { Attachments, Badge, Empty, Field, FilePicker, Load, Modal, Pager, Submit, useFields, useSubmit, useToast } from '../components/ui'

export const managerLinks = (id) => [
  [`/buildings/${id}/manage`, 'داشبورد'],
  [`/buildings/${id}/units`, 'واحدها'],
  [`/buildings/${id}/memberships`, 'درخواست‌های عضویت'],
  [`/buildings/${id}/payments`, 'پرداخت‌ها'],
  [`/buildings/${id}/report`, 'گزارش مالی'],
  [`/buildings/${id}/maintenance`, 'تعمیرات'],
  [`/buildings/${id}/events`, 'رویدادها'],
  ['/buildings', 'تغییر ساختمان'],
]

/** Top bar + data loading shared by the manager pages. */
export function ManagerPage({ title, state, children }) {
  const { buildingId } = useParams()
  useTitle(title)
  return (
    <>
      <TopBar title={state.data?.building.name || title} subtitle={title} links={managerLinks(buildingId)} />
      <main className="page"><Load state={state}>{children}</Load></main>
    </>
  )
}

const CATEGORIES = ['سایر', 'نظافت', 'آب', 'آسانسور', 'تعمیرات', 'برق', 'گاز'].map((c) => [c, c])
const STATUSES = [['pending', 'در انتظار تایید'], ['approved', 'تایید شده'], ['rejected', 'رد شده']]

/* ── Dashboard ── */
export function ManagerDashboard() {
  const { buildingId } = useParams()
  const state = useApi(`/buildings/${buildingId}/dashboard/`)
  const [modal, setModal] = useState(null)
  const close = () => setModal(null)
  const saved = () => { close(); state.reload() }

  return (
    <ManagerPage title="داشبورد مدیریت" state={state}>
      {(data) => (
        <>
          <Stats data={data} />
          <Facade units={data.units} />
          <div className="d-flex flex-wrap gap-2 my-3">
            <button type="button" className="btn btn-primary" onClick={() => setModal({ kind: 'cost' })}>ثبت هزینه جدید</button>
            <button type="button" className="btn btn-outline-primary" onClick={() => setModal({ kind: 'payment' })}>ثبت پرداخت جدید</button>
          </div>

          <section className="card p-3 mb-3">
            <h2 className="h6 fw-bold">هزینه‌های ساختمان</h2>
            {data.costs.length === 0 ? <p className="muted mb-0">هنوز هزینه‌ای ثبت نشده است.</p> : (
              <div className="table-responsive">
                <table className="table table-hover stack">
                  <thead><tr><th>عنوان</th><th>مبلغ</th><th>تاریخ</th><th>فایل‌ها</th></tr></thead>
                  <tbody>
                    {data.costs.map((c) => (
                      <tr key={c.id} className="clickable" onClick={() => setModal({ kind: 'costDetail', id: c.id })}>
                        <td data-label="عنوان"><button type="button" className="btn btn-link p-0">{c.title}</button></td>
                        <td data-label="مبلغ">{toman(c.amount)}</td><td data-label="تاریخ">{date(c.created_at)}</td>
                        <td data-label="فایل‌ها">{c.files_count ? fa(c.files_count) : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="card p-3">
            <h2 className="h6 fw-bold">پرداخت‌های اخیر</h2>
            {data.payments.length === 0 ? <p className="muted mb-0">هنوز پرداختی ثبت نشده است.</p>
              : <PaymentsTable payments={data.payments} onChanged={state.reload} />}
          </section>

          {modal?.kind === 'cost' && <CostModal buildingId={buildingId} onClose={close} onDone={saved} />}
          {modal?.kind === 'payment' && <PaymentModal buildingId={buildingId} units={data.units} onClose={close} onDone={saved} />}
          {modal?.kind === 'costDetail' && <CostDetail id={modal.id} onClose={close} />}
        </>
      )}
    </ManagerPage>
  )
}

function Stats({ data }) {
  const { month, total, month_name: name } = data
  const cards = [
    ['مجموع هزینه', toman(month.expense), toman(total.expense)],
    ['مجموع دریافتی', toman(month.received), toman(total.received)],
    ['موجودی صندوق', <bdi dir="ltr">{fa(month.balance)}</bdi>, <bdi dir="ltr">{fa(total.balance)}</bdi>],
    ['واحدهای بدهکار', `${fa(month.debtors)} واحد`, `${fa(total.debtors)} واحد`],
  ]
  return (
    <div className="row g-2 mb-3">
      {cards.map(([label, value, all]) => (
        <div className="col-6 col-lg-3" key={label}>
          <div className="card p-3 h-100 stat">
            <span className="small muted">{label} · {faText(name)}</span>
            <b>{value}</b>
            <p className="sy-total">از ابتدا: <strong>{all}</strong></p>
          </div>
        </div>
      ))}
    </div>
  )
}

/** One window per unit; lit means no debt. */
function Facade({ units }) {
  const [period, setPeriod] = useState('total')
  const describe = (u) => [
    `واحد ${faText(u.number)}${u.is_active ? '' : ' (غیرفعال)'} — ${u.resident}`,
    `این ماه: ${u.month.debt > 0 ? `بدهکار ${fa(u.month.owed)}` : 'بدون بدهی'}`,
    `از ابتدا: ${u.total.debt > 0 ? `بدهکار ${fa(u.total.owed)}` : 'بدون بدهی'}`,
  ].join('\n')
  return (
    <section className="sy-facade" aria-label="وضعیت شارژ واحدها">
      <div className="sy-facade-head">
        <h2>چراغ واحدها</h2>
        <div className="sy-switch" role="group" aria-label="بازه محاسبه">
          {[['month', 'این ماه'], ['total', 'از ابتدا']].map(([key, label]) => (
            <button type="button" key={key} aria-pressed={period === key} onClick={() => setPeriod(key)}>{label}</button>
          ))}
        </div>
        <span>چراغ روشن یعنی بدهی ندارد</span>
      </div>
      <div className="sy-windows">
        {units.map((u) => (
          <span key={u.id} title={describe(u)} aria-label={describe(u)}
                className={`sy-win${!u.is_active ? ' is-off' : u[period].debt <= 0 ? ' is-lit' : ''}`}>{faText(u.number)}</span>
        ))}
      </div>
    </section>
  )
}

function CostModal({ buildingId, onClose, onDone }) {
  const toast = useToast()
  const [values, bind] = useFields({ title: '', amount: '', category: 'سایر', description: '' })
  const [files, setFiles] = useState([])
  const { submit, busy } = useSubmit(async () => {
    await api(`/buildings/${buildingId}/costs/`, { method: 'POST', body: formData(values, files) })
    toast('هزینه ثبت شد.')
    onDone()
  })
  return (
    <Modal title="ثبت هزینه جدید" onClose={onClose}>
      <form onSubmit={submit}>
        <Field label="عنوان هزینه" placeholder="مثلاً تعمیر آسانسور" required {...bind('title')} />
        <Field label="مبلغ (تومان)" numeric required {...bind('amount')} />
        <Field label="دسته‌بندی" options={CATEGORIES} {...bind('category')} />
        <Field label="توضیح (اختیاری)" textarea {...bind('description')} />
        <FilePicker label="فاکتور و مدارک" files={files} onChange={setFiles} />
        <Submit busy={busy}>ثبت هزینه</Submit>
      </form>
    </Modal>
  )
}

function PaymentModal({ buildingId, units, onClose, onDone }) {
  const toast = useToast()
  const [values, bind] = useFields({ unit_id: '', amount: '', description: '' })
  const [files, setFiles] = useState([])
  const { submit, busy } = useSubmit(async () => {
    if (!values.unit_id) throw new Error('واحد را انتخاب کنید.')
    const data = await api(`/buildings/${buildingId}/payments/`, { method: 'POST', body: formData(values, files) })
    toast(data.message)
    onDone()
  })
  const options = [['', 'انتخاب کنید'], ...units.map((u) => [u.id, `واحد ${faText(u.number)} — ${u.resident}`])]
  return (
    <Modal title="ثبت پرداخت جدید" onClose={onClose}>
      <form onSubmit={submit}>
        <Field label="واحد" options={options} {...bind('unit_id')} />
        <Field label="مبلغ (تومان)" numeric required {...bind('amount')} />
        <Field label="توضیح (اختیاری)" textarea {...bind('description')} />
        <FilePicker label="رسیدها" files={files} onChange={setFiles} />
        <Submit busy={busy}>ثبت پرداخت</Submit>
      </form>
    </Modal>
  )
}

function CostDetail({ id, onClose }) {
  const state = useApi(`/costs/${id}/`)
  return (
    <Modal title="جزئیات هزینه" onClose={onClose}>
      <Load state={state}>
        {(c) => (
          <>
            <h3 className="h6 fw-bold">{c.title}</h3>
            <p>{toman(c.amount)} · {c.category} · {date(c.created_at)}</p>
            <p style={{ whiteSpace: 'pre-line' }}>{c.description || 'بدون توضیح'}</p>
            <Attachments items={c.attachments} />
          </>
        )}
      </Load>
    </Modal>
  )
}

/** Used by the dashboard and the payment history: status can be changed in place. */
export function PaymentsTable({ payments, onChanged }) {
  const toast = useToast()
  const [open, setOpen] = useState(null)
  const change = async (id, status) => {
    try {
      await api(`/payments/${id}/`, { method: 'PATCH', body: { status } })
      toast('وضعیت پرداخت تغییر کرد.')
      onChanged()
    } catch (e) {
      toast(e.message, true)
    }
  }
  return (
    <>
      <div className="table-responsive">
        <table className="table table-hover stack">
          <thead><tr><th>واحد</th><th>ساکن</th><th>مبلغ</th><th>تاریخ</th><th>وضعیت</th><th>تغییر وضعیت</th><th /></tr></thead>
          <tbody>
            {payments.map((p) => (
              <tr key={p.id}>
                <td data-label="واحد">{faText(p.unit_number)}</td><td data-label="ساکن">{p.resident}</td><td data-label="مبلغ">{toman(p.amount)}</td><td data-label="تاریخ">{date(p.created_at)}</td>
                <td data-label="وضعیت"><Badge code={p.status}>{p.status_label}</Badge></td>
                <td data-label="تغییر وضعیت">
                  <select className="form-select form-select-sm w-auto" value={p.status} aria-label="تغییر وضعیت"
                          onChange={(e) => change(p.id, e.target.value)}>
                    {STATUSES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                </td>
                <td><button type="button" className="btn btn-sm btn-outline-primary" onClick={() => setOpen(p.id)}>جزئیات</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {open && <PaymentDetail id={open} onClose={() => setOpen(null)} />}
    </>
  )
}

function PaymentDetail({ id, onClose }) {
  const state = useApi(`/payments/${id}/`)
  return (
    <Modal title="جزئیات پرداخت" onClose={onClose}>
      <Load state={state}>
        {(p) => (
          <>
            <p>واحد {faText(p.unit_number)} · {p.resident}</p>
            <p>{toman(p.amount)} · {date(p.created_at)} · <Badge code={p.status}>{p.status_label}</Badge></p>
            <p style={{ whiteSpace: 'pre-line' }}>{p.description || 'بدون توضیح'}</p>
            <Attachments items={p.attachments} />
          </>
        )}
      </Load>
    </Modal>
  )
}

/* ── Payment history ── */
export function PaymentHistory() {
  const { buildingId } = useParams()
  const [filters, setFilters] = useState({ q: '', unit: '', status: '', sort: 'date-desc', page: 1 })
  const state = useApi(`/buildings/${buildingId}/payments/?${new URLSearchParams(filters)}`)
  const bind = (name) => ({ value: filters[name], onChange: (v) => setFilters((f) => ({ ...f, [name]: v, page: 1 })), className: '' })

  return (
    <ManagerPage title="تاریخچه پرداخت‌ها" state={state}>
      {(data) => (
        <>
          <div className="row g-2 mb-3">
            {[['کل پرداخت‌ها', fa(data.stats.total)], ['تایید شده', fa(data.stats.approved)], ['در انتظار', fa(data.stats.pending)],
              ['رد شده', fa(data.stats.rejected)], ['جمع تایید شده', toman(data.stats.approved_amount)]].map(([label, value]) => (
              <div className="col-6 col-md" key={label}><div className="card p-3 h-100 stat"><span className="small muted">{label}</span><b>{value}</b></div></div>
            ))}
          </div>
          <div className="row g-2 mb-3">
            <div className="col-md-4"><Field placeholder="جستجو: نام، واحد، توضیح" aria-label="جستجو" {...bind('q')} /></div>
            <div className="col-4 col-md"><Field aria-label="واحد" options={[['', 'همه واحدها'], ...data.units.map((u) => [u.id, `واحد ${faText(u.number)}`])]} {...bind('unit')} /></div>
            <div className="col-4 col-md"><Field aria-label="وضعیت" options={[['', 'همه وضعیت‌ها'], ...STATUSES]} {...bind('status')} /></div>
            <div className="col-4 col-md"><Field aria-label="ترتیب" options={[['date-desc', 'جدیدترین'], ['date-asc', 'قدیمی‌ترین'], ['amount-desc', 'بیشترین مبلغ'], ['amount-asc', 'کمترین مبلغ']]} {...bind('sort')} /></div>
          </div>
          {data.payments.length === 0 ? <Empty>پرداختی با این مشخصات پیدا نشد.</Empty>
            : <div className="card p-3"><PaymentsTable payments={data.payments} onChanged={state.reload} /></div>}
          <Pager page={data.page} pages={data.pages} onPage={(page) => setFilters((f) => ({ ...f, page }))} />
        </>
      )}
    </ManagerPage>
  )
}

/* ── Units ── */
export function Units() {
  const { buildingId } = useParams()
  const state = useApi(`/buildings/${buildingId}/units/`)
  const toast = useToast()
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState(null)
  const [removing, setRemoving] = useState(null)

  const call = async (id, options, message) => {
    try {
      await api(`/units/${id}/`, options)
      toast(message)
      state.reload()
    } catch (e) {
      toast(e.message, true)
    }
  }

  return (
    <ManagerPage title="مدیریت واحدها" state={state}>
      {(data) => {
        const list = data.units.filter((u) => u.resident.includes(query) || String(u.number).includes(query))
        return (
          <>
            <Field placeholder="جستجوی نام ساکن یا شماره واحد" aria-label="جستجو" value={query} onChange={setQuery} />
            {list.length === 0 ? <Empty>واحدی پیدا نشد.</Empty> : (
              <div className="card p-3 table-responsive">
                <table className="table stack">
                  <thead><tr><th>واحد</th><th>طبقه</th><th>ساکن</th><th>تماس</th><th>ضریب سهم</th><th>وضعیت</th><th>عملیات</th></tr></thead>
                  <tbody>
                    {list.map((u) => (
                      <tr key={u.id}>
                        <td data-label="واحد">{faText(u.number)}</td><td data-label="طبقه">{faText(u.floor)}</td><td data-label="ساکن">{u.resident}</td><td data-label="تماس" dir="ltr">{u.phone}</td><td data-label="ضریب سهم">{fa(u.share)}</td>
                        <td data-label="وضعیت">
                          <button type="button" className={`btn btn-sm ${u.is_active ? 'btn-success' : 'btn-secondary'}`} title="تغییر وضعیت"
                                  onClick={() => call(u.id, { method: 'PATCH', body: { is_active: !u.is_active } }, 'وضعیت واحد تغییر کرد.')}>
                            {u.is_active ? 'فعال' : 'غیرفعال'}
                          </button>
                        </td>
                        <td data-label="عملیات">
                          <button type="button" className="btn btn-sm btn-outline-primary me-1" onClick={() => setEditing(u)}>ویرایش</button>
                          <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => setRemoving(u)}>حذف</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {editing && <UnitModal unit={editing} onClose={() => setEditing(null)} onDone={() => { setEditing(null); state.reload() }} />}
            {removing && (
              <Modal title="حذف واحد" onClose={() => setRemoving(null)}>
                <p>واحد {faText(removing.number)} ({removing.resident}) حذف شود؟</p>
                <button type="button" className="btn btn-danger"
                        onClick={() => { call(removing.id, { method: 'DELETE' }, 'واحد حذف شد.'); setRemoving(null) }}>بله، حذف کن</button>
              </Modal>
            )}
          </>
        )
      }}
    </ManagerPage>
  )
}

function UnitModal({ unit, onClose, onDone }) {
  const toast = useToast()
  const [values, bind] = useFields({ number: String(unit.number), floor: String(unit.floor), share: String(unit.share) })
  const { submit, busy, errors } = useSubmit(async () => {
    await api(`/units/${unit.id}/`, { method: 'PATCH', body: values })
    toast('تغییرات ذخیره شد.')
    onDone()
  })
  return (
    <Modal title={`ویرایش واحد ${faText(unit.number)}`} onClose={onClose}>
      <form onSubmit={submit}>
        <Field label="شماره واحد" numeric required {...bind('number')} error={errors.number} />
        <Field label="طبقه" numeric required {...bind('floor')} error={errors.floor} />
        <Field label="ضریب سهم" numeric required hint="عدد صحیح، حداقل ۱" {...bind('share')} error={errors.share} />
        <Submit busy={busy}>ذخیره تغییرات</Submit>
      </form>
    </Modal>
  )
}

/* ── Membership requests ── */
export function Memberships() {
  const { buildingId } = useParams()
  const state = useApi(`/buildings/${buildingId}/memberships/`)
  const toast = useToast()
  const navigate = useNavigate()
  const change = async (id, status) => {
    try {
      const data = await api(`/memberships/${id}/`, { method: 'PATCH', body: { status } })
      toast(data.message)
      state.reload()
    } catch (e) {
      toast(e.message, true)
    }
  }
  return (
    <ManagerPage title="درخواست‌های عضویت" state={state}>
      {(data) => (data.requests.length === 0 ? (
        <Empty>
          هنوز درخواستی نرسیده است.
          <button type="button" className="btn btn-link" onClick={() => navigate(`/buildings/${buildingId}/manage`)}>بازگشت به داشبورد</button>
        </Empty>
      ) : (
        <div className="card p-3 table-responsive">
          <table className="table stack">
            <thead><tr><th>کاربر</th><th>واحد</th><th>پیام</th><th>تاریخ</th><th>وضعیت</th></tr></thead>
            <tbody>
              {data.requests.map((r) => (
                <tr key={r.id}>
                  <td data-label="کاربر">{r.user_name}<div className="small muted" dir="ltr">{r.user_phone}</div></td>
                  <td data-label="واحد">واحد {faText(r.unit_number)}، طبقه {faText(r.unit_floor)}</td>
                  <td data-label="پیام" className="text-wrap">{r.message || '—'}</td>
                  <td data-label="تاریخ">{date(r.created_at)}</td>
                  <td data-label="وضعیت">
                    <select className="form-select form-select-sm w-auto" value={r.status} aria-label="وضعیت"
                            onChange={(e) => change(r.id, e.target.value)}>
                      {STATUSES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </ManagerPage>
  )
}
