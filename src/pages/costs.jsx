/* The building's costs: add, correct, remove. */
import { useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { Pencil } from 'lucide-react'
import { api, formData } from '../lib/api'
import { date, faText, jalali, noon, toman } from '../lib/format'
import { useApi } from '../lib/hooks'
import { DeadlineField } from '../components/money'
import { Attachments, Chips, Empty, Field, FilePicker, Load, Modal, MoneyField, More, Pager, Submit, useFields, useSubmit, useToast } from '../components/ui'
import { ManagerPage } from './manager'

const CATEGORIES = ['آب', 'برق', 'گاز', 'نظافت', 'آسانسور', 'تعمیرات', 'سایر'].map((c) => [c, c])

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
          {open && <CostDetail id={open} onClose={() => setOpen(null)} onDone={() => { setOpen(null); state.reload() }} />}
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

export function CostModal({ buildingId, onClose, onDone }) {
  const toast = useToast()
  const [values, bind] = useFields({ title: '', amount: '', category: '', description: '', due_date: '' })
  const [files, setFiles] = useState([])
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
        <More label="عنوان، توضیح یا عکس فاکتور">
          <Field label="عنوان" placeholder="مثلاً تعمیر پمپ آب" {...bind('title')} />
          <Field label="توضیح" textarea {...bind('description')} />
          <FilePicker label="فاکتور" files={files} onChange={setFiles} />
        </More>
        <Submit busy={busy} className="btn btn-primary btn-lg w-100">ثبت هزینه</Submit>
      </form>
    </Modal>
  )
}

export function CostDetail({ id, onClose, onDone }) {
  const state = useApi(`/costs/${id}/`)
  return (
    <Modal title="ویرایش هزینه" onClose={onClose}>
      <Load state={state}>{(cost) => <CostForm cost={cost} onDone={onDone} />}</Load>
    </Modal>
  )
}

const jalaliText = (day) => { const j = jalali(noon(day)); return `${j.year}/${j.month}/${j.day}` }

/** Everything about a recorded cost can be corrected, its invoices included. */
function CostForm({ cost, onDone }) {
  const toast = useToast()
  // a title made up from the category follows the category when that changes
  const automatic = cost.category === 'سایر' ? 'هزینه ساختمان' : `هزینه ${cost.category}`
  const [values, bind] = useFields({
    category: cost.category, title: cost.title === automatic ? '' : cost.title, amount: String(Math.round(cost.amount)),
    description: cost.description || '', due_date: cost.due_date ? jalaliText(cost.due_date) : '',
  })
  const [removed, setRemoved] = useState([])
  const [files, setFiles] = useState([])
  const [confirming, setConfirming] = useState(false)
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
        <Field label="توضیح" textarea {...bind('description')} />
        <DeadlineField {...bind('due_date')} current={cost.due_date} error={errors.due_date} />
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
        <FilePicker label="افزودن فاکتور" files={files} onChange={setFiles} />
        <Submit busy={busy} className="btn btn-primary btn-lg w-100">ذخیره تغییرات</Submit>
      </form>
      {confirming
        ? <button type="button" className="btn btn-danger w-100 mt-2" disabled={remove.busy} onClick={remove.submit}>برای حذف دوباره بزنید</button>
        : <button type="button" className="btn btn-outline-danger w-100 mt-2" onClick={() => setConfirming(true)}>حذف هزینه</button>}
    </>
  )
}
