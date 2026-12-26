import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Store, BadgeCheck, BarChart3, CalendarDays, Copy, CreditCard, DoorOpen, House, Megaphone, Phone, Receipt, UserPlus, Wallet, Wrench } from 'lucide-react'
import { api, formData } from '../lib/api'
import { date, fa, faText, latin, toman } from '../lib/format'
import { useApi, useTitle } from '../lib/hooks'
import { TopBar } from '../components/layout'
import { has, PlanNote } from '../components/plan'
import { AddUnits, InviteResident, SeatModal } from '../components/units'
import { Handover } from '../components/handover'
import { RejectModal } from '../components/money'
import { CostDetail, CostModal, CostRow } from './costs'
import { Attachments, Badge, Chips, Empty, Field, FilePicker, Load, Modal, MoneyField, More, Pager, Submit, useConfirm, useFields, useSubmit, useToast } from '../components/ui'

export const managerLinks = (id) => [
  [`/buildings/${id}/manage`, 'خانه', House, true],
  [`/buildings/${id}/units`, 'واحدها', DoorOpen, true],
  [`/buildings/${id}/payments`, 'پرداخت‌ها', Wallet, true],
  [`/buildings/${id}/costs`, 'هزینه‌ها', Receipt],
  [`/buildings/${id}/maintenance`, 'تعمیرات', Wrench, true],
  [`/buildings/${id}/events`, 'رویدادها', CalendarDays],
  [`/buildings/${id}/announcements`, 'پیام به ساکنین', Megaphone],
  [`/buildings/${id}/report`, 'گزارش', BarChart3],
  [`/buildings/${id}/memberships`, 'عضویت‌ها', UserPlus],
  [`/buildings/${id}/settings`, 'کارت و شارژ', CreditCard],
  [`/buildings/${id}/subscription`, 'اشتراک', BadgeCheck],
  [`/market?for=building-${id}`, 'بازار خدمات', Store],
]

/** Top bar + data loading shared by the manager pages. */
export function ManagerPage({ title, home, state, children }) {
  const { buildingId } = useParams()
  useTitle(title)
  return (
    <>
      <TopBar title={state.data?.building.name} subtitle="مدیریت ساختمان" heading={home ? undefined : title} links={managerLinks(buildingId)} />
      <main className="page">
        <Load state={state}>
          {(data) => (
            <>
              {data.building?.locked && (
                <PlanNote>این ساختمان بیشتر از سقف رایگان است. تا خرید پلن فقط می‌توانید اطلاعات را ببینید.</PlanNote>
              )}
              {children(data)}
            </>
          )}
        </Load>
      </main>
    </>
  )
}

const STATUSES = [['pending', 'در انتظار تایید'], ['approved', 'تایید شده'], ['rejected', 'رد شده']]

