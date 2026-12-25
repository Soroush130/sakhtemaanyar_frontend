/* Maintenance requests and events, for both managers and residents. */
import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { api, formData } from '../lib/api'
import { date, dateTime, faText, jalali, noon } from '../lib/format'
import { useApi, useTitle } from '../lib/hooks'
import { TopBar } from '../components/layout'
import { JalaliField } from '../components/money'
import { has, PlanNote } from '../components/plan'
import { Attachments, Badge, Chips, Empty, Field, FilePicker, Load, Modal, More, Pager, Submit, useFields, useSubmit, useToast } from '../components/ui'
import { managerLinks } from './manager'
import { residentLinks, unitLabel } from './resident'

const STATUSES = [['pending', 'در انتظار بررسی'], ['in_progress', 'در حال انجام'], ['completed', 'انجام شده'], ['rejected', 'رد شده']]
const TOPICS = ['آسانسور', 'آب و لوله', 'برق و روشنایی', 'گاز', 'در و آیفون', 'نظافت', 'سایر'].map((t) => [t, t])
const PRIORITIES = [['medium', 'عادی'], ['urgent', 'فوری']]

/** The same page serves /buildings/:buildingId/... (manager) and /units/:unitId/... (resident). */
function useScope() {
  const { buildingId, unitId } = useParams()
  return buildingId
    ? { manager: true, base: `/buildings/${buildingId}`, links: () => managerLinks(buildingId) }
    : { manager: false, base: `/units/${unitId}`, links: (building) => residentLinks(unitId, building) }
}

function Frame({ title, state, links, manager, children }) {
  useTitle(title)
  return (
    <>
      <TopBar title={state.data?.building?.name} subtitle={manager ? 'مدیر ساختمان' : unitLabel(state.data?.unit)} heading={title} links={links(state.data?.building)} narrow />
      <main className="page page-narrow">
        <Load state={state}>
          {(data) => (
            <>
              {data.building?.locked && <PlanNote>اشتراک این ساختمان فعال نیست؛ فعلاً ثبت و تغییر بسته است.</PlanNote>}
              {children(data)}
            </>
          )}
        </Load>
      </main>
    </>
  )
}

export function MaintenanceList() {
  const { manager, base, links } = useScope()
  const [filters, setFilters] = useState({ status: '', page: 1 })
  const state = useApi(`${base}/maintenance/?${new URLSearchParams(filters)}`)
  const [params] = useSearchParams()
  const [creating, setCreating] = useState(!manager && params.has('new'))
  const open = has(state.data?.building, 'maintenance') && !state.data?.building?.locked

  return (
    <Frame title="درخواست‌های تعمیر" state={state} links={links} manager={manager}>
      {(data) => (
        <>
          {!has(data.building, 'maintenance') && <PlanNote>ثبت درخواست تعمیر تازه در پلن این ساختمان فعال نیست.</PlanNote>}
          <div className="d-flex gap-2 align-items-start mb-3">
            <Field aria-label="وضعیت" className="flex-grow-1" value={filters.status} options={[['', 'همه وضعیت‌ها'], ...STATUSES]}
                   onChange={(status) => setFilters({ status, page: 1 })} />
            {!manager && has(data.building, 'maintenance') && !data.building.locked && <button type="button" className="btn btn-primary text-nowrap" onClick={() => setCreating(true)}>خبر خرابی</button>}
          </div>
          {data.requests.length === 0 && <Empty>درخواستی در این دسته وجود ندارد.</Empty>}
          {data.requests.map((r) => (
            <Link key={r.id} to={`/maintenance/${r.id}`} className="card p-3 mb-2 text-decoration-none">
              <div className="d-flex justify-content-between gap-2">
                <strong>{r.title}</strong><Badge code={r.status}>{r.status_label}</Badge>
              </div>
              <div className="small muted">
                واحد {faText(r.unit_number)} · {r.resident} · {date(r.created_at)} · اولویت {r.priority_label}
              </div>
            </Link>
          ))}
          <Pager page={data.page} pages={data.pages} onPage={(page) => setFilters((f) => ({ ...f, page }))} />
          {creating && (manager || open) && <RequestModal base={base} onClose={() => setCreating(false)} onDone={() => { setCreating(false); state.reload() }} />}
        </>
      )}
    </Frame>
  )
}

