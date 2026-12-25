/* A business's own page: registering, its catalogue and what customers see about it. */
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { FileCheck, ImagePlus, Package, Plus, Trash2, Wrench } from 'lucide-react'
import { api } from '../lib/api'
import { fa, faText, latin } from '../lib/format'
import { useApi, useTitle } from '../lib/hooks'
import { shrink } from '../lib/image'
import { TopBar } from '../components/layout'
import { priceText } from './market'
import { OrderRows } from './orders'
import Schedule from './schedule'
import { Sales, Wallet } from './wallet'
import { Chips, Empty, Field, Load, Modal, MoneyField, Submit, useConfirm, useFields, useSubmit, useToast } from '../components/ui'

const STATUS_NOTE = {
  pending: ['alert-warning', 'ثبت شد و منتظر تأیید است. می‌توانید از همین حالا محصولات و خدماتتان را اضافه کنید.'],
  approved: ['alert-success', 'کسب‌وکار شما تأیید شده است.'],
  rejected: ['alert-danger', 'ثبت شما رد شد. مشخصات را اصلاح و ذخیره کنید تا دوباره بررسی شود.'],
  suspended: ['alert-danger', 'کسب‌وکار شما متوقف شده است.'],
}

export default function Business() {
  useTitle('کسب‌وکار من')
  const state = useApi('/market/business/')
  const [params, setParams] = useSearchParams()
  const view = params.get('view') || 'list'
  const business = state.data?.business
  return (
    <>
      <TopBar title={business?.name || 'کسب‌وکار من'} subtitle={business?.category_name} back="/buildings?all=1" />
      <main className="page page-narrow">
        <Load state={state}>
          {(data) => {
            if (!data.business) {
              return (
                <>
                  <h2 className="h5 fw-bold">ثبت کسب‌وکار</h2>
                  <p className="muted">ثبت‌نام رایگان است. مدیران و ساکنان ساختمان‌ها می‌توانند از شما خرید کنند یا خدمت سفارش بدهند.</p>
                  <ProfileForm data={data} reload={state.reload} />
                </>
              )
            }
            const [tone, note] = STATUS_NOTE[data.business.status]
            return (
              <>
                <div className={`alert ${tone}`}>
                  {note}
                  {data.business.status_reason && <span className="d-block fw-bold">دلیل: {data.business.status_reason}</span>}
                </div>
                <div className="switch switch-many mb-3" role="group" aria-label="بخش‌ها">
                  {[['list', 'محصولات'], ['orders', 'سفارش‌ها'], ['calendar', 'تقویم'], ['money', 'پول من'], ['report', 'گزارش'], ['profile', 'مشخصات']].map(([key, text]) => (
                    <button type="button" key={key} aria-current={view === key ? 'page' : undefined} onClick={() => setParams(key === 'list' ? {} : { view: key })}>{text}</button>
                  ))}
                </div>
                {view === 'profile' ? <ProfileForm data={data} reload={state.reload} />
                  : view === 'orders' ? <OrderRows path="/market/business/orders/" />
                    : view === 'calendar' ? <Schedule />
                    : view === 'money' ? <Wallet /> : view === 'report' ? <Sales /> : <Catalogue />}
              </>
            )
          }}
        </Load>
      </main>
    </>
  )
}

/** The values as a form post, with a picture made small enough when one was chosen. */
async function post(values, name, file) {
  const form = new FormData()
  Object.entries(values).forEach(([key, value]) => form.append(key, value ?? ''))
  if (file) form.append(name, await shrink(file))
  return form
}

function PictureField({ label, current, file, onChange }) {
  return (
    <div className="mb-3 d-flex align-items-center gap-3">
      {current && !file && <img src={current} alt="" className="market-thumb" />}
      <label className="btn btn-outline-primary mb-0">
        <ImagePlus size={18} /> {label}
        <input type="file" accept="image/jpeg,image/png" className="visually-hidden" onChange={(e) => onChange(e.target.files[0] || null)} />
      </label>
      {file && <span className="small text-break">{file.name}</span>}
    </div>
  )
}