/* ── Dashboard ── */
export function ManagerDashboard() {
  const { buildingId } = useParams()
  const state = useApi(`/buildings/${buildingId}/dashboard/`)
  const [modal, setModal] = useState(null)
  const close = () => setModal(null)
  const saved = () => { close(); state.reload() }

  return (
    <ManagerPage title="داشبورد مدیریت" home state={state}>
      {(data) => (
        <>
          <JoinCode code={data.building.join_code} />
          {!data.has_card && (
            <Link to={`/buildings/${buildingId}/settings`} className="alert alert-warning d-block">
              شماره کارت ساختمان را ثبت کنید تا ساکنین بتوانند پرداخت کنند.
            </Link>
          )}
          <div className="actions mb-3">
            <button type="button" className="btn btn-primary btn-lg" onClick={() => setModal({ kind: 'cost' })}>ثبت هزینه</button>
            <button type="button" className="btn btn-outline-primary btn-lg" onClick={() => setModal({ kind: 'payment' })}>ثبت دریافت پول</button>
          </div>
          {!data.building.locked && (
            <Link to={`/buildings/${buildingId}/announcements?new`} className="btn btn-outline-primary w-100 mb-3">
              <Megaphone size={18} className="ms-1" />پیام به همه‌ی ساکنین
            </Link>
          )}
          <Waiting data={data} buildingId={buildingId} reload={state.reload} />
          <Facade units={data.units} onPick={(unit) => setModal({ kind: 'unit', unit })} />
          {data.units.length < 2 && (
            <Link to={`/buildings/${buildingId}/units?add`} className="alert alert-warning d-block mt-2 mb-0">
              اول همه‌ی واحدهای ساختمان را اضافه کنید تا هزینه‌ها درست تقسیم شود.
            </Link>
          )}
          <Invite code={data.building.join_code} name={data.building.name} />
          <Stats data={data} />

          <section className="mb-3">
            <div className="d-flex justify-content-between align-items-center">
              <h2 className="h6 fw-bold">آخرین هزینه‌ها</h2>
              <Link to={`/buildings/${buildingId}/costs`} className="small">همه هزینه‌ها</Link>
            </div>
            {data.costs.length === 0 && <Empty>هنوز هزینه‌ای ثبت نشده است.</Empty>}
            {data.costs.map((c) => <CostRow key={c.id} cost={c} onOpen={() => setModal({ kind: 'costDetail', id: c.id })} />)}
          </section>

          <section className="card p-3">
            <h2 className="h6 fw-bold">پرداخت‌های اخیر</h2>
            {data.payments.length === 0 ? <p className="muted mb-0">هنوز پرداختی ثبت نشده است.</p>
              : <PaymentsTable payments={data.payments} onChanged={state.reload} />}
          </section>

          {modal?.kind === 'cost' && <CostModal buildingId={buildingId} onClose={close} onDone={saved} />}
          {modal?.kind === 'payment' && <PaymentModal buildingId={buildingId} units={data.units} unit={modal.unit} onClose={close} onDone={saved} />}
          {modal?.kind === 'unit' && <UnitSummary code={data.building.join_code} unit={data.units.find((u) => u.id === modal.unit.id) || modal.unit} onChanged={state.reload} onClose={close} onPay={() => setModal({ kind: 'payment', unit: modal.unit })} />}
          {modal?.kind === 'costDetail' && <CostDetail id={modal.id} buildingId={buildingId} onClose={close} onDone={saved} />}
        </>
      )}
    </ManagerPage>
  )
}

/** Everything that needs the manager's answer, answerable right here. */
function Waiting({ data, buildingId, reload }) {
  const toast = useToast()
  const confirm = useConfirm()
  const [busy, setBusy] = useState(false)
  const [refusing, setRefusing] = useState(null) // the payment being rejected
  const [seating, setSeating] = useState(null) // the newcomer whose unit is being chosen
  const free = data.units.filter((u) => !u.linked && u.is_active)
  const answer = async (url, status, reason, unitId) => {
    if (status === 'rejected' && !reason) {
      if (url.startsWith('/payments/')) return setRefusing(url)
      if (!await confirm({ title: 'این درخواست رد شود؟', ok: 'بله، رد کن', danger: true })) return
    }
    setBusy(true)
    try {
      await api(url, { method: 'PATCH', body: { status, reason, unit_id: unitId } })
      setRefusing(null)
      setSeating(null)
      toast(status === 'approved' ? 'تأیید شد.' : 'رد شد.')
      reload()
    } catch (e) {
      toast(e.message, true)
    } finally {
      setBusy(false)
    }
  }
  const items = [
    ...data.join_requests.map((r) => ({
      key: `j${r.id}`, url: `/memberships/${r.id}/`, join: r, title: `${r.user_name} می‌خواهد عضو شود`,
      detail: [r.unit_number !== null && `واحد ${faText(r.unit_number)}`, <bdi key="p">{faText(r.user_phone)}</bdi>, r.message]
        .filter(Boolean).flatMap((part, i) => (i ? [' · ', part] : [part])),
    })),
    ...data.pending_payments.map((p) => ({
      key: `p${p.id}`, url: `/payments/${p.id}/`, title: `واحد ${faText(p.unit_number)}: ${toman(p.amount)} واریز کرده`,
      detail: `${p.resident} · ${date(p.created_at)}`, payment: p,
    })),
  ]
  if (!items.length && !data.open_requests) return null
  return (
    <section className="card p-3 mb-3 waiting">
      <h2 className="h6 fw-bold">منتظر شما</h2>
      {items.map((item) => (
        <div key={item.key} className="border-top py-2">
          <div className="fw-bold">{item.title}</div>
          <div className="small muted mb-2">
            {item.detail}
            {item.payment?.files_count > 0 && <ReceiptLink id={item.payment.id} />}
          </div>
          <div className="actions">
            <button type="button" className="btn btn-success" disabled={busy} onClick={() => (item.join && item.join.unit_number === null && free.length ? setSeating(item) : answer(item.url, 'approved'))}>تأیید</button>
            <button type="button" className="btn btn-outline-danger" disabled={busy} onClick={() => answer(item.url, 'rejected')}>رد</button>
          </div>
        </div>
      ))}
      {data.open_requests > 0 && (
        <Link to={`/buildings/${buildingId}/maintenance`} className="border-top pt-2 fw-bold d-block">{fa(data.open_requests)} درخواست تعمیر باز است</Link>
      )}
      {refusing && <RejectModal onClose={() => setRefusing(null)} onSend={(reason) => answer(refusing, 'rejected', reason)} />}
      {seating && <SeatModal name={seating.join.user_name} freeUnits={free} onClose={() => setSeating(null)}
                             onChoose={(unitId) => answer(seating.url, 'approved', undefined, unitId)} />}
    </section>
  )
}

