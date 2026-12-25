/* The shopping cart. It lives in this browser; prices and stock are always asked from the server. */
import { useSyncExternalStore } from 'react'

const KEY = 'sy-cart'
const listeners = new Set()
let cached = null

function read() {
  if (cached) return cached
  try {
    const found = JSON.parse(localStorage.getItem(KEY) || '{}')
    cached = Object.fromEntries(Object.entries(found).filter(([id, n]) => /^\d+$/.test(id) && n > 0))
  } catch {
    cached = {}
  }
  return cached
}

function write(next) {
  cached = next
  try { localStorage.setItem(KEY, JSON.stringify(next)) } catch { /* private mode: the cart lasts this visit */ }
  listeners.forEach((tell) => tell())
}

export function setQuantity(id, quantity) {
  const next = { ...read() }
  if (quantity > 0) next[id] = Math.min(999, quantity)
  else delete next[id]
  write(next)
}

export function dropItems(ids) {
  const next = { ...read() }
  ids.forEach((id) => delete next[id])
  write(next)
}

window.addEventListener('storage', (e) => { if (e.key === KEY) { cached = null; listeners.forEach((tell) => tell()) } })

const subscribe = (tell) => { listeners.add(tell); return () => listeners.delete(tell) }

/** {listing id: quantity} */
export const useCart = () => useSyncExternalStore(subscribe, read)

/** The next person on a shared device starts with an empty cart. */
export function clearCart() {
  write({})
  try { sessionStorage.removeItem('sy-cart-for') } catch { /* private mode */ }
}

/** Where the buyer came from (building-3, unit-7), offered first at checkout. */
export const placeKept = () => sessionStorage.getItem('sy-cart-for')
export const keepPlace = (key) => { if (key) sessionStorage.setItem('sy-cart-for', key) }
