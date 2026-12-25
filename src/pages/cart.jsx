/* The cart: what was chosen, grouped by shop, where to send it, and paying. One order for each shop. */
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Package, Store } from 'lucide-react'
import { api } from '../lib/api'
import { dropItems, placeKept, setQuantity, useCart } from '../lib/cart'
import { fa, toman } from '../lib/format'
import { useApi, useTitle } from '../lib/hooks'
import { Quantity } from '../components/cart'
import { useGuest } from '../components/checkout'
import { Empty, Field, Load, useToast } from '../components/ui'
import { ShopBar } from './shop'

export default function Cart() {
  useTitle('سبد خرید')
  const cart = useCart()
  const ids = Object.keys(cart).sort().join(',')
  const state = useApi(`/shop/cart/?ids=${ids}`)
  return (
    <>
      <ShopBar title="سبد خرید" />
      <main className="page page-narrow">
        {!ids ? (
          <Empty>سبد خرید خالی است.<br /><Link to="/shop?kind=product" className="btn btn-primary mt-3">دیدن محصولات</Link></Empty>
        ) : <Load state={state}>{(data) => <Contents data={data} cart={cart} reload={state.reload} />}</Load>}
      </main>
    </>
  )
}

function Contents({ data, cart, reload }) {
  const navigate = useNavigate()
  const toast = useToast()
  const guest = useGuest()
  const { places, online } = data
  const kept = placeKept()
  const [where, setWhere] = useState(places.some((p) => p.key === kept) ? kept : '')
  const [to, setTo] = useState({ city: '', address: '' })
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(null)
  const chosenPlace = where || places[0]?.key || 'address'
  const items = data.items.filter((i) => cart[i.id])
  const count = (i) => Math.min(cart[i.id], i.stock ?? 999)

  // what is no longer sold leaves the cart, and the buyer is told
  useEffect(() => {
    const gone = Object.keys(cart).filter((id) => !data.items.some((i) => String(i.id) === id && i.stock !== 0))
    // data may still be the answer for the cart as it was a moment ago
    if (gone.length && data.items.length + gone.length >= Object.keys(cart).length) {
      const asked = new Set(data.items.map((i) => String(i.id)))
      const soldOut = gone.filter((id) => asked.has(id))
      if (soldOut.length) { dropItems(soldOut); toast('کالای تمام‌شده از سبد برداشته شد.', 'warning') }
    }
  }, [data]) // eslint-disable-line react-hooks/exhaustive-deps

  const shops = []
  items.forEach((i) => {
    let shop = shops.find((s) => s.id === i.seller.id)
    if (!shop) shops.push(shop = { ...i.seller, items: [] })
    shop.items.push(i)
  })

  const order = async (shop) => {
    setBusy(shop.id)
    try {
      const target = places.find((p) => p.key === chosenPlace)
      if (!target && (to.city.trim().length < 2 || to.address.trim().length < 5)) throw new Error('شهر و نشانی کامل را بنویسید.')
      if (!await guest.signIn()) { setBusy(null); return }
      const lines = shop.items.filter((i) => i.stock !== 0).map((i) => ({ listing_id: i.id, quantity: count(i) }))
      const made = await api('/market/orders/', {
        method: 'POST',
        body: {
          business_id: shop.id, ...(target ? { building_id: target.building_id, unit_id: target.unit_id } : to), note, lines,
          total: shop.items.reduce((sum, i) => sum + i.price * (i.stock === 0 ? 0 : count(i)), 0),
        },
      })
      dropItems(shop.items.map((i) => i.id))
      if (online) {
        try {
          const answer = await api(`/market/orders/${made.id}/pay/`, { method: 'POST' })
          if (answer.url) return window.location.assign(answer.url)
        } catch (e) {
          toast(e.message, true) // the order is kept; it can be paid from its page
        }
      }
      navigate(`/orders/${made.id}`)
    } catch (e) {
      toast(e.message, true)
      if (e.status === 409) reload()
    }
    setBusy(null)
  }

  if (!items.length) return <Empty>کالاهای سبد دیگر فروخته نمی‌شوند.<br /><Link to="/shop" className="btn btn-primary mt-3">رفتن به فروشگاه</Link></Empty>

  return (
    <div className="d-grid gap-3">
      <section className="card p-3">
        <h2 className="h6 fw-bold">کجا بفرستند؟</h2>
        {places.length > 0 && <Field aria-label="محل تحویل" options={[...places.map((p) => [p.key, p.label]), ['address', 'نشانی دیگر']]} value={chosenPlace} onChange={setWhere} />}
        {chosenPlace === 'address' && (
          <>
            <Field label="شهر" maxLength={60} autoComplete="address-level2" value={to.city} onChange={(city) => setTo((t) => ({ ...t, city }))} />
            <Field label="نشانی کامل" textarea maxLength={300} autoComplete="street-address" value={to.address} onChange={(address) => setTo((t) => ({ ...t, address }))} />
          </>
        )}
        <Field label="توضیح برای فروشنده (اختیاری)" textarea maxLength={500} value={note} onChange={setNote} />
        {guest.fields}
        {guest.fields && <p className="small muted mb-0">ثبت سفارش یعنی <Link to="/terms">قوانین استفاده</Link> و <Link to="/privacy">حریم خصوصی</Link> را پذیرفته‌اید.</p>}
      </section>
      {shops.length > 1 && <p className="small muted mb-0">خرید از {fa(shops.length)} فروشگاه است؛ هر فروشگاه جدا پرداخت و ارسال می‌شود.</p>}
      {shops.map((shop) => {
        const total = shop.items.reduce((sum, i) => sum + i.price * (i.stock === 0 ? 0 : count(i)), 0)
        const own = shop.items.some((i) => i.own)
        return (
          <section className="card p-3" key={shop.id}>
            <Link to={`/shop/stores/${shop.id}`} className="fw-bold mb-2"><Store size={18} /> {shop.name}</Link>
            {shop.items.map((i) => (
              <div key={i.id} className="cart-line">
                {i.image ? <img src={i.image} alt="" className="market-thumb" /> : <span className="market-thumb"><Package size={24} /></span>}
                <span className="flex-grow-1">
                  <Link to={`/shop/products/${i.id}`} className="d-block fw-bold">{i.title}</Link>
                  <span className="small muted d-block">{toman(i.price)}{i.unit && ` / ${i.unit}`}</span>
                  <span className="d-block">{toman(i.price * count(i))}</span>
                </span>
                <Quantity value={count(i)} max={Math.min(999, i.stock ?? 999)} name={i.title} onChange={(n) => setQuantity(i.id, n)} />
              </div>
            ))}
            <div className="d-flex justify-content-between fw-bold my-2"><span>جمع</span><span>{toman(total)}</span></div>
            {own ? <p className="alert alert-info mb-0">این کسب‌وکار خودتان است؛ از آن نمی‌شود خرید کرد.</p> : (
              <button type="button" className="btn btn-primary btn-lg w-100" disabled={busy !== null} onClick={() => order(shop)}>
                {busy === shop.id ? 'کمی صبر کنید…' : guest.fields && !guest.waiting ? 'دریافت کد تأیید' : online ? `ثبت و پرداخت ${toman(total)}` : 'ثبت سفارش'}
              </button>
            )}
          </section>
        )
      })}
    </div>
  )
}