function ReceiptLink({ id }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      {' · '}<button type="button" className="btn btn-link btn-sm p-0 align-baseline" onClick={() => setOpen(true)}>دیدن رسید</button>
      {open && <PaymentDetail id={id} onClose={() => setOpen(false)} />}
    </>
  )
}

/** What a neighbour types to ask to join: shown first, copied with one tap. */
function JoinCode({ code }) {
  const toast = useToast()
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      toast('کد کپی شد.')
    } catch {
      toast(`کپی نشد. کد را دستی بفرستید: ${code}`, true)
    }
  }
  return (
    <div className="card p-3 mb-3 join-card">
      <div>
        <span className="muted small d-block">کد ساختمان (برای عضویت ساکنین)</span>
        <bdi dir="ltr" className="join-value">{code}</bdi>
      </div>
      <button type="button" className="btn btn-primary" onClick={copy}><Copy size={18} /> کپی</button>
    </div>
  )
}

/** A link neighbours open to join this building, with the code already filled in. */
function Invite({ code, name }) {
  const toast = useToast()
  const invite = async () => {
    const url = `${window.location.origin}/join/${code}`
    try {
      if (navigator.share) return await navigator.share({ title: name, text: `برای عضویت در ${name} در ساختمان یار:`, url })
      await navigator.clipboard.writeText(url)
      toast('لینک دعوت کپی شد. برای همسایه‌ها بفرستید.')
    } catch (e) {
      if (e.name !== 'AbortError') toast(`لینک دعوت: ${url}`)
    }
    return undefined
  }
  return <button type="button" className="btn btn-outline-primary w-100 my-3" onClick={invite}><UserPlus size={18} /> دعوت همسایه‌ها</button>
}

