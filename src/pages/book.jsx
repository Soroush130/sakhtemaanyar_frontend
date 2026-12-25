/* Booking a service: the day, the place and what needs doing. Nothing is paid until the company accepts. */
import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { api } from '../lib/api'
import { fa, faText, noon, toman } from '../lib/format'
import { useApi, useTitle } from '../lib/hooks'
import { Quantity } from '../components/cart'
import { useGuest } from '../components/checkout'
import { Empty, Field, Load, Submit, useSubmit, useToast } from '../components/ui'
import { priceText } from './market'
import { ShopBar } from './shop'

const part = (options) => new Intl.DateTimeFormat('fa-IR', { calendar: 'persian', timeZone: 'Asia/Tehran', ...options })
const WEEKDAY = part({ weekday: 'long' })
const DAY = part({ day: 'numeric' })
const MONTH = part({ month: 'long' })
export const dayName = (iso) => (iso ? part({ weekday: 'long', day: 'numeric', month: 'long' }).format(noon(iso)) : '')

export default function Book() {
  const { listingId } = useParams()
  const state = useApi(`/shop/products/${listingId}/`)
  const days = useApi(`/shop/products/${listingId}/days/`)
  const business = state.data?.seller.id
  const places = useApi(business ? `/market/sellers/${business}/` : '/shop/cart/?ids=')
  useTitle('رزرو خدمت')
  return (
    <>
      <ShopBar title="رزرو خدمت" />
      <main className="page page-narrow">
        <Load state={state.error ? state : days.error ? days : places.error ? places : { ...state, data: state.data && days.data && places.data }}>
          {() => <Form data={state.data} days={days.data.days} places={places.data.places || []} reload={days.reload} />}
        </Load>
      </main>
    </>
  )
}

function Form({ data, days, places, reload }) {
  const { product: item, seller, own } = data
  const navigate = useNavigate()
  const toast = useToast()
  const guest = useGuest()
  const [params] = useSearchParams()
  const asked = params.get('for')
  const [day, setDay] = useState('')
  const [all, setAll] = useState(false)
  const [quantity, setQuantity] = useState(1)
  const [where, setWhere] = useState(places.some((p) => p.key === asked) ? asked : '')
  const [to, setTo] = useState({ city: '', address: '' })
  const [note, setNote] = useState('')
  const chosenPlace = where || places[0]?.key || 'address'
  const total = item.price === null ? null : item.price * quantity

  const { submit, busy } = useSubmit(async () => {
    if (!day) throw new Error('روز را انتخاب کنید.')
    const target = places.find((p) => p.key === chosenPlace)
    if (!target && (to.city.trim().length < 2 || to.address.trim().length < 5)) throw new Error('شهر و نشانی کامل را بنویسید.')
    if (!await guest.signIn()) return
    try {
      const order = await api('/market/orders/', {
        method: 'POST',
        body: {
          business_id: seller.id, ...(target ? { building_id: target.building_id, unit_id: target.unit_id } : to), note,
          date: day, total, lines: [{ listing_id: item.id, quantity }],
        },
      })
      toast('درخواست فرستاده شد. بعد از تأیید شرکت خبرتان می‌کنیم.')
      navigate(`/orders/${order.id}`)
    } catch (e) {
      if (e.status === 409) { setDay(''); reload() }
      throw e
    }
  })

  if (own) return <p className="alert alert-info">این خدمت کسب‌وکار خودتان است. روزهای قابل رزرو را از <Link to="/business?view=calendar">تقویم</Link> تنظیم کنید.</p>

  return (
    <form onSubmit={submit} className="d-grid gap-3">
      <section className="card p-3">
        <Link to={`/shop/products/${item.id}`} className="fw-bold">{item.title}</Link>
        <span className="small muted">{seller.name} · {seller.city}</span>
        <span className="fw-bold mt-1">{priceText(item)}</span>
        <ol className="how small muted mb-0 mt-2">
          <li>روز را انتخاب و درخواست را ثبت می‌کنید؛ پولی نمی‌دهید.</li>
          <li>شرکت تأیید می‌کند و پیش‌پرداخت را اعلام می‌کند.</li>
          <li>بعد از انجام کار، باقی‌مانده را می‌پردازید.</li>
        </ol>
      </section>

      <section className="card p-3">
        <h2 className="h6 fw-bold">۱. کدام روز؟</h2>
        {days.length === 0 && <Empty>این شرکت فعلاً روز خالی ندارد. با {faText(seller.phone)} تماس بگیرید.</Empty>}
        <div className="days" role="group" aria-label="روز رزرو">
          {(all ? days : days.slice(0, 12)).map((d) => (
            <button type="button" key={d} aria-pressed={day === d} aria-label={dayName(d)} onClick={() => setDay(d)}>
              <small>{WEEKDAY.format(noon(d))}</small>
              <strong>{DAY.format(noon(d))}</strong>
              <small>{MONTH.format(noon(d))}</small>
            </button>
          ))}
        </div>
        {!all && days.length > 12 && <button type="button" className="btn btn-link" onClick={() => setAll(true)}>روزهای دورتر ({fa(days.length - 12)} روز دیگر)</button>}
      </section>

      <section className="card p-3">
        <h2 className="h6 fw-bold">۲. کجا و چه کاری؟</h2>
        {places.length > 0 && <Field label="محل" options={[...places.map((p) => [p.key, p.label]), ['address', 'نشانی دیگر']]} value={chosenPlace} onChange={setWhere} />}
        {chosenPlace === 'address' && (
          <>
            <Field label="شهر" maxLength={60} required value={to.city} onChange={(city) => setTo((t) => ({ ...t, city }))} />
            <Field label="نشانی کامل" textarea maxLength={300} required value={to.address} onChange={(address) => setTo((t) => ({ ...t, address }))} />
          </>
        )}
        {/* «هر بار» is one visit: there is nothing to count */}
        {item.unit && item.unit !== 'هر بار' && item.price !== null && (
          <div className="d-flex align-items-center justify-content-between mb-3">
            <span>تعداد ({item.unit})</span>
            <Quantity keep value={quantity} name={item.unit} onChange={setQuantity} />
          </div>
        )}
        <Field label="توضیح کار (ساعت دلخواه، متراژ و…)" textarea maxLength={500} required={item.price === null} value={note} onChange={setNote} />
        {guest.fields}
      </section>

      <section className="card p-3">
        {day && <p className="mb-2">روز انتخابی: <strong>{dayName(day)}</strong></p>}
        <p className="h5 fw-bold text-center">{total === null ? 'قیمت را شرکت اعلام می‌کند' : `مبلغ کل: ${toman(total)}`}</p>
        <Submit busy={busy} disabled={busy || days.length === 0} className="btn btn-primary btn-lg w-100">{guest.fields && !guest.waiting ? 'دریافت کد تأیید' : 'ثبت درخواست'}</Submit>
        {guest.fields && <p className="text-center small muted mt-2 mb-0">ثبت درخواست یعنی <Link to="/terms">قوانین استفاده</Link> و <Link to="/privacy">حریم خصوصی</Link> را پذیرفته‌اید.</p>}
      </section>
    </form>
  )
}
