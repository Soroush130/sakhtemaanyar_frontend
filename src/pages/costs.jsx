/* The building's costs: add, correct, remove. */
import { useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { Pencil } from 'lucide-react'
import { api, formData } from '../lib/api'
import { date, faText, jalali, noon, toman } from '../lib/format'
import { useApi } from '../lib/hooks'
import { DeadlineField } from '../components/money'
import { has, PlanNote } from '../components/plan'
import { Attachments, Chips, Empty, Field, FilePicker, Load, Modal, MoneyField, More, Pager, Submit, useFields, useSubmit, useToast } from '../components/ui'
import { ManagerPage } from './manager'

const CATEGORIES = ['آب', 'برق', 'گاز', 'نظافت', 'آسانسور', 'تعمیرات', 'شارژ', 'سایر'].map((c) => [c, c])

export default function Costs() {
  const { buildingId } = useParams()
  const [params] = useSearchParams()
  const [page, setPage] = useState(1)
  const state = useApi(`/buildings/${buildingId}/costs/?page=${page}`)
  const [adding, setAdding] = useState(params.has('new'))
  const [open, setOpen] = useState(null)
  return (
    <ManagerPage title="هزینه‌های ساختمان" state={state}>
      {(data) => (
        <>
          <button type="button" className="btn btn-primary btn-lg w-100 mb-3" onClick={() => setAdding(true)}>ثبت هزینه</button>
          {data.costs.length === 0 && <Empty>هنوز هزینه‌ای ثبت نشده است.</Empty>}
          {data.costs.map((c) => <CostRow key={c.id} cost={c} onOpen={() => setOpen(c.id)} />)}
          <Pager page={data.page} pages={data.pages} onPage={setPage} />
          {adding && <CostModal buildingId={buildingId} onClose={() => setAdding(false)} onDone={() => { setAdding(false); state.reload() }} />}
          {open && <CostDetail id={open} buildingId={buildingId} onClose={() => setOpen(null)} onDone={() => { setOpen(null); state.reload() }} />}
        </>
      )}
    </ManagerPage>
  )
}

export function CostRow({ cost, onOpen }) {
  return (
    <button type="button" className="card p-3 mb-2 w-100 text-start cost-row" onClick={onOpen}>
      <span className="d-flex justify-content-between gap-2 fw-bold"><span>{cost.title}</span><span className="text-nowrap">{toman(cost.amount)}</span></span>
      <span className="small muted">
        {date(cost.created_at)}
        {cost.due_date && ` · مهلت: ${date(noon(cost.due_date))}`}
      </span>
      <span className="cost-more d-flex"><Pencil size={14} /> ویرایش</span>
    </button>
  )
}

const METHODS = [['share', 'ضریب سهم'], ['equal', 'مساوی'], ['residents', 'تعداد نفرات'], ['area', 'متراژ']]

/** How a cost is divided and, when not everyone pays it, between which units. `only` is "" or "3,5". */
function SplitFields({ state, method, only, payer, open: opened, error }) {
  // a cost that is already divided another way can still be changed back
  const locked = !has(state.data?.building, 'split') && !opened
  const units = (state.data?.units || []).filter((u) => u.is_active)
  const picked = only.value ? only.value.split(',').map(Number) : null
  const toggle = (id) => {
    const next = (picked || units.map((u) => u.id)).filter((x) => x !== id)
    if (picked && !picked.includes(id)) next.push(id)
    // everyone ticked again is the same as no choice, and then new arrivals are not left out by mistake
    only.onChange(next.length === units.length ? '' : next.length ? next.join(',') : '0')
  }
  return (
    <>
    {units.some((u) => u.has_owner) && (
      <>
        <Chips label="چه کسی بدهد؟" options={[['', 'ساکن'], ['1', 'مالک']]} value={payer.value} onChange={payer.onChange} />
        {payer.value === '1' && <p className="small muted">واحدهایی که مالک جدا ندارند، خود ساکن می‌دهد.</p>}
      </>
    )}
    {locked ? <PlanNote>روش‌های دیگر تقسیم و انتخاب واحدها در پلن این ساختمان فعال نیست؛ هزینه با ضریب سهم تقسیم می‌شود.</PlanNote> : (
    <More label="تقسیم بین واحدها" open={opened}>
      <Chips label="بر اساس" options={METHODS} value={method.value} onChange={method.onChange} />
      {error && <p className="small text-danger">{error}</p>}
      <span className="form-label d-block">چه واحدهایی بدهند؟</span>
      <div className="chips mb-1" role="group" aria-label="واحدها">
        {units.map((u) => (
          <button type="button" key={u.id} aria-pressed={!picked || picked.includes(u.id)} title={u.resident} onClick={() => toggle(u.id)}>
            {faText(u.number)}
          </button>
        ))}
      </div>
      <p className="small muted mb-0">{picked ? 'فقط واحدهای روشن این هزینه را می‌دهند.' : 'همه‌ی واحدها. برای کنار گذاشتن یک واحد، رویش بزنید.'}</p>
      {method.value === 'residents' && <p className="small muted mb-0">تعداد نفرات هر واحد را در «واحدها» بنویسید. واحد با ۰ نفر چیزی نمی‌دهد.</p>}
    </More>
    )}
    </>
  )
}

export function CostModal({ buildingId, onClose, onDone }) {
  const toast = useToast()
  const [values, bind] = useFields({ title: '', amount: '', category: '', description: '', due_date: '', split_by: 'share', only: '', for_owner: '' })
  const [files, setFiles] = useState([])
  const units = useApi(`/buildings/${buildingId}/units/`)
  const invoices = has(units.data?.building, 'attachments')
  const { submit, busy, errors } = useSubmit(async () => {
    if (!values.category) throw new Error('نوع هزینه را انتخاب کنید.')
    if (!Number(values.amount)) throw new Error('مبلغ را وارد کنید.')
    await api(`/buildings/${buildingId}/costs/`, { method: 'POST', body: formData(values, files) })
    toast('هزینه ثبت شد و بین واحدها تقسیم شد.')
    onDone()
  })
  return (
    <Modal title="ثبت هزینه" onClose={onClose}>
      <form onSubmit={submit}>
        <Chips label="برای چه چیزی؟" options={CATEGORIES} {...bind('category')} />
        <MoneyField label="چقدر؟" {...bind('amount')} />
        <DeadlineField {...bind('due_date')} error={errors.due_date} />
        <SplitFields state={units} method={bind('split_by')} only={bind('only')} payer={bind('for_owner')} error={errors.split_by} />
        <More label="عنوان، توضیح یا عکس فاکتور">
          <Field label="عنوان" placeholder="مثلاً تعمیر پمپ آب" {...bind('title')} />
          <Field label="توضیح" textarea maxLength={2000} {...bind('description')} />
          {invoices ? <FilePicker label="فاکتور" files={files} onChange={setFiles} />
            : <PlanNote>پیوست عکس فاکتور در پلن این ساختمان فعال نیست.</PlanNote>}
        </More>
        <Submit busy={busy} className="btn btn-primary btn-lg w-100">ثبت هزینه</Submit>
      </form>
    </Modal>
  )
}

export function CostDetail({ id, buildingId, onClose, onDone }) {
  const state = useApi(`/costs/${id}/`)
  return (
    <Modal title="ویرایش هزینه" onClose={onClose}>
      <Load state={state}>{(cost) => <CostForm cost={cost} buildingId={buildingId} onDone={onDone} />}</Load>
    </Modal>
  )
}

const jalaliText = (day) => { const j = jalali(noon(day)); return `${j.year}/${j.month}/${j.day}` }

/** Everything about a recorded cost can be corrected, its invoices included. */
function CostForm({ cost, buildingId, onDone }) {
  const toast = useToast()
  // a title made up from the category follows the category when that changes
  const automatic = cost.category === 'سایر' ? 'هزینه ساختمان' : `هزینه ${cost.category}`
  const [values, bind] = useFields({
    category: cost.category, title: cost.title === automatic ? '' : cost.title, amount: String(Math.round(cost.amount)),
    description: cost.description || '', due_date: cost.due_date ? jalaliText(cost.due_date) : '',
    split_by: cost.split_by, only: cost.limited ? cost.unit_ids.join(',') : '', for_owner: cost.for_owner ? '1' : '',
  })
  const [removed, setRemoved] = useState([])
  const [files, setFiles] = useState([])
  const [confirming, setConfirming] = useState(false)
  const units = useApi(`/buildings/${buildingId}/units/`)
  const { submit, busy, errors } = useSubmit(async () => {
    if (!Number(values.amount)) throw new Error('مبلغ را وارد کنید.')
    await api(`/costs/${cost.id}/`, { method: 'PATCH', body: formData({ ...values, remove_files: removed.join(',') }, files) })
    toast('تغییرات ذخیره شد.')
    onDone()
  })
  const remove = useSubmit(async () => {
    await api(`/costs/${cost.id}/`, { method: 'DELETE' })
    toast('هزینه حذف شد.')
    onDone()
  })
  const toggle = (id) => setRemoved((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]))
  return (
    <>
      <p className="small muted">ثبت در {faText(date(cost.created_at))}</p>
      <form onSubmit={submit}>
        <Chips label="برای چه چیزی؟" options={CATEGORIES} {...bind('category')} />
        <MoneyField label="مبلغ" {...bind('amount')} />
        <Field label="عنوان" placeholder={values.category === 'سایر' ? 'هزینه ساختمان' : `هزینه ${values.category}`} {...bind('title')} />
        <Field label="توضیح" textarea maxLength={2000} {...bind('description')} />
        <DeadlineField {...bind('due_date')} current={cost.due_date} error={errors.due_date} />
        <SplitFields state={units} method={bind('split_by')} only={bind('only')} payer={bind('for_owner')} error={errors.split_by}
                     open={cost.limited || cost.split_by !== 'share'} />
        {cost.attachments.map((a) => (
          <div key={a.id} className="mb-2">
            {removed.includes(a.id)
              ? <p className="small text-danger mb-1"><bdi>{a.name}</bdi> با ذخیره کردن پاک می‌شود.</p>
              : <Attachments items={[a]} />}
            <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => toggle(a.id)}>
              {removed.includes(a.id) ? 'پاک نشود' : 'حذف این فایل'}
            </button>
          </div>
        ))}
        {has(units.data?.building, 'attachments') && <FilePicker label="افزودن فاکتور" files={files} onChange={setFiles} />}
        <Submit busy={busy} className="btn btn-primary btn-lg w-100">ذخیره تغییرات</Submit>
      </form>
      <Resplit costId={cost.id} onDone={onDone} />
      {confirming
        ? <button type="button" className="btn btn-danger w-100 mt-2" disabled={remove.busy} onClick={remove.submit}>برای حذف دوباره بزنید</button>
        : <button type="button" className="btn btn-outline-danger w-100 mt-2" onClick={() => setConfirming(true)}>حذف هزینه</button>}
    </>
  )
}

