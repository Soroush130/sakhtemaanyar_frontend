/* Ordering without having signed up: name, mobile and address, then the code from the SMS. */
import { useState } from 'react'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { fa, faText, latin } from '../lib/format'
import { Field } from './ui'

/** Signs the buyer in by their mobile number (making the account if it is new), then calls then(). */
export function useGuest() {
  const { user, refresh } = useAuth()
  const [values, setValues] = useState({ first_name: '', last_name: '', phone: '', code: '' })
  const [sent, setSent] = useState(null)
  const set = (name) => (v) => setValues((s) => ({ ...s, [name]: v }))

  /** true when signed in; false when a code was just sent and must be typed first. */
  const signIn = async () => {
    if (user) return true
    if (values.first_name.trim().length < 2 || values.last_name.trim().length < 2) throw new Error('نام و نام خانوادگی را بنویسید.')
    if (!sent) {
      setSent(await api('/auth/otp/send/', { method: 'POST', body: { phone: values.phone } }))
      return false
    }
    const code = latin(values.code).replace(/\D/g, '')
    if (code.length !== sent.length) throw new Error('کد پیامک‌شده را کامل وارد کنید.')
    const data = await api('/auth/otp/verify/', { method: 'POST', body: { phone: sent.phone, code } })
    if (data.status === 'need_name') {
      await api('/auth/otp/complete/', { method: 'POST', body: { first_name: values.first_name, last_name: values.last_name } })
    }
    await refresh() // signing in gives a new CSRF token
    return true
  }

  const fields = user ? null : (
    <>
      <div className="d-flex gap-2">
        <Field className="mb-3 flex-fill" label="نام" autoComplete="given-name" required value={values.first_name} onChange={set('first_name')} />
        <Field className="mb-3 flex-fill" label="نام خانوادگی" autoComplete="family-name" required value={values.last_name} onChange={set('last_name')} />
      </div>
      {sent ? (
        <>
          <Field label={`کد ${fa(sent.length)} رقمی پیامک‌شده به ${faText(sent.phone)}`} numeric autoFocus autoComplete="one-time-code" className="mb-1 code-input" value={values.code} onChange={set('code')} />
          {sent.dev_code && <p className="small muted text-center">حالت توسعه، کد: <b dir="ltr">{sent.dev_code}</b></p>}
          <button type="button" className="btn btn-link btn-sm p-0 mb-3" onClick={() => { setSent(null); set('code')('') }}>تغییر شماره یا ارسال دوباره</button>
        </>
      ) : <Field label="شماره موبایل" numeric placeholder="09123456789" maxLength={13} autoComplete="tel" required value={values.phone} onChange={set('phone')} />}
    </>
  )
  return { signIn, fields, waiting: Boolean(sent) && !user }
}
