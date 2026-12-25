/* The first thing an accepted resident sees: who they are and which unit is theirs. */
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { latin } from '../lib/format'
import { useApi, useTitle } from '../lib/hooks'
import { Field, Load, Submit, useFields, useSubmit, useToast } from '../components/ui'

export default function CompleteMembership() {
  const { requestId } = useParams()
  const state = useApi('/buildings/mine/')
  useTitle('تکمیل اطلاعات')
  return (
    <main className="auth">
      <div className="card">
        <Load state={state}>
          {(data) => {
            const request = data.requests.find((r) => String(r.id) === requestId && r.needs_details)
            return request ? <Details request={request} /> : <Navigate to="/buildings" replace />
          }}
        </Load>
      </div>
    </main>
  )
}

function Details({ request }) {
  const { user, refresh, logout } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const [values, bind] = useFields({ first_name: user.first_name, last_name: user.last_name, unit_floor: '', unit_number: '', postal_code: '' })
  const { submit, busy, errors } = useSubmit(async () => {
    const data = await api(`/memberships/${request.id}/complete/`, {
      method: 'POST',
      body: { ...values, unit_floor: latin(values.unit_floor), unit_number: latin(values.unit_number), postal_code: latin(values.postal_code) },
    })
    toast('خوش آمدید!')
    navigate(`/units/${data.unit_id}`, { replace: true })
    refresh() // the name may have changed
  })
  return (
    <>
      <h1 className="h5 fw-bold text-center">مدیر «{request.building_name}» شما را تأیید کرد</h1>
      <p className="muted text-center small">برای ورود به پنل، اطلاعاتتان را کامل کنید.</p>
      <form onSubmit={submit} noValidate>
        <Field label="نام" autoComplete="given-name" error={errors.first_name} {...bind('first_name')} />
        <Field label="نام خانوادگی" autoComplete="family-name" error={errors.last_name} {...bind('last_name')} />
        <Field label="شماره طبقه" hint="برای همکف عدد 0 را وارد کنید." inputMode="numeric" dir="ltr" error={errors.unit_floor} {...bind('unit_floor')} />
        <Field label="شماره واحد" numeric error={errors.unit_number} {...bind('unit_number')} />
        <Field label="کد پستی واحد (اختیاری)" numeric maxLength={10} error={errors.postal_code} {...bind('postal_code')} />
        <Submit busy={busy}>ثبت و ورود به پنل</Submit>
      </form>
      <button type="button" className="btn btn-link btn-sm w-100 mt-2" onClick={() => logout().then(() => navigate('/login'))}>خروج</button>
    </>
  )
}