function RequestModal({ base, onClose, onDone }) {
  const toast = useToast()
  const [values, bind] = useFields({ topic: '', description: '', priority: 'medium' })
  const [files, setFiles] = useState([])
  const { submit, busy } = useSubmit(async () => {
    const { topic, description, priority } = values
    if (!topic) throw new Error('بگویید مشکل از کجاست.')
    const title = topic === 'سایر' ? description.trim().slice(0, 60) || 'مشکل دیگر' : `مشکل ${topic}`
    await api(`${base}/maintenance/`, { method: 'POST', body: formData({ title, description: description.trim() || title, priority }, files) })
    toast('به مدیر خبر داده شد.')
    onDone()
  })
  return (
    <Modal title="چه چیزی خراب شده؟" onClose={onClose}>
      <form onSubmit={submit}>
        <Chips label="مشکل از کجاست؟" options={TOPICS} {...bind('topic')} />
        <Chips label="چقدر عجله دارد؟" options={PRIORITIES} {...bind('priority')} />
        <More label="توضیح یا عکس">
          <Field label="توضیح" textarea maxLength={2000} {...bind('description')} />
          <FilePicker label="عکس" files={files} onChange={setFiles} />
        </More>
        <Submit busy={busy} className="btn btn-primary btn-lg w-100">ارسال به مدیر</Submit>
      </form>
    </Modal>
  )
}

export function MaintenanceDetail() {
  const { requestId } = useParams()
  const state = useApi(`/maintenance/${requestId}/`)
  useTitle('جزئیات درخواست')
  const data = state.data
  const back = data && (data.is_manager ? `/buildings/${data.building_id}/maintenance` : `/units/${data.unit_id}/maintenance`)
  return (
    <>
      <TopBar title="جزئیات درخواست" subtitle={data && `کد پیگیری ${faText(data.id)}`} back={back || '/buildings'} />
      <main className="page page-narrow">
        <Load state={state}>{(item) => <RequestView item={item} reload={state.reload} />}</Load>
      </main>
    </>
  )
}

function RequestView({ item, reload }) {
  const toast = useToast()
  const navigate = useNavigate()
  const [confirming, setConfirming] = useState(false)
  const [values, bind] = useFields({ status: item.status, admin_comment: item.admin_comment })
  const { submit, busy } = useSubmit(async () => {
    await api(`/maintenance/${item.id}/`, { method: 'PATCH', body: values })
    toast('وضعیت ثبت شد.')
    reload()
  })
  const remove = useSubmit(async () => {
    await api(`/maintenance/${item.id}/`, { method: 'DELETE' })
    toast('درخواست حذف شد.')
    navigate(`/buildings/${item.building_id}/maintenance`)
  })
  return (
    <div className="d-grid gap-3">
      <section className="card p-3">
        <div className="d-flex gap-2 mb-2"><Badge code={item.status}>{item.status_label}</Badge><Badge code={item.priority}>اولویت {item.priority_label}</Badge></div>
        <h2 className="h5 fw-bold">{item.title}</h2>
        <p className="small muted">واحد {faText(item.unit_number)} · {item.resident} · {dateTime(item.created_at)}</p>
        <p style={{ whiteSpace: 'pre-line' }}>{item.description}</p>
        <Attachments items={item.attachments} />
        <hr />
        <div className="small muted">پاسخ مدیریت</div>
        <p className="mb-0" style={{ whiteSpace: 'pre-line' }}>{item.admin_comment || 'هنوز پاسخی ثبت نشده است.'}</p>
      </section>
      {item.is_manager && (
        <form className="card p-3" onSubmit={submit}>
          <Field label="وضعیت درخواست" options={STATUSES} {...bind('status')} />
          <Field label="پاسخ به ساکن" textarea maxLength={2000} {...bind('admin_comment')} />
          <Submit busy={busy}>ثبت و به‌روزرسانی</Submit>
          <button type="button" className="btn btn-outline-danger mt-2" onClick={() => setConfirming(true)}>حذف درخواست</button>
        </form>
      )}
      {confirming && (
        <Modal title="حذف درخواست" onClose={() => setConfirming(false)}>
          <p>این درخواست برای همیشه حذف شود؟</p>
          <button type="button" className="btn btn-danger" disabled={remove.busy} onClick={remove.submit}>بله، حذف کن</button>
        </Modal>
      )}
    </div>
  )
}

