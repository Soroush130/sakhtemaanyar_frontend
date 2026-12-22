const number = new Intl.NumberFormat('fa-IR')
const day = new Intl.DateTimeFormat('fa-IR', { year: 'numeric', month: '2-digit', day: '2-digit' })
const dayTime = new Intl.DateTimeFormat('fa-IR', { dateStyle: 'medium', timeStyle: 'short' })
const parts = new Intl.DateTimeFormat('en-US-u-ca-persian', { year: 'numeric', month: 'numeric', day: 'numeric' })

export const MONTHS = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند']

export const fa = (value) => number.format(value ?? 0)
export const faText = (value) => String(value ?? '').replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d])
export const toman = (value) => `${fa(value)} تومان`
export const date = (iso) => (iso ? day.format(new Date(iso)) : '—')
export const dateTime = (iso) => (iso ? dayTime.format(new Date(iso)) : '—')

/** Persian and Arabic digits to Latin, so people can type with either keyboard. */
export const latin = (value) => String(value ?? '')
  .replace(/[۰-۹]/g, (d) => d.charCodeAt(0) - 1776)
  .replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 1632)

export function jalali(value = new Date()) {
  const found = Object.fromEntries(parts.formatToParts(value).map((p) => [p.type, p.value]))
  return { year: parseInt(found.year, 10), month: Number(found.month), day: Number(found.day) }
}
