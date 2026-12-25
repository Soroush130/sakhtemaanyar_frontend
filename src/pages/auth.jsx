import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { fa, faText, latin } from '../lib/format'
import { useTitle } from '../lib/hooks'
import { Field, Submit, useFields, useSubmit, useToast } from '../components/ui'

function Screen({ title, subtitle, children }) {
  useTitle(title)
  return (
    <main className="auth">
      <div className="card">
        <Link to="/" className="d-block mx-auto mb-3"><img src="/brand/logo.svg" alt="ساختمون یار" width="130" /></Link>
        <h1 className="h4 fw-bold text-center">{title}</h1>
        {subtitle && <p className="muted text-center">{subtitle}</p>}
        {children}
      </div>
    </main>
  )
}

/** Like useSubmit, for a check started by typing: one request at a time, with the typed value. */
function useCheck(action) {
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const running = useRef(false)
  const run = async (value) => {
    if (running.current) return
    running.current = true
    setBusy(true)
    try {
      await action(value)
    } catch (e) {
      toast(e.message, true)
    }
    running.current = false
    setBusy(false)
  }
  return { run, busy }
}

const CODE_KEPT = 'sy-code-sent'
const CODE_LASTS = 3 * 60 * 1000 // as long as the server takes the code

function keepCode(sent) {
  try {
    if (sent) sessionStorage.setItem(CODE_KEPT, JSON.stringify({ phone: sent.phone, length: sent.length, at: Date.now() }))
    else sessionStorage.removeItem(CODE_KEPT)
  } catch { /* private mode: a reload starts over */ }
}

function keptCode() {
  try {
    const found = JSON.parse(sessionStorage.getItem(CODE_KEPT) || 'null')
    return found && Date.now() - found.at < CODE_LASTS ? found : null
  } catch {
    return null
  }
}

/** One way in for everybody: mobile number, then the code from the SMS. A new number also gives a name. */
export function Login() {
  const { user, refresh } = useAuth()
  const location = useLocation()
  // a phone that reloads the page while its owner reads the SMS must come back to the code, not the start
  const [kept] = useState(keptCode)
  const [step, setStep] = useState(kept ? 'code' : 'phone')
  const [sent, setSent] = useState(kept) // { phone, length, dev_code }
  const [left, setLeft] = useState(0)
  const [values, bind, setValues] = useFields({ phone: '', code: '', first_name: '', last_name: '' })

  useEffect(() => {
    if (left <= 0) return undefined
    const timer = setTimeout(() => setLeft(left - 1), 1000)
    return () => clearTimeout(timer)
  }, [left])

  const sendCode = async () => {
    const data = await api('/auth/otp/send/', { method: 'POST', body: { phone: values.phone || sent?.phone } })
    keepCode(data)
    setSent(data)
    setLeft(data.resend_in)
    setValues((v) => ({ ...v, code: '' }))
    setStep('code')
  }
  const resend = useSubmit(sendCode)

  const check = useCheck(async (code) => {
    const data = await api('/auth/otp/verify/', { method: 'POST', body: { phone: sent.phone, code } })
    keepCode(null)
    if (data.status === 'need_name') return setStep('name')
    return refresh() // signing in gives a new CSRF token
  })

  const main = useSubmit(async () => {
    if (step === 'phone') return sendCode()
    await api('/auth/otp/complete/', { method: 'POST', body: { first_name: values.first_name, last_name: values.last_name } })
    return refresh()
  })

  // No button to hunt for: the code is checked as soon as the last digit is typed (or pasted).
  const typeCode = (text) => {
    const code = latin(text).replace(/\D/g, '').slice(0, sent.length)
    setValues((v) => ({ ...v, code }))
    if (code.length === sent.length) check.run(code)
  }

  if (user) return <Navigate to={location.state?.from || '/buildings'} replace />

  if (step === 'code') {
    return (
      <Screen title="کد پیامک‌شده" subtitle={`کد ${fa(sent.length)} رقمی را که به ${faText(sent.phone)} فرستادیم وارد کنید`}>
        <form onSubmit={(e) => { e.preventDefault(); check.run(values.code) }} noValidate>
          <Field label="کد ورود" numeric autoComplete="one-time-code" autoFocus className="mb-3 code-input"
                 value={values.code} onChange={typeCode} />
          {sent.dev_code && <p className="small muted text-center">حالت توسعه، کد: <b dir="ltr">{sent.dev_code}</b></p>}
          <Submit busy={check.busy}>ورود</Submit>
        </form>
        <div className="d-flex justify-content-between small mt-3">
          <button type="button" className="btn btn-link btn-sm p-0" onClick={() => { keepCode(null); setStep('phone') }}>تغییر شماره</button>
          {left > 0
            ? <span className="muted">ارسال دوباره تا {fa(left)} ثانیه</span>
            : <button type="button" className="btn btn-link btn-sm p-0" disabled={resend.busy} onClick={resend.submit}>ارسال دوباره کد</button>}
        </div>
      </Screen>
    )
  }

  if (step === 'name') {
    return (
      <Screen title="خوش آمدید" subtitle="فقط یک بار: نام خود را بنویسید">
        <form onSubmit={main.submit} noValidate>
          <Field label="نام" autoComplete="given-name" autoFocus {...bind('first_name')} error={main.errors.first_name} />
          <Field label="نام خانوادگی" autoComplete="family-name" {...bind('last_name')} error={main.errors.last_name} />
          <Submit busy={main.busy}>شروع</Submit>
        </form>
        <p className="text-center small mt-3 mb-0">
          <button type="button" className="btn btn-link btn-sm p-0" onClick={() => setStep('phone')}>بازگشت</button>
        </p>
      </Screen>
    )
  }

  return (
    <Screen title={location.state?.from?.startsWith('/business') ? 'ورود به پنل کسب‌وکار' : 'ورود یا ثبت‌نام'}
            subtitle="شماره موبایل خود را وارد کنید؛ یک کد برایتان پیامک می‌شود">
      <form onSubmit={main.submit} noValidate>
        <Field label="شماره موبایل" numeric placeholder="09123456789" maxLength={13} autoComplete="tel" autoFocus {...bind('phone')} />
        <Submit busy={main.busy}>دریافت کد</Submit>
      </form>
      <p className="text-center small muted mt-3 mb-0">
        ورود یعنی <Link to="/terms">قوانین استفاده</Link> و <Link to="/privacy">حریم خصوصی</Link> را پذیرفته‌اید.
      </p>
    </Screen>
  )
}
