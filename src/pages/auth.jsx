import { useEffect, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { faText } from '../lib/format'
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

const phoneProps = { label: 'شماره تلفن', numeric: true, placeholder: '09123456789', maxLength: 11, autoComplete: 'tel', required: true }

export function Login() {
  const { user, setUser } = useAuth()
  const location = useLocation()
  const [values, bind] = useFields({ phone: '', password: '' })
  const [remember, setRemember] = useState(false)
  const { submit, busy, errors } = useSubmit(async () => {
    const data = await api('/auth/login/', { method: 'POST', body: { ...values, remember } })
    setUser(data.user)
  })
  if (user) return <Navigate to={location.state?.from || '/buildings'} replace />

  return (
    <Screen title="خوش برگشتید" subtitle="برای ادامه وارد حساب خود شوید">
      <form onSubmit={submit} noValidate>
        <Field {...phoneProps} {...bind('phone')} error={errors.phone} />
        <Field label="رمز عبور" type="password" autoComplete="current-password" {...bind('password')} error={errors.password} />
        <div className="d-flex justify-content-between small mb-3">
          <label className="form-check">
            <input type="checkbox" className="form-check-input" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
            <span className="form-check-label">مرا به خاطر بسپار</span>
          </label>
          <Link to="/forgot-password">فراموشی رمز عبور؟</Link>
        </div>
        <Submit busy={busy}>ورود به حساب</Submit>
      </form>
      <p className="text-center small mt-3 mb-0">حساب کاربری ندارید؟ <Link to="/register">ثبت‌نام کنید</Link></p>
    </Screen>
  )
}

export function Register() {
  const navigate = useNavigate()
  const toast = useToast()
  const [values, bind] = useFields({ phone: '', first_name: '', last_name: '', password: '', confirm_password: '' })
  const { submit, busy, errors } = useSubmit(async () => {
    const data = await api('/auth/register/', { method: 'POST', body: values })
    toast(data.message)
    navigate('/login')
  })
  return (
    <Screen title="ایجاد حساب کاربری" subtitle="اطلاعات خود را وارد کنید">
      <form onSubmit={submit} noValidate>
        <Field {...phoneProps} {...bind('phone')} error={errors.phone} />
        <div className="row g-2">
          <div className="col"><Field label="نام" autoComplete="given-name" {...bind('first_name')} error={errors.first_name} /></div>
          <div className="col"><Field label="نام خانوادگی" autoComplete="family-name" {...bind('last_name')} error={errors.last_name} /></div>
        </div>
        <Field label="رمز عبور" type="password" hint="حداقل ۸ کاراکتر" autoComplete="new-password" {...bind('password')} error={errors.password} />
        <Field label="تکرار رمز عبور" type="password" autoComplete="new-password" {...bind('confirm_password')} error={errors.confirm_password} />
        <Submit busy={busy}>ثبت‌نام</Submit>
      </form>
      <p className="text-center small mt-3 mb-0">قبلاً حساب دارید؟ <Link to="/login">وارد شوید</Link></p>
    </Screen>
  )
}

const TITLES = { 1: 'شماره تلفن خود را وارد کنید', 2: 'کد ۶ رقمی پیامک‌شده را وارد کنید', 3: 'رمز عبور جدید را بسازید' }

export function ForgotPassword() {
  const navigate = useNavigate()
  const toast = useToast()
  const [step, setStep] = useState(1)
  const [left, setLeft] = useState(0)
  const [values, bind] = useFields({ phone: '', code: '', password: '', confirm_password: '' })

  useEffect(() => {
    if (left <= 0) return undefined
    const timer = setTimeout(() => setLeft(left - 1), 1000)
    return () => clearTimeout(timer)
  }, [left])

  const sendCode = async () => {
    const data = await api('/auth/password/send-code/', { method: 'POST', body: { phone: values.phone } })
    toast(data.message)
    setLeft(120)
    setStep(2)
  }
  const resend = useSubmit(sendCode)
  const { submit, busy, errors } = useSubmit(async () => {
    if (step === 1) return sendCode()
    if (step === 2) {
      await api('/auth/password/verify-code/', { method: 'POST', body: { code: values.code } })
      return setStep(3)
    }
    const data = await api('/auth/password/reset/', { method: 'POST', body: values })
    toast(data.message)
    return navigate('/login')
  })

  return (
    <Screen title="فراموشی رمز عبور" subtitle={TITLES[step]}>
      <form onSubmit={submit} noValidate>
        {step === 1 && <Field {...phoneProps} {...bind('phone')} error={errors.phone} />}
        {step === 2 && (
          <>
            <Field label="کد تأیید" numeric maxLength={6} autoComplete="one-time-code" {...bind('code')} />
            <div className="d-flex justify-content-between small mb-3">
              <span className="muted">
                {left > 0 ? `اعتبار کد: ${faText(Math.floor(left / 60))}:${faText(String(left % 60).padStart(2, '0'))}` : 'اعتبار کد تمام شد'}
              </span>
              <button type="button" className="btn btn-link btn-sm p-0" disabled={left > 0 || resend.busy} onClick={resend.submit}>ارسال مجدد</button>
            </div>
          </>
        )}
        {step === 3 && (
          <>
            <Field label="رمز عبور جدید" type="password" hint="حداقل ۸ کاراکتر" autoComplete="new-password" {...bind('password')} error={errors.password} />
            <Field label="تکرار رمز عبور" type="password" autoComplete="new-password" {...bind('confirm_password')} error={errors.confirm_password} />
          </>
        )}
        <Submit busy={busy}>{['ارسال کد تأیید', 'تأیید کد', 'تغییر رمز عبور'][step - 1]}</Submit>
      </form>
      <p className="text-center small mt-3 mb-0"><Link to="/login">بازگشت به ورود</Link></p>
    </Screen>
  )
}
