const number = new Intl.NumberFormat('fa-IR')
// Always the Persian calendar and Iran's clock, whatever the device is set to.
const zone = { calendar: 'persian', timeZone: 'Asia/Tehran' }
const day = new Intl.DateTimeFormat('fa-IR', { ...zone, year: 'numeric', month: 'long', day: 'numeric' })
const dayTime = new Intl.DateTimeFormat('fa-IR', { ...zone, year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })
const parts = new Intl.DateTimeFormat('en-US', { ...zone, year: 'numeric', month: 'numeric', day: 'numeric' })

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

/** A date without a time (YYYY-MM-DD), read as noon in Iran so it never slips to the next or previous day. */
export const noon = (day) => new Date(`${day}T12:00:00+03:30`)

/** Days in a Persian month; Esfand has 30 only in leap years. */
export const monthDays = (year, month) => (month <= 6 ? 31 : month <= 11 || [1, 5, 9, 13, 17, 22, 26, 30].includes(year % 33) ? 30 : 29)

export function jalali(value = new Date()) {
  const found = Object.fromEntries(parts.formatToParts(value).map((p) => [p.type, p.value]))
  return { year: parseInt(found.year, 10), month: Number(found.month), day: Number(found.day) }
}