function ProfileForm({ data, reload }) {
  const toast = useToast()
  const b = data.business
  const [values, bind] = useFields({
    name: b?.name || '', category: b?.category || '', phone: b?.phone || '', city: b?.city || '',
    address: b?.address || '', about: b?.about || '',
  })
  const [logo, setLogo] = useState(null)
  const [license, setLicense] = useState(null)
  const { submit, busy, errors } = useSubmit(async () => {
    if (!b?.license && !license) throw new Error('عکس یا PDF مجوز کسب‌وکار را انتخاب کنید.')
    const body = await post(values, 'logo', logo)
    if (license) body.append('license', license.type.startsWith('image/') ? await shrink(license) : license)
    await api('/market/business/', { method: b ? 'PATCH' : 'POST', body })
    toast(b ? 'ذخیره شد.' : 'کسب‌وکار شما ثبت شد و پس از تأیید دیده می‌شود.')
    setLogo(null)
    setLicense(null)
    reload()
  })
  return (
    <form className="card p-3" onSubmit={submit}>
      <Field label="نام کسب‌وکار" maxLength={80} required {...bind('name')} error={errors.name} />
      <Field label="زمینه‌ی کار" required options={[['', 'انتخاب کنید'], ...data.categories]} {...bind('category')} error={errors.category} />
      <Field label="شماره تماس" numeric maxLength={20} required hint="مشتری با این شماره تماس می‌گیرد." {...bind('phone')} error={errors.phone} />
      <Field label="شهر" maxLength={60} required {...bind('city')} error={errors.city} />
      <Field label="آدرس (اختیاری)" maxLength={300} {...bind('address')} error={errors.address} />
      <Field label="معرفی کوتاه (اختیاری)" textarea maxLength={1000} {...bind('about')} error={errors.about} />
      <PictureField label="نشان یا عکس (اختیاری)" current={b?.logo} file={logo} onChange={setLogo} />
      <div className="mb-3">
        <span className="form-label d-block">مجوز کسب‌وکار {!b?.license && <span className="text-danger">(لازم است)</span>}</span>
        <label className={`btn btn-outline-primary mb-0${errors.license ? ' border-danger' : ''}`}>
          <FileCheck size={18} /> {b?.license ? 'عوض کردن مجوز' : 'انتخاب عکس یا PDF مجوز'}
          <input type="file" accept="image/jpeg,image/png,application/pdf" className="visually-hidden" onChange={(e) => setLicense(e.target.files[0] || null)} />
        </label>
        {license && <span className="small text-break ms-2">{license.name}</span>}
        {b?.license && !license && <a className="small ms-2" href={b.license} target="_blank" rel="noreferrer">دیدن مجوز فعلی</a>}
        <span className="form-text d-block">پروانه‌ی کسب یا مجوز فعالیت. فقط شما و مدیر سایت آن را می‌بینید. تا ۵ مگابایت.</span>
        {errors.license && <span className="invalid-feedback d-block">{errors.license}</span>}
      </div>
      <p className="alert alert-info">
        ثبت‌نام رایگان است. از هر فروش، {faText(data.commission_percent)} درصد سهم سایت کم می‌شود.
      </p>
      <Submit busy={busy} className="btn btn-primary btn-lg w-100">{b ? 'ذخیره' : 'ثبت کسب‌وکار'}</Submit>
    </form>
  )
}

function Catalogue() {
  const state = useApi('/market/business/listings/')
  const [editing, setEditing] = useState(null) // an item, or {} for a new one
  return (
    <Load state={state}>
      {(data) => (
        <>
          <button type="button" className="btn btn-primary btn-lg w-100 mb-3" onClick={() => setEditing({})}>
            <Plus size={20} /> افزودن محصول یا خدمت
          </button>
          {data.listings.length === 0 && <Empty>هنوز چیزی اضافه نکرده‌اید.</Empty>}
          {data.listings.length > 0 && <p className="small muted">{fa(data.listings.length)} مورد. برای تغییر، رویش بزنید.</p>}
          {data.listings.map((item) => (
            <button type="button" key={item.id} className="card market-item mb-2" onClick={() => setEditing(item)}>
              {item.image ? <img src={item.image} alt="" className="market-thumb" />
                : <span className="market-thumb">{item.kind === 'service' ? <Wrench size={24} /> : <Package size={24} />}</span>}
              <span className="flex-grow-1">
                <strong className="d-block">{item.title}</strong>
                <span className="small muted">{item.kind === 'service' ? 'خدمت' : 'محصول'}</span>
                <span className="d-block">{priceText(item)}</span>
                {item.stock !== null && <span className={`small d-block ${item.stock ? 'muted' : 'text-danger'}`}>{item.stock ? `موجودی: ${fa(item.stock)}` : 'تمام شده'}</span>}
                {item.is_blocked && <span className="small text-danger d-block">مدیر سایت این مورد را مسدود کرده است.</span>}
                {!item.is_active && <span className="small muted d-block">پنهان از مشتری</span>}
              </span>
            </button>
          ))}
          {editing && <ListingModal all={data.listings} item={editing} onClose={() => setEditing(null)} onDone={() => { setEditing(null); state.reload() }} />}
        </>
      )}
    </Load>
  )
}

