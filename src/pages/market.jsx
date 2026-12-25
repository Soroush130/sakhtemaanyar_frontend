/* The market, for a manager or a resident: finding a seller and ordering from them. */
import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ClipboardList, Minus, Package, Phone, Plus, Store, Wrench } from 'lucide-react'
import { api } from '../lib/api'
import { fa, faText, toman } from '../lib/format'
import { useApi, useTitle } from '../lib/hooks'
import { useGuest } from '../components/checkout'
import { TopBar } from '../components/layout'
import { Chips, Empty, Field, Load, Submit, useSubmit, useToast } from '../components/ui'

/** Where "home" is for the place the visitor came from: ?for=building-3 or ?for=unit-7. */
export function homeFor(key) {
  const [kind, id] = (key || '').split('-')
  if (kind === 'building' && id) return `/buildings/${id}/manage`
  if (kind === 'unit' && id) return `/units/${id}`
  return '/buildings?all=1'
}

const keep = (key) => (key ? `?for=${key}` : '')

export const priceText = (item) => (item.price === null ? 'قیمت پس از بررسی' : `${toman(item.price)}${item.unit ? ` / ${item.unit}` : ''}`)

export function StockNote({ item }) {
  if (item.stock === null) return null
  return <span className={`small d-block ${item.stock ? 'muted' : 'text-danger fw-bold'}`}>{item.stock ? `موجودی: ${fa(item.stock)} ${item.unit}` : 'ناموجود'}</span>
}

export default function Market() {
  useTitle('بازار خدمات')
  const [params] = useSearchParams()
  const place = params.get('for')
  const [category, setCategory] = useState('')
  const [q, setQ] = useState('')
  const state = useApi(`/market/sellers/?${new URLSearchParams({ category, q })}`)
  return (
    <>
      <TopBar title="بازار خدمات" subtitle="لوازم و خدمات ساختمان" back={homeFor(place)} />
      <main className="page page-narrow">
        <Link to={`/orders${keep(place)}`} className="btn btn-outline-primary w-100 mb-3"><ClipboardList size={18} /> سفارش‌های من</Link>
        <Link to="/shop" className="btn btn-outline-primary w-100 mb-3"><Package size={18} /> همه‌ی محصولات و خدمات، با فیلتر</Link>
        <Field aria-label="جستجو" placeholder="دنبال چه می‌گردید؟ مثلاً نظافت" value={q} onChange={setQ} />
        <Load state={state}>
          {(data) => (
            <>
              {data.categories.length > 1 && <Chips label="دسته" options={[['', 'همه'], ...data.categories.map(([id, name]) => [String(id), name])]} value={category} onChange={setCategory} />}
              {data.sellers.length === 0 && <Empty>{q || category ? 'چیزی پیدا نشد.' : 'هنوز فروشنده‌ای در بازار نیست.'}</Empty>}
              {data.sellers.map((s) => (
                <Link key={s.id} to={`/market/${s.id}${keep(place)}`} className="card market-item mb-2 text-decoration-none">
                  {s.logo ? <img src={s.logo} alt="" className="market-thumb" /> : <span className="market-thumb"><Store size={24} /></span>}
                  <span className="flex-grow-1">
                    <strong className="d-block">{s.name}{s.own && <span className="badge text-bg-info ms-2">فروشگاه شما</span>}</strong>
                    <span className="small muted d-block">{s.category} · {s.city}</span>
                    {s.about && <span className="small d-block market-about">{s.about}</span>}
                  </span>
                </Link>
              ))}
            </>
          )}
        </Load>
      </main>
    </>
  )
}

export function Seller() {
  const { businessId } = useParams()
  const [params] = useSearchParams()
  const place = params.get('for')
  const state = useApi(`/market/sellers/${businessId}/`)
  useTitle(state.data?.seller.name || 'فروشنده')
  return (
    <>
      <TopBar title={state.data?.seller.name} subtitle={state.data?.seller.category} back={`/market${keep(place)}`} />
      <main className="page page-narrow">
        <Load state={state}>{(data) => <Basket data={data} initial={place} reload={state.reload} />}</Load>
      </main>
    </>
  )
}

