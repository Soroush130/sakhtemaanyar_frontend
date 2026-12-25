/* Putting a product in the cart, and the way to the cart. */
import { Link } from 'react-router-dom'
import { CalendarCheck, Minus, Plus, ShoppingCart, Trash2 } from 'lucide-react'
import { setQuantity, useCart } from '../lib/cart'
import { fa } from '../lib/format'

/** − 2 + in one row; at one, the minus becomes a bin. */
export function Quantity({ value, max = 999, name, keep, onChange }) {
  return (
    <span className="qty" role="group" aria-label={`تعداد ${name}`}>
      <button type="button" aria-label={`بیشتر ${name}`} disabled={value >= max} onClick={() => onChange(value + 1)}><Plus size={18} /></button>
      <output>{fa(value)}</output>
      <button type="button" aria-label={value > 1 || keep ? `کمتر ${name}` : `برداشتن ${name}`} disabled={keep && value <= 1} onClick={() => onChange(value - 1)}>
        {value > 1 || keep ? <Minus size={18} /> : <Trash2 size={16} />}
      </button>
    </span>
  )
}

/** What can be done with one listing: book a service, or put a product in the cart. */
export function Buy({ item, place, block }) {
  const cart = useCart()
  const wide = block ? ' w-100' : ''
  if (item.kind === 'service') {
    return (
      <Link to={`/shop/book/${item.id}${place ? `?for=${place}` : ''}`} className={`btn btn-primary${wide}`}>
        <CalendarCheck size={18} /> رزرو روز
      </Link>
    )
  }
  if (item.stock === 0) return block ? <button type="button" className="btn btn-outline-primary w-100" disabled>ناموجود</button> : null
  const max = Math.min(999, item.stock ?? 999)
  const value = Math.min(cart[item.id] || 0, max)
  if (!value) {
    return (
      <button type="button" className={`btn btn-outline-primary${wide}`} onClick={() => setQuantity(item.id, 1)}>
        <ShoppingCart size={18} /> افزودن به سبد
      </button>
    )
  }
  return <Quantity value={value} max={max} name={item.title} onChange={(n) => setQuantity(item.id, n)} />
}

export function CartIcon() {
  const count = Object.keys(useCart()).length
  return (
    <Link to="/cart" className="topbar-icon" aria-label={`سبد خرید${count ? `، ${fa(count)} کالا` : ''}`} title="سبد خرید">
      <ShoppingCart size={20} />{count > 0 && <span className="badge">{fa(count)}</span>}
    </Link>
  )
}

/** A bar at the bottom while browsing, so the cart is never far. */
export function CartBar() {
  const count = Object.keys(useCart()).length
  if (!count) return null
  return (
    <div className="cart-bar">
      <Link to="/cart" className="btn btn-primary btn-lg w-100"><ShoppingCart size={20} /> دیدن سبد خرید ({fa(count)} کالا)</Link>
    </div>
  )
}
