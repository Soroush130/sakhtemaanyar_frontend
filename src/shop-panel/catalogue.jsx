/* The shop's catalogue: a table of what it sells, and the form of one item. */
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Package, Plus, Trash2, Wrench } from 'lucide-react'
import { api } from '../lib/api'
import { fa, latin } from '../lib/format'
import { useApi, useTitle } from '../lib/hooks'
import { Chips, Empty, Field, Load, Modal, MoneyField, Submit, useConfirm, useFields, useSubmit, useToast } from '../components/ui'
import { priceText } from '../pages/market'
import { PageHead } from '../panel/head'
import { PictureField, post } from './form'

export default function Catalogue() {
  useTitle('محصولات و خدمات')
  const state = useApi('/market/business/listings/')
  const [params, setParams] = useSearchParams()
  const [editing, setEditing] = useState(params.has('new') ? {} : null) // an item, or {} for a new one
  const [q, setQ] = useState('')
  const [kind, setKind] = useState('')
  const close = () => { setEditing(null); if (params.has('new')) setParams({}, { replace: true }) }
  return (
    <>
      <PageHead section="کالا و خدمت" title="محصولات و خدمات">
        <button type="button" className="btn btn-primary" onClick={() => setEditing({})}><Plus size={18} /> افزودن محصول یا خدمت</button>
      </PageHead>
      <Load state={state}>
        {(data) => {
          const found = data.listings.filter((i) => (!kind || i.kind === kind)
            && `${i.title} ${i.group} ${i.brand}`.toLowerCase().includes(q.trim().toLowerCase()))
          return (
            <>
              <div className="card p-3 mb-3 filters">
                <input className="form-control" type="search" placeholder="جستجو در نام، دسته و برند" aria-label="جستجو" value={q} onChange={(e) => setQ(e.target.value)} />
                <div>
                  <span className="small muted d-block">نوع</span>
                  <select className="form-select" aria-label="نوع" value={kind} onChange={(e) => setKind(e.target.value)}>
                    <option value="">همه</option><option value="product">محصول</option><option value="service">خدمت</option>
                  </select>
                </div>
              </div>
              <span className="small muted d-block mb-2">{fa(found.length)} مورد</span>
              {found.length === 0 ? <Empty>{data.listings.length ? 'چیزی پیدا نشد.' : 'هنوز چیزی اضافه نکرده‌اید.'}</Empty> : (
                <div className="card p-2">
                  <div className="table-responsive">
                    <table className="table table-hover stack">
                      <thead><tr><th>نام</th><th>نوع</th><th>دسته و برند</th><th>قیمت</th><th>موجودی</th><th>در سایت</th></tr></thead>
                      <tbody>
                        {found.map((item) => (
                          <tr key={item.id} className="clickable" onClick={() => setEditing(item)}>
                            <td data-label="نام">
                              <button type="button" className="btn btn-link p-0 fw-bold d-inline-flex align-items-center gap-2 text-start">
                                {item.image ? <img src={item.image} alt="" className="cell-thumb" />
                                  : <span className="cell-thumb">{item.kind === 'service' ? <Wrench size={18} /> : <Package size={18} />}</span>}
                                {item.title}
                              </button>
                            </td>
                            <td data-label="نوع">{item.kind === 'service' ? 'خدمت' : 'محصول'}</td>
                            <td data-label="دسته و برند">{[item.group, item.brand].filter(Boolean).join(' · ') || '—'}</td>
                            <td data-label="قیمت">{priceText(item)}</td>
                            <td data-label="موجودی">{item.stock === null ? '—' : item.stock ? fa(item.stock) : <span className="badge text-bg-danger">تمام شده</span>}</td>
                            <td data-label="در سایت">
                              {item.is_blocked ? <span className="badge text-bg-danger">مسدود توسط مدیر</span>
                                : item.is_active ? <span className="badge text-bg-success">نمایش</span> : <span className="badge text-bg-secondary">پنهان</span>}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
              {editing && <ListingModal all={data.listings} item={editing} onClose={close} onDone={() => { close(); state.reload() }} />}
            </>
          )
        }}
      </Load>
    </>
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
