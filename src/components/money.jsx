/* Pieces shared by the screens about money: Jalali dates, deadlines, copying and refusing a payment. */
import { useState } from 'react'
import { Copy } from 'lucide-react'
import { faText, jalali, MONTHS, monthDays } from '../lib/format'
import { Chips, Field, Modal, Submit, useSubmit, useToast } from './ui'

const asText = ({ year, month, day }) => `${year}/${month}/${day}`
export const daysFromNow = (count) => asText(jalali(new Date(Date.now() + count * 86400000)))

/** Day, month and year lists. value: "1405/10/15". */
export function JalaliField({ label, value, onChange, years }) {
  const [year, month, day] = value.split('/').map(Number)
  const now = jalali().year
  const list = [...new Set([year, ...(years || [now, now + 1])])].sort()
  const set = (y, m, d) => onChange(`${y}/${m}/${Math.min(d, monthDays(y, m))}`)
  return (
    <div className="mb-3">
      <span className="form-label d-block">{label}</span>
      <div className="row g-2 date-row">
        <div className="col-3"><Field aria-label={`روز ${label}`} className="" value={day} onChange={(v) => set(year, month, Number(v))}
          options={Array.from({ length: monthDays(year, month) }, (_, i) => [i + 1, faText(i + 1)])} /></div>
        <div className="col-5"><Field aria-label={`ماه ${label}`} className="" value={month} onChange={(v) => set(year, Number(v), day)}
          options={MONTHS.map((m, i) => [i + 1, m])} /></div>
        <div className="col-4"><Field aria-label={`سال ${label}`} className="" value={year} onChange={(v) => set(Number(v), month, day)}
          options={list.map((y) => [y, faText(y)])} /></div>
      </div>
    </div>
  )
}

const DEADLINES = [['', 'ندارد'], ['7', 'یک هفته'], ['14', 'دو هفته'], ['30', 'یک ماه'], ['date', 'تاریخ دلخواه']]

/** When a cost has to be paid. value: "" or "1405/10/15". */
export function DeadlineField({ value, onChange, error, current }) {
  const [choice, setChoice] = useState(current ? 'date' : '')
  const pick = (next) => {
    setChoice(next)
    onChange(next === '' ? '' : next === 'date' ? value || daysFromNow(7) : daysFromNow(Number(next)))
  }
  return (
    <>
      <Chips label="مهلت پرداخت" options={DEADLINES} value={choice} onChange={pick} />
      {choice === 'date' && value && <JalaliField label="تا چه روزی؟" value={value} onChange={onChange} />}
      {value && <p className="small muted">به ساکنین پیامک و اعلان می‌رود و قبل و بعد از مهلت یادآوری می‌شود.</p>}
      {error && <p className="text-danger small">{error}</p>}
    </>
  )
}

export function useCopy() {
  const toast = useToast()
  return async (text, done = 'کپی شد.') => {
    try {
      await navigator.clipboard.writeText(text)
      toast(done)
    } catch {
      toast(`کپی نشد. دستی وارد کنید: ${text}`, true)
    }
  }
}

export const groupCard = (number) => number.replace(/(.{4})(?=.)/g, '$1 ')

/** A card or sheba number with its one-tap copy button. */
export function CopyRow({ label, shown, text }) {
  const copy = useCopy()
  return (
    <div className="copy-row">
      <div className="text-break">
        <span className="small muted d-block">{label}</span>
        <bdi dir="ltr" className="copy-value">{shown}</bdi>
      </div>
      <button type="button" className="btn btn-outline-primary text-nowrap" aria-label={`کپی ${label}`} onClick={() => copy(text)}><Copy size={18} /> کپی</button>
    </div>
  )
}

const REASONS = ['رسید خوانا نیست', 'مبلغ درست نیست', 'پولی واریز نشده'].map((r) => [r, r])

/** Refusing a payment always says why, so the resident can put it right. */
export function RejectModal({ onSend, onClose }) {
  const [reason, setReason] = useState('')
  const { submit, busy, errors } = useSubmit(async () => {
    if (reason.trim().length < 3) throw new Error('بنویسید چرا رد می‌کنید.')
    await onSend(reason.trim())
  })
  return (
    <Modal title="چرا رد می‌کنید؟" onClose={onClose}>
      <form onSubmit={submit}>
        <Chips label="دلیل‌های آماده" options={REASONS} value={reason} onChange={setReason} />
        <Field label="دلیل (به ساکن گفته می‌شود)" textarea maxLength={300} value={reason} onChange={setReason} error={errors.reason} />
        <Submit busy={busy} className="btn btn-danger w-100">رد پرداخت و خبر به ساکن</Submit>
      </form>
    </Modal>
  )
}
