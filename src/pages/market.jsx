/* The market, for a manager or a resident: finding a seller and ordering from them. */
import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ClipboardList, Package, Phone, Store, Wrench } from 'lucide-react'
import { keepPlace } from '../lib/cart'
import { fa, faText, toman } from '../lib/format'
import { useApi, useTitle } from '../lib/hooks'
import { Buy, CartBar } from '../components/cart'
import { TopBar } from '../components/layout'
import { Chips, Empty, Field, Load } from '../components/ui'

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
                <Link key={s.id} to={s.own ? '/business' : `/market/${s.id}${keep(place)}`} className="card market-item mb-2 text-decoration-none">
                  {s.logo ? <img src={s.logo} alt="" className="market-thumb" /> : <span className="market-thumb"><Store size={24} /></span>}
                  <span className="flex-grow-1">
                    <strong className="d-block">{s.name}{s.own && <span className="badge text-bg-info ms-2">فروشگاه شما · مدیریت</span>}</strong>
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
  useEffect(() => keepPlace(place), [place])
  return (
    <>
      <TopBar title={state.data?.seller.name} subtitle={state.data?.seller.category} back={`/market${keep(place)}`} />
      <main className="page page-narrow">
        <Load state={state}>{(data) => <Catalogue data={data} place={place} />}</Load>
        <CartBar />
      </main>
    </>
  )
}

/** One shop's goods and services. item: the one the visitor came for, shown first. */
export function Catalogue({ data, place, item }) {
  const { seller, listings } = data
  const sorted = [...listings].sort((a, b) => (b.id === item) - (a.id === item))
  return (
    <>
      <div className="card p-3 mb-3">
        {seller.about && <p className="mb-2">{seller.about}</p>}
        <span className="small muted">{seller.city}{seller.address && `، ${seller.address}`}</span>
        <a href={`tel:${seller.phone}`} className="fw-bold mt-1"><Phone size={16} /> {faText(seller.phone)}</a>
      </div>
      {data.own && <p className="alert alert-info">این کسب‌وکار خودتان است؛ مشتری آن را این‌طور می‌بیند. <Link to="/business" className="fw-bold">رفتن به پنل کسب‌وکار</Link></p>}
      {listings.length === 0 && <Empty>هنوز چیزی ثبت نشده است.</Empty>}
      {sorted.map((i) => (
        <div key={i.id} className="card market-item listing mb-2">
          {i.image ? <img src={i.image} alt="" className="market-thumb" />
            : <span className="market-thumb">{i.kind === 'service' ? <Wrench size={24} /> : <Package size={24} />}</span>}
          <span className="flex-grow-1">
            <Link to={`/shop/products/${i.id}`} className="d-block fw-bold">{i.title}</Link>
            {i.brand && <span className="small muted d-block">{i.brand}</span>}
            {i.description && <span className="small muted d-block market-about">{i.description}</span>}
            <span className="d-block">{priceText(i)}</span>
            <StockNote item={i} />
          </span>
          {!data.own && <span className="buy"><Buy item={i} place={place} /></span>}
        </div>
      ))}
    </>
  )
}