/** Costs from before the unit joined: a log for the manager, charged only when ticked. */
function PreviousCosts({ unitId, onChanged }) {
  const toast = useToast()
  const state = useApi(`/units/${unitId}/previous-costs/`)
  const [busy, setBusy] = useState(false)
  const data = state.data
  if (!data?.items.length) return null

  const toggle = async (included) => {
    setBusy(true)
    try {
      await api(`/units/${unitId}/`, { method: 'PATCH', body: { include_previous_costs: included } })
      toast(included ? 'هزینه‌های قبلی به حساب این واحد اضافه شد.' : 'هزینه‌های قبلی از حساب این واحد برداشته شد.')
      state.reload()
      onChanged()
    } catch (e) {
      toast(e.message, true)
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="previous border rounded-3 p-3 my-3">
      <div className="d-flex flex-wrap justify-content-between column-gap-2 fw-bold">
        <span>هزینه‌های قبل از عضویت</span><span>{toman(data.amount)}</span>
      </div>
      <p className="small muted mb-2">
        {data.included ? 'در حساب ساکن محاسبه و به او نشان داده می‌شود.' : 'فقط شما می‌بینید؛ برای ساکن محاسبه نمی‌شود.'}
      </p>
      <label className="form-check mb-1">
        <input type="checkbox" className="form-check-input" checked={data.included} disabled={busy} onChange={(e) => toggle(e.target.checked)} />
        <span className="form-check-label">برای ساکن نمایش و محاسبه شود</span>
      </label>
      <More label={`دیدن ${fa(data.items.length)} هزینه`}>
        {data.items.map((c) => (
          <div key={c.id} className="d-flex justify-content-between gap-2 border-top py-1 small">
            <span>{c.title} <span className="muted">{date(c.created_at)}</span></span><span className="text-nowrap">سهم: {toman(c.share)}</span>
          </div>
        ))}
      </More>
    </div>
  )
}

function UnitSummary({ unit, code, onClose, onPay, onChanged }) {
  return (
    <Modal title={`واحد ${faText(unit.number)} — ${unit.resident}`} onClose={onClose}>
      {unit.is_manager && !(unit.total.debt > 0) ? (
        <p className="muted mb-0">واحد خود شماست؛ سهمش پرداخت‌شده حساب می‌شود و بدهی ندارد.</p>
      ) : (
        <>
          <p className={`h4 fw-bold ${unit.total.debt > 0 ? 'text-danger' : 'text-success'}`}>
            {unit.total.debt > 0 ? `بدهی: ${toman(unit.total.owed)}` : 'بدهی ندارد'}
          </p>
          {unit.has_owner && (
            <p className="small mb-2">ساکن: {toman(unit.total.resident.owed)} بدهی · مالک ({unit.owner}): {toman(unit.total.owner.owed)} بدهی</p>
          )}
          <PreviousCosts unitId={unit.id} onChanged={onChanged} />
          <div className="d-grid gap-2">
            <button type="button" className="btn btn-primary btn-lg" onClick={onPay}>ثبت دریافت پول</button>
            {unit.phone && <a className="btn btn-outline-primary btn-lg" href={`tel:${unit.phone}`}><Phone size={18} /> تماس</a>}
            {!unit.linked && <InviteResident unit={unit} code={code} className="btn btn-outline-primary btn-lg" />}
          </div>
        </>
      )}
    </Modal>
  )
}

function Stats({ data }) {
  const { total } = data
  const cards = [
    ['مجموع هزینه', toman(total.expense)],
    ['مجموع دریافتی', toman(total.received)],
    ['موجودی صندوق', <bdi dir="ltr">{fa(total.balance)}</bdi>],
    ['واحدهای بدهکار', `${fa(total.debtors)} واحد`],
  ]
  return (
    <div className="row g-2 mb-3">
      {cards.map(([label, value]) => (
        <div className="col-6 col-lg-3" key={label}>
          <div className="card p-3 h-100 stat"><span className="small muted">{label}</span><b>{value}</b></div>
        </div>
      ))}
    </div>
  )
}

/** One window per unit; lit means no debt. */
function Facade({ units, onPick }) {
  const describe = (u) => [
    `واحد ${faText(u.number)}${u.is_active ? '' : ' (غیرفعال)'} — ${u.resident}`,
    u.total.debt > 0 ? `بدهکار ${fa(u.total.owed)}` : 'بدون بدهی',
  ].join('\n')
  return (
    <section className="sy-facade" aria-label="وضعیت شارژ واحدها">
      <div className="sy-facade-head">
        <h2>چراغ واحدها</h2>
        <span>چراغ روشن یعنی بدهی ندارد؛ روی هر واحد بزنید</span>
      </div>
      <div className="sy-windows">
        {units.map((u) => (
          <button type="button" key={u.id} title={describe(u)} aria-label={describe(u)} onClick={() => onPick(u)}
                  className={`sy-win${!u.is_active ? ' is-off' : u.total.debt <= 0 ? ' is-lit' : ''}`}>{faText(u.number)}</button>
        ))}
      </div>
    </section>
  )
}

function PaymentModal({ buildingId, units, unit, onClose, onDone }) {
  const toast = useToast()
  const sideOf = (u, owner) => (owner ? u?.total.owner : u?.total.resident)
  const owedBy = (u, owner) => (sideOf(u, owner)?.debt > 0 ? String(Math.round(sideOf(u, owner).owed)) : '')
  const [owner, setOwner] = useState(false)
  const [values, bind, setValues] = useFields({ unit_id: unit ? String(unit.id) : '', amount: owedBy(unit, false), description: '' })
  const [files, setFiles] = useState([])
  const { submit, busy } = useSubmit(async () => {
    if (!values.unit_id) throw new Error('واحد را انتخاب کنید.')
    if (!Number(values.amount)) throw new Error('مبلغ را وارد کنید.')
    const data = await api(`/buildings/${buildingId}/payments/`, { method: 'POST', body: formData(owner && picked?.has_owner ? { ...values, for_owner: '1' } : values, files) })
    toast(data.message)
    onDone()
  })
  const picked = units.find((u) => String(u.id) === values.unit_id)
  // choosing a unit or a person fills in what they owe
  const pick = (id) => { setOwner(false); setValues((v) => ({ ...v, unit_id: id, amount: owedBy(units.find((u) => String(u.id) === id), false) })) }
  const pickOwner = (next) => { setOwner(next === 'owner'); setValues((v) => ({ ...v, amount: owedBy(picked, next === 'owner') })) }
  const options = [['', 'انتخاب کنید'], ...units.filter((u) => !u.is_manager || u.total.debt > 0).map((u) => [u.id, `واحد ${faText(u.number)} — ${u.resident}`])]
  return (
    <Modal title="ثبت دریافت پول" onClose={onClose}>
      <form onSubmit={submit}>
        <Field label="از کدام واحد؟" options={options} value={values.unit_id} onChange={pick} />
        {picked?.has_owner && <Chips label="از چه کسی؟" options={[['resident', 'ساکن'], ['owner', 'مالک']]} value={owner ? 'owner' : 'resident'} onChange={pickOwner} />}
        <MoneyField label="چقدر؟" {...bind('amount')} />
        <More label="توضیح یا عکس رسید">
          <Field label="توضیح" textarea maxLength={2000} {...bind('description')} />
          <FilePicker label="رسید" files={files} onChange={setFiles} />
        </More>
        <Submit busy={busy} className="btn btn-primary btn-lg w-100">ثبت</Submit>
      </form>
    </Modal>
  )
}

/** Two clear buttons while something waits; afterwards only an undo. */
function Answer({ status, onChange, onReject }) {
  if (status !== 'pending') {
    return <button type="button" className="btn btn-link btn-sm p-0" onClick={() => onChange('pending')}>برگرداندن</button>
  }
  return (
    <span className="d-inline-flex gap-2">
      <button type="button" className="btn btn-sm btn-success" onClick={() => onChange('approved')}>تأیید</button>
      <button type="button" className="btn btn-sm btn-outline-danger" onClick={onReject}>رد</button>
    </span>
  )
}

/** Used by the dashboard and the payment history: status can be changed in place. */
export function PaymentsTable({ payments, onChanged }) {
  const toast = useToast()
  const [open, setOpen] = useState(null)
  const [refusing, setRefusing] = useState(null)
  const change = async (id, status, reason) => {
    try {
      await api(`/payments/${id}/`, { method: 'PATCH', body: { status, reason } })
      toast('وضعیت پرداخت تغییر کرد.')
      setRefusing(null)
      onChanged()
    } catch (e) {
      toast(e.message, true)
    }
  }
  return (
    <>
      <div className="table-responsive">
        <table className="table table-hover stack">
          <thead><tr><th>واحد</th><th>ساکن</th><th>مبلغ</th><th>تاریخ</th><th>وضعیت</th><th>پاسخ شما</th><th /></tr></thead>
          <tbody>
            {payments.map((p) => (
              <tr key={p.id}>
                <td data-label="واحد">{faText(p.unit_number)}</td><td data-label="ساکن">{p.resident}{p.for_owner && ' (مالک)'}</td><td data-label="مبلغ">{toman(p.amount)}</td><td data-label="تاریخ">{date(p.created_at)}</td>
                <td data-label="وضعیت"><Badge code={p.status}>{p.status_label}</Badge></td>
                <td data-label="پاسخ شما"><Answer status={p.status} onChange={(status) => change(p.id, status)} onReject={() => setRefusing(p.id)} /></td>
                <td><button type="button" className="btn btn-sm btn-outline-primary" onClick={() => setOpen(p.id)}>جزئیات</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {open && <PaymentDetail id={open} onClose={() => setOpen(null)} />}
      {refusing && <RejectModal onClose={() => setRefusing(null)} onSend={(reason) => change(refusing, 'rejected', reason)} />}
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
            {p.reject_reason && <p className="text-danger">دلیل رد: {p.reject_reason}</p>}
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
            <div className="col-12 col-sm-4 col-md"><Field aria-label="واحد" options={[['', 'همه واحدها'], ...data.units.map((u) => [u.id, `واحد ${faText(u.number)}`])]} {...bind('unit')} /></div>
            <div className="col-12 col-sm-4 col-md"><Field aria-label="وضعیت" options={[['', 'همه وضعیت‌ها'], ...STATUSES]} {...bind('status')} /></div>
            <div className="col-12 col-sm-4 col-md"><Field aria-label="ترتیب" options={[['date-desc', 'جدیدترین'], ['date-asc', 'قدیمی‌ترین'], ['amount-desc', 'بیشترین مبلغ'], ['amount-asc', 'کمترین مبلغ']]} {...bind('sort')} /></div>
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
  const [params] = useSearchParams()
  const [adding, setAdding] = useState(params.has('add'))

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
        const wanted = latin(query.trim())
        const list = data.units.filter((u) => u.resident.includes(query.trim()) || String(u.number).includes(wanted) || (wanted && u.phone.includes(wanted)))
        return (
          <>
            <button type="button" className="btn btn-primary btn-lg w-100 mb-3" onClick={() => setAdding(true)}>افزودن واحدها</button>
            {adding && <AddUnits buildingId={buildingId} units={data.units} onClose={() => setAdding(false)} onDone={() => { setAdding(false); state.reload() }} />}
            <Field placeholder="جستجوی نام ساکن یا شماره واحد" aria-label="جستجو" value={query} onChange={setQuery} />
            {list.length === 0 ? <Empty>واحدی پیدا نشد.</Empty> : (
              <div className="card p-3 table-responsive">
                <table className="table stack">
                  <thead><tr><th>واحد</th><th>طبقه</th><th>ساکن</th><th>تماس</th><th>ضریب سهم</th><th>وضعیت</th><th>عملیات</th></tr></thead>
                  <tbody>
                    {list.map((u) => (
                      <tr key={u.id}>
                        <td data-label="واحد">{faText(u.number)}</td><td data-label="طبقه">{faText(u.floor)}</td><td data-label="ساکن">
                          <span>{u.resident}</span>{' '}
                          {u.has_owner && <span className="d-block small muted">مالک: {u.owner}</span>}
                          {!u.linked && (
                            <>
                              {(u.phone || u.name) && <span className="badge text-bg-warning">ثبت‌نام نکرده</span>}{' '}
                              <InviteResident unit={u} code={data.building.join_code} className="btn btn-link btn-sm p-0" />
                            </>
                          )}
                        </td><td data-label="تماس" dir="ltr">{u.phone || '—'}</td><td data-label="ضریب سهم">{fa(u.share)}</td>
                        <td data-label="وضعیت">
                          <button type="button" className={`btn btn-sm ${u.is_active ? 'btn-success' : 'btn-secondary'}`} title="تغییر وضعیت"
                                  onClick={() => call(u.id, { method: 'PATCH', body: { is_active: !u.is_active } }, u.is_active ? 'واحد غیرفعال شد. بدهی قبلی‌اش سر جایش است.' : 'واحد فعال شد.')}>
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
            {editing && <UnitModal unit={editing} building={data.building} onChanged={state.reload} onClose={() => setEditing(null)} onDone={() => { setEditing(null); state.reload() }} />}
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

function UnitModal({ unit, building, onClose, onDone, onChanged }) {
  const toast = useToast()
  const confirm = useConfirm()
  const [values, bind] = useFields({ number: String(unit.number), floor: String(unit.floor), share: String(unit.share), postal_code: unit.postal_code || '',
    residents: String(unit.residents), area: unit.area ? String(unit.area) : '',
    old: unit.opening ? String(Math.round(Math.abs(unit.opening))) : '', oldKind: unit.opening < 0 ? 'credit' : 'debt',
    ...(!unit.linked && { name: unit.name, phone: unit.phone }),
    ...(!unit.owner_linked && { owner_name: unit.owner_name, owner_phone: unit.owner_phone }) })
  const { submit, busy, errors } = useSubmit(async () => {
    const { old, oldKind, ...body } = values
    if (!unit.is_manager) body.opening_balance = `${old && oldKind === 'credit' ? '-' : ''}${old}`
    await api(`/units/${unit.id}/`, { method: 'PATCH', body })
    toast('تغییرات ذخیره شد.')
    onDone()
  })
  const removeOwner = async () => {
    if (!await confirm({ title: `مالک واحد (${unit.owner}) حذف شود؟`, ok: 'بله، حذف کن', danger: true,
      text: 'بدهی و پرداخت‌های حساب مالک به حساب همین واحد اضافه می‌شود.' })) return
    try {
      await api(`/units/${unit.id}/`, { method: 'PATCH', body: { remove_owner: true } })
      toast('مالک حذف شد.')
      onDone()
    } catch (e) {
      toast(e.message, true)
    }
  }
  const disconnect = async () => {
    if (!await confirm({ title: `اتصال ${unit.resident} قطع شود؟`, ok: 'بله، قطع کن', danger: true,
      text: 'دسترسی این شخص به واحد بسته می‌شود. خود واحد و بدهی‌اش سر جایش می‌ماند.' })) return
    try {
      await api(`/units/${unit.id}/`, { method: 'PATCH', body: { disconnect: true } })
      toast('اتصال قطع شد.')
      onDone()
    } catch (e) {
      toast(e.message, true)
    }
  }
  return (
    <Modal title={`ویرایش واحد ${faText(unit.number)}`} onClose={onClose}>
      <form onSubmit={submit}>
        <Field label="شماره واحد" numeric required {...bind('number')} error={errors.number} />
        <Field label="طبقه" numeric required {...bind('floor')} error={errors.floor} />
        <Field label="کد پستی واحد (اختیاری)" numeric maxLength={10} {...bind('postal_code')} error={errors.postal_code} />
        <Field label="ضریب سهم" numeric required hint="عدد صحیح، حداقل ۱. تغییر آن فقط روی هزینه‌های بعدی اثر دارد." {...bind('share')} error={errors.share} />
        <div className="row g-2">
          <div className="col-6"><Field label="تعداد نفرات" numeric {...bind('residents')} error={errors.residents} /></div>
          <div className="col-6"><Field label="متراژ (اختیاری)" numeric {...bind('area')} error={errors.area} /></div>
        </div>
        {!unit.is_manager && (
          <More label="بدهی یا طلب از قبل">
            <p className="small muted">اگر حساب این واحد از دفتر یا اکسل قبلی مانده دارد، اینجا بنویسید.</p>
            <Chips label="این واحد" options={[['debt', 'بدهکار است'], ['credit', 'طلبکار است']]} {...bind('oldKind')} />
            <MoneyField label="چقدر؟" {...bind('old')} />
          </More>
        )}
        {!unit.linked && (
          <>
            <Field label="نام ساکن (اختیاری)" maxLength={100} {...bind('name')} />
            <Field label="موبایل ساکن (اختیاری)" numeric maxLength={13} placeholder="09123456789"
                   hint="با همین شماره که وارد شود، خودش به این واحد وصل می‌شود." {...bind('phone')} error={errors.phone} />
          </>
        )}
        {!unit.has_owner && !has(building, 'owner_account') ? <PlanNote>حساب جدای مالک در پلن این ساختمان فعال نیست.</PlanNote> : (
        <More label="واحد اجاره است (مالک جدا دارد)" open={unit.has_owner || !!errors.owner_phone}>
          {unit.owner_linked ? <p className="mb-2">مالک: <b>{unit.owner}</b> <bdi dir="ltr" className="muted">{unit.owner_phone}</bdi></p> : (
            <>
              <p className="small muted">بالا ساکن (مستأجر) است و این‌جا مالک. هزینه‌هایی که «با مالک» ثبت کنید به حساب مالک می‌رود.</p>
              <Field label="نام مالک" maxLength={100} {...bind('owner_name')} />
              <Field label="موبایل مالک" numeric maxLength={13} placeholder="09123456789"
                     hint="با همین شماره که وارد شود، حساب خودش را می‌بیند." {...bind('owner_phone')} error={errors.owner_phone} />
            </>
          )}
          {unit.has_owner && <button type="button" className="btn btn-outline-danger btn-sm" onClick={removeOwner}>حذف مالک</button>}
        </More>
        )}
        <Submit busy={busy}>ذخیره تغییرات</Submit>
      </form>
      {unit.linked && !unit.is_manager && (
        <button type="button" className="btn btn-outline-danger w-100 mt-2" onClick={disconnect}>قطع اتصال ساکن از این واحد</button>
      )}
      <Handover unit={unit} onDone={onDone} onChanged={onChanged} />
      <PreviousCosts unitId={unit.id} onChanged={onChanged} />
    </Modal>
  )
}

/* ── Membership requests ── */
export function Memberships() {
  const { buildingId } = useParams()
  const state = useApi(`/buildings/${buildingId}/memberships/`)
  const toast = useToast()
  const navigate = useNavigate()
  const [seating, setSeating] = useState(null)
  const confirm = useConfirm()
  const reject = async (id) => {
    if (await confirm({ title: 'این درخواست رد شود؟', ok: 'بله، رد کن', danger: true })) change(id, 'rejected')
  }
  const change = async (id, status, unitId) => {
    try {
      const data = await api(`/memberships/${id}/`, { method: 'PATCH', body: { status, unit_id: unitId } })
      toast(data.message)
      setSeating(null)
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
                  <td data-label="واحد">
                    {r.unit_number !== null ? `واحد ${faText(r.unit_number)}، طبقه ${faText(r.unit_floor)}`
                      : r.needs_details ? 'منتظر تکمیل توسط ساکن' : 'بعد از تأیید'}
                  </td>
                  <td data-label="پیام" className="text-wrap">{r.message || '—'}</td>
                  <td data-label="تاریخ">{date(r.created_at)}</td>
                  <td data-label="وضعیت">
                    <Badge code={r.status}>{r.status_label}</Badge> <Answer status={r.status} onReject={() => reject(r.id)}
                      onChange={(status) => (status === 'approved' && r.unit_number === null && data.free_units.length ? setSeating(r) : change(r.id, status))} />
                    {/* a unit the resident may not take by its number is given to them here */}
                    {r.needs_details && data.free_units.length > 0 && <button type="button" className="btn btn-link btn-sm p-0 ms-2" onClick={() => setSeating(r)}>تعیین واحد</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {seating && <SeatModal name={seating.user_name} freeUnits={data.free_units} onClose={() => setSeating(null)}
                                 onChoose={(unitId) => change(seating.id, 'approved', unitId)} />}
        </div>
      ))}
    </ManagerPage>
  )
}