/** The shares were written down when the cost was recorded; this divides it between today's units. */
function Resplit({ costId, onDone }) {
  const toast = useToast()
  const [plan, setPlan] = useState(null)
  const show = useSubmit(async () => setPlan(await api(`/costs/${costId}/resplit/`)))
  const apply = useSubmit(async () => {
    const result = await api(`/costs/${costId}/resplit/`, { method: 'POST' })
    toast(result.message)
    onDone()
  })
  if (!plan) {
    return (
      <button type="button" className="btn btn-outline-primary w-100 mt-2" disabled={show.busy} onClick={show.submit}>
        محاسبه‌ی دوباره‌ی سهم‌ها با وضعیت فعلی
      </button>
    )
  }
  return (
    <div className="border rounded-3 p-3 mt-2">
      {plan.changed ? (
        <>
          <p className="small mb-2">سهم هر واحد از مبلغ ذخیره‌شده‌ی این هزینه ({toman(plan.amount)}) این‌طور می‌شود:</p>
          {plan.units.map((u) => (
            <div key={u.id} className="d-flex flex-wrap justify-content-between column-gap-2 border-top py-1 small">
              <span>واحد {faText(u.number)} <span className="muted">{u.resident}</span></span>
              <span className={u.before === u.after ? 'muted' : 'fw-bold'}>
                {u.before === u.after ? toman(u.after) : `از ${toman(u.before)} به ${toman(u.after)}`}
              </span>
            </div>
          ))}
          <button type="button" className="btn btn-primary w-100 mt-2" disabled={apply.busy} onClick={apply.submit}>همین‌طور تقسیم کن</button>
        </>
      ) : <p className="small mb-0">همین حالا هم بین واحدهای فعلی تقسیم شده است.</p>}
      <button type="button" className="btn btn-link w-100" onClick={() => setPlan(null)}>بستن</button>
    </div>
  )
}