export function Events() {
  const { manager, base, links } = useScope()
  const [page, setPage] = useState(1)
  const state = useApi(`${base}/events/?page=${page}`)
  const [editing, setEditing] = useState(null) // an event, or {} for a new one

  return (
    <Frame title="رویدادها و جلسات" state={state} links={links} manager={manager}>
      {(data) => (
        <>
          {manager && (has(data.building, 'events')
            ? <button type="button" className="btn btn-primary mb-3" onClick={() => setEditing({})}>رویداد جدید</button>
            : <PlanNote>ثبت رویداد تازه در پلن این ساختمان فعال نیست.</PlanNote>)}
          {data.events.length === 0 && <Empty>{manager ? 'اولین رویداد را ثبت کنید تا ساکنین مطلع شوند.' : 'رویدادی برای نمایش نیست.'}</Empty>}
          {data.events.map((e) => (
            <article key={e.id} className="card p-3 mb-2">
              <div className="d-flex justify-content-between gap-2">
                <h2 className="h6 fw-bold mb-1">{e.title}</h2>
                {manager && <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => setEditing(e)}>ویرایش</button>}
              </div>
              <div className="small muted">
                {date(noon(e.date))}
                {e.time && ` · ساعت ${faText(e.time)}`}
                {e.location && ` · ${e.location}`}
              </div>
              {e.description && <p className="mb-0 mt-2" style={{ whiteSpace: 'pre-line' }}>{e.description}</p>}
            </article>
          ))}
          <Pager page={data.page} pages={data.pages} onPage={setPage} />
          {editing && <EventModal base={base} event={editing} onClose={() => setEditing(null)} onDone={() => { setEditing(null); state.reload() }} />}
        </>
      )}
    </Frame>
  )
}

function TimeField({ value, onChange, error }) {
  const [hour = '', minute = ''] = value ? value.split(':') : []
  const two = (n) => String(n).padStart(2, '0')
  const options = (list) => list.map((v) => [v, faText(v)])
  // Keep a minute saved earlier even if it is not a multiple of five.
  const minutes = [...new Set([...Array.from({ length: 12 }, (_, i) => two(i * 5)), ...(minute ? [minute] : [])])].sort()
  return (
    <div className="mb-3">
      <span className="form-label d-block">ساعت (اختیاری)</span>
      <div className="d-flex gap-2 align-items-center" dir="ltr">
        <Field aria-label="ساعت" className="flex-grow-1" value={hour} onChange={(h) => onChange(h ? `${h}:${minute || '00'}` : '')}
               options={[['', '—'], ...options(Array.from({ length: 24 }, (_, i) => two(i)))]} />
        <span>:</span>
        <Field aria-label="دقیقه" className="flex-grow-1" value={minute || '00'} disabled={!hour}
               onChange={(m) => onChange(`${hour}:${m}`)} options={options(minutes.length ? minutes : ['00'])} />
      </div>
      {error && <span className="invalid-feedback d-block">{error}</span>}
    </div>
  )
}

function EventModal({ base, event, onClose, onDone }) {
  const toast = useToast()
  const start = jalali(event.date ? noon(event.date) : new Date())
  const [values, bind] = useFields({
    title: event.title || '', description: event.description || '', time: event.time || '', location: event.location || '',
    day: `${start.year}/${start.month}/${start.day}`,
  })
  const [confirming, setConfirming] = useState(false)

  const { submit, busy, errors } = useSubmit(async () => {
    const { day, ...body } = values
    body.jalali_date = day
    await api(event.id ? `/events/${event.id}/` : `${base}/events/`, { method: event.id ? 'PUT' : 'POST', body })
    toast('رویداد ذخیره شد.')
    onDone()
  })
  const remove = useSubmit(async () => {
    await api(`/events/${event.id}/`, { method: 'DELETE' })
    toast('رویداد حذف شد.')
    onDone()
  })

  return (
    <Modal title={event.id ? 'ویرایش رویداد' : 'رویداد جدید'} onClose={onClose}>
      <form onSubmit={submit}>
        <Field label="عنوان برنامه" {...bind('title')} error={errors.title} />
        <JalaliField label="تاریخ برگزاری" {...bind('day')} />
        {errors.jalali_date && <p className="text-danger small">{errors.jalali_date}</p>}
        <TimeField value={values.time} onChange={bind('time').onChange} error={errors.time} />
        <Field label="محل برگزاری" {...bind('location')} />
        <Field label="توضیحات" textarea maxLength={2000} {...bind('description')} />
        <Submit busy={busy}>ذخیره رویداد</Submit>
      </form>
      {event.id && !confirming && <button type="button" className="btn btn-outline-danger w-100 mt-2" onClick={() => setConfirming(true)}>حذف رویداد</button>}
      {confirming && <button type="button" className="btn btn-danger w-100 mt-2" disabled={remove.busy} onClick={remove.submit}>برای حذف دوباره بزنید</button>}
    </Modal>
  )
}