function ListingModal({ item, all, onClose, onDone }) {
  const toast = useToast()
  const confirm = useConfirm()
  const [values, bind] = useFields({
    kind: item.kind || 'product', title: item.title || '', price: item.price ? String(item.price) : '',
    unit: item.unit || '', description: item.description || '', is_active: item.is_active ?? true,
    group: item.group || '', brand: item.brand || '', stock: item.stock == null ? '' : String(item.stock),
  })
  const [specs, setSpecs] = useState(item.specs?.length ? item.specs : [])
  const [image, setImage] = useState(null)
  const path = item.id ? `/market/business/listings/${item.id}/` : '/market/business/listings/'
  const { submit, busy, errors } = useSubmit(async () => {
    const sent = { ...values, price: latin(values.price), stock: latin(values.stock), specs: JSON.stringify(specs) }
    // an untouched count is not sent back: something may have been sold while this was open
    if (item.id && sent.stock === (item.stock == null ? '' : String(item.stock))) delete sent.stock
    await api(path, { method: 'POST', body: await post(sent, 'image', image) })
    toast('ذخیره شد.')
    onDone()
  })
  const remove = async () => {
    if (!await confirm({ title: `«${item.title}» حذف شود؟`, ok: 'حذف', danger: true })) return
    try {
      await api(path, { method: 'DELETE' })
      toast('حذف شد.')
      onDone()
    } catch (e) {
      toast(e.message, true)
    }
  }
  const service = values.kind === 'service'
  return (
    <Modal title={item.id ? 'تغییر' : 'محصول یا خدمت تازه'} onClose={onClose}>
      <form onSubmit={submit}>
        <Chips label="چیست؟" options={[['product', 'محصول'], ['service', 'خدمت']]} {...bind('kind')} />
        <Field label="نام" maxLength={80} required placeholder={service ? 'نظافت راه‌پله' : 'لامپ کم‌مصرف'} {...bind('title')} error={errors.title} />
        <MoneyField label={service ? 'قیمت (خالی: هنگام تأیید اعلام می‌کنم)' : 'قیمت'} {...bind('price')} />
        {errors.price && <p className="text-danger small">{errors.price}</p>}
        <Field label="واحد (اختیاری)" maxLength={20} placeholder={service ? 'هر بار' : 'عدد'} {...bind('unit')} error={errors.unit} />
        {!service && (
          <Field label="موجودی (خالی: شمرده نشود)" numeric maxLength={7} placeholder="100" {...bind('stock')} error={errors.stock}
                 hint="با هر فروش خودکار کم می‌شود؛ صفر یعنی تمام شده." />
        )}
        <Suggest label="دسته (اختیاری)" list="groups" options={all.map((i) => i.group)} maxLength={40} placeholder={service ? 'نظافت' : 'لامپ'} {...bind('group')} error={errors.group} />
        {!service && <Suggest label="برند (اختیاری)" list="brands" options={all.map((i) => i.brand)} maxLength={40} {...bind('brand')} error={errors.brand} />}
        <Specs rows={specs} onChange={setSpecs} all={all} group={values.group} error={errors.specs} />
        <Field label="توضیح (اختیاری)" textarea maxLength={1000} {...bind('description')} error={errors.description} />
        <PictureField label="عکس" current={item.image} file={image} onChange={setImage} />
        {item.id && (
          <Chips label="مشتری ببیند؟" options={[[true, 'بله'], [false, 'فعلاً نه']]} {...bind('is_active')} />
        )}
        <Submit busy={busy} className="btn btn-primary btn-lg w-100">ذخیره</Submit>
      </form>
      {item.id && <button type="button" className="btn btn-outline-danger w-100 mt-2" onClick={remove}>حذف</button>}
    </Modal>
  )
}

const unique = (values) => [...new Set(values.filter(Boolean))].sort()

/** A text field that offers what this shop has written before. */
function Suggest({ list, options, ...props }) {
  return (
    <>
      <Field list={`suggest-${list}`} autoComplete="off" {...props} />
      <datalist id={`suggest-${list}`}>{unique(options).map((o) => <option key={o} value={o} />)}</datalist>
    </>
  )
}

/** Whatever describes this thing, each as a name and a value the seller chooses. */
function Specs({ rows, onChange, all, group, error }) {
  // names already used for this sort of thing come first
  const alike = all.filter((i) => !group || i.group === group).flatMap((i) => i.specs)
  const set = (at, part, text) => onChange(rows.map((row, i) => (i === at ? row.map((v, p) => (p === part ? text : v)) : row)))
  return (
    <div className="mb-3">
      <span className="form-label d-block">مشخصات (اختیاری)</span>
      {rows.map(([name, value], at) => (
        <div className="d-flex gap-2 mb-2" key={at}>
          <input className="form-control" aria-label="نام مشخصه" placeholder="رنگ نور" maxLength={30} list="suggest-spec-names"
                 value={name} onChange={(e) => set(at, 0, e.target.value)} />
          <input className="form-control" aria-label="مقدار مشخصه" placeholder="آفتابی" maxLength={80} list={`suggest-spec-${at}`}
                 value={value} onChange={(e) => set(at, 1, e.target.value)} />
          <datalist id={`suggest-spec-${at}`}>{unique(all.flatMap((i) => i.specs).filter(([n]) => n === name).map(([, v]) => v)).map((v) => <option key={v} value={v} />)}</datalist>
          <button type="button" className="btn btn-outline-danger" aria-label={`حذف ${name || 'مشخصه'}`} onClick={() => onChange(rows.filter((_, i) => i !== at))}><Trash2 size={16} /></button>
        </div>
      ))}
      <datalist id="suggest-spec-names">{unique(alike.map(([n]) => n)).map((n) => <option key={n} value={n} />)}</datalist>
      {rows.length < 20 && <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => onChange([...rows, ['', '']])}><Plus size={16} /> افزودن مشخصه</button>}
      {error && <span className="invalid-feedback d-block">{error}</span>}
    </div>
  )
}