export function Basket({ data, initial, item, reload }) {
  const navigate = useNavigate()
  const toast = useToast()
  const { seller, listings, places } = data
  // listing id -> quantity; a visitor who pressed «order» on one thing arrives with it chosen
  const [basket, setBasket] = useState(() => (listings.some((i) => i.id === item && i.stock !== 0) ? { [item]: 1 } : {}))
  const [where, setWhere] = useState(places.some((p) => p.key === initial) ? initial : places[0]?.key || 'address')
  const [to, setTo] = useState({ city: '', address: '' })
  const guest = useGuest()
  const [note, setNote] = useState('')
  const chosen = listings.filter((i) => basket[i.id])
  const quoted = chosen.some((i) => i.price === null)
  const total = chosen.reduce((sum, i) => sum + (i.price || 0) * basket[i.id], 0)
  const set = (id, n) => setBasket((b) => ({ ...b, [id]: Math.max(0, Math.min(999, listings.find((i) => i.id === id).stock ?? 999, n)) }))

  const { submit, busy } = useSubmit(async () => {
    const target = places.find((p) => p.key === where)
    if (!target && (to.city.trim().length < 2 || to.address.trim().length < 5)) throw new Error('شهر و نشانی کامل را بنویسید.')
    if (!await guest.signIn()) return
    try {
      const order = await api('/market/orders/', {
        method: 'POST',
        body: {
          business_id: seller.id, ...(target ? { building_id: target.building_id, unit_id: target.unit_id } : to), note,
          total: quoted ? null : total, lines: chosen.map((i) => ({ listing_id: i.id, quantity: basket[i.id] })),
        },
      })
      toast(quoted ? 'درخواست فرستاده شد. بعد از قیمت‌دادن فروشنده خبرتان می‌کنیم.' : 'سفارش ثبت شد. حالا پرداخت کنید.')
      navigate(`/orders/${order.id}`)
    } catch (e) {
      if (e.status === 409) reload()
      throw e
    }
  })

  return (
    <form onSubmit={submit}>
      <div className="card p-3 mb-3">
        {seller.about && <p className="mb-2">{seller.about}</p>}
        <span className="small muted">{seller.city}{seller.address && `، ${seller.address}`}</span>
        <a href={`tel:${seller.phone}`} className="fw-bold mt-1"><Phone size={16} /> {faText(seller.phone)}</a>
      </div>
      {data.own && <p className="alert alert-info">این کسب‌وکار خودتان است؛ مشتری آن را این‌طور می‌بیند.</p>}
      {listings.map((i) => (
        <div key={i.id} className="card market-item mb-2">
          {i.image ? <img src={i.image} alt="" className="market-thumb" />
            : <span className="market-thumb">{i.kind === 'service' ? <Wrench size={24} /> : <Package size={24} />}</span>}
          <span className="flex-grow-1">
            <strong className="d-block">{i.title}</strong>
            {i.brand && <span className="small muted d-block">{i.brand}</span>}
            {i.description && <span className="small muted d-block">{i.description}</span>}
            <span className="d-block">{priceText(i)}</span>
            <StockNote item={i} />
            <Link to={`/shop/products/${i.id}`} className="small">مشخصات کامل</Link>
          </span>
          {!data.own && i.stock !== 0 && (basket[i.id] ? (
            <span className="stepper">
              <button type="button" aria-label={`بیشتر ${i.title}`} onClick={() => set(i.id, basket[i.id] + 1)}><Plus size={18} /></button>
              <b>{fa(basket[i.id])}</b>
              <button type="button" aria-label={`کمتر ${i.title}`} onClick={() => set(i.id, basket[i.id] - 1)}><Minus size={18} /></button>
            </span>
          ) : <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => set(i.id, 1)}>انتخاب</button>)}
        </div>
      ))}
      {chosen.length > 0 && !data.own && (
        <section className="card p-3 mt-3">
          {places.length > 0 && <Field label="برای کجا؟" options={[...places.map((p) => [p.key, p.label]), ['address', 'نشانی دیگر']]} value={where} onChange={setWhere} />}
          {where === 'address' && (
            <>
              <Field label="شهر" maxLength={60} required value={to.city} onChange={(city) => setTo((t) => ({ ...t, city }))} />
              <Field label="نشانی کامل" textarea maxLength={300} required value={to.address} onChange={(address) => setTo((t) => ({ ...t, address }))} />
            </>
          )}
          <Field label={quoted ? 'چه کاری و چه زمانی؟' : 'توضیح (اختیاری)'} textarea maxLength={500} required={quoted} value={note} onChange={setNote} />
          {guest.fields}
          <p className="h5 fw-bold text-center">{quoted ? 'فروشنده قیمت را اعلام می‌کند' : `جمع: ${toman(total)}`}</p>
          <Submit busy={busy} className="btn btn-primary btn-lg w-100">{guest.fields && !guest.waiting ? 'دریافت کد تأیید' : quoted ? 'درخواست قیمت' : 'ثبت سفارش'}</Submit>
          {guest.fields && <p className="text-center small muted mt-2 mb-0">ثبت سفارش یعنی <Link to="/terms">قوانین استفاده</Link> و <Link to="/privacy">حریم خصوصی</Link> را پذیرفته‌اید.</p>}
        </section>
      )}
    </form>
  )
}
