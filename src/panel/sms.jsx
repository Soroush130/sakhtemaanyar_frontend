/* Login codes and SMS: today's numbers, limits, waiting codes and a test message. */
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api'
import { dateTime, fa, faText, latin } from '../lib/format'
import { useApi, useTitle } from '../lib/hooks'
import { Chips, Field, Load, Submit, useSubmit, useToast } from '../components/ui'

const wait = (seconds) => {
  if (!seconds) return '—'
  if (seconds < 60) return `${fa(seconds)} ثانیه`
  if (seconds < 3600) return `${fa(Math.ceil(seconds / 60))} دقیقه`
  return `${fa(Math.ceil(seconds / 3600))} ساعت`
}

function Limits({ items }) {
  return (
    <table className="table stack">
      <thead><tr><th>محدودیت</th><th>مصرف</th><th>تا صفر شدن</th></tr></thead>
      <tbody>
        {items.map((l) => (
          <tr key={l.name}>
            <td data-label="محدودیت">{l.name}</td>
            <td data-label="مصرف" className={l.count >= l.max ? 'text-danger fw-bold' : ''}>{fa(l.count)} از {fa(l.max)}</td>
            <td data-label="تا صفر شدن">{wait(l.resets_in)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export default function SmsPage() {
  const state = useApi('/panel/sms/')
  const credit = useApi('/panel/sms/credit/')
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  useTitle('پیامک و کد ورود')

  const act = async (path, method, question) => {
    if (question && !window.confirm(question)) return
    setBusy(true)
    try {
      const result = await api(path, { method, body: method === 'POST' ? {} : undefined })
      toast(result.message)
      state.reload()
    } catch (e) {
      toast(e.message, true)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <div className="d-flex justify-content-between align-items-center gap-2 mb-3">
        <h1 className="h5 fw-bold m-0">پیامک و کد ورود</h1>
        <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => { state.reload(); credit.reload() }}>تازه‌سازی</button>
      </div>
      <Load state={state}>
        {(data) => (
          <div className="d-grid gap-3">
            {!data.configured && (
              <div className="alert alert-warning mb-0">
                {data.dev_mode ? 'حالت آزمایشی: پیامکی فرستاده نمی‌شود و کد روی صفحه ورود نشان داده می‌شود.'
                  : 'کلید یا شناسه قالب sms.ir تنظیم نشده است؛ هیچ‌کس نمی‌تواند وارد شود.'}
              </div>
            )}
            <div className="stats">
              <div className="card p-3"><span className="muted small">اعتبار پنل پیامک</span><b>{credit.data?.credit == null ? 'نامشخص' : fa(credit.data.credit)}</b></div>
              <div className="card p-3"><span className="muted small">فرستاده‌شده امروز</span><b>{fa(data.today.sent)}</b></div>
              <div className="card p-3"><span className="muted small">ناموفق امروز</span><b>{fa(data.today.failed)}</b></div>
              <div className="card p-3"><span className="muted small">کد درست وارد شد</span><b>{fa(data.today.used)}</b></div>
            </div>
            <div className="d-flex flex-wrap gap-2">
              <Link className="btn btn-outline-primary btn-sm" to="/panel/r/smslog">گزارش پیامک‌ها</Link>
              <Link className="btn btn-outline-primary btn-sm" to="/panel/r/smsblock">شماره‌ها و IPهای مسدود ({fa(data.blocked)})</Link>
            </div>

            <section className="card p-3">
              <h2 className="h6 fw-bold">سقف کل سایت</h2>
              <Limits items={data.limits} />
              <div className="d-flex flex-wrap gap-2 mt-2">
                <button type="button" className="btn btn-sm btn-outline-danger" disabled={busy}
                        onClick={() => act('/panel/sms/reset-all/', 'POST', 'شمارنده همه محدودیت‌ها (سایت، شماره‌ها و IPها) صفر شود؟')}>
                  صفر کردن همه محدودیت‌ها
                </button>
              </div>
            </section>

            <Lookup />

            <section className="card p-3">
              <h2 className="h6 fw-bold">کدهای منتظر ورود</h2>
              <p className="small muted">خود کد ذخیره نمی‌شود و هیچ‌کس، حتی مدیر، نمی‌تواند آن را ببیند. می‌توانید آن را باطل کنید.</p>
              {data.codes.length === 0 ? <p className="muted mb-0">کدی منتظر نیست.</p> : (
                <table className="table stack">
                  <thead><tr><th>موبایل</th><th>اعتبار تا</th><th>تلاش اشتباه</th><th /></tr></thead>
                  <tbody>
                    {data.codes.map((c) => (
                      <tr key={c.id}>
                        <td data-label="موبایل"><bdi>{c.phone}</bdi></td>
                        <td data-label="اعتبار تا">{dateTime(c.expires)}</td>
                        <td data-label="تلاش اشتباه">{fa(c.attempts)} از {fa(c.max_attempts)}</td>
                        <td><button type="button" className="btn btn-sm btn-outline-danger" disabled={busy} onClick={() => act(`/panel/sms/codes/${c.id}/`, 'DELETE')}>باطل کردن</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>

            <TestMessage onSent={() => { state.reload(); credit.reload() }} />
          </div>
        )}
      </Load>
    </>
  )
}

/** Where one phone number or address stands, with the buttons that help or stop it. */
function Lookup() {
  const toast = useToast()
  const [kind, setKind] = useState('phone')
  const [value, setValue] = useState('')
  const [found, setFound] = useState(null)
  const query = (item) => `/panel/sms/limits/?${new URLSearchParams(item)}`
  const show = useSubmit(async () => setFound(await api(query({ kind, value: latin(value).trim() }))))
  const clear = useSubmit(async () => {
    const result = await api('/panel/sms/limits/', { method: 'POST', body: { kind: found.kind, value: found.value } })
    toast(result.message)
    setFound(await api(query({ kind: found.kind, value: found.value })))
  })
  const block = useSubmit(async () => {
    await api('/panel/r/smsblock/', { method: 'POST', body: { kind: found.kind, value: found.value } })
    toast('مسدود شد.')
    setFound({ ...found, blocked: true })
  })
  return (
    <section className="card p-3">
      <h2 className="h6 fw-bold">وضعیت یک شماره یا IP</h2>
      <form onSubmit={show.submit}>
        <Chips label="نوع" options={[['phone', 'شماره موبایل'], ['ip', 'IP']]} value={kind} onChange={(k) => { setKind(k); setFound(null) }} />
        <Field aria-label="مقدار" dir="ltr" placeholder={kind === 'phone' ? '09123456789' : '1.2.3.4'} value={value} onChange={(v) => { setValue(v); setFound(null) }} />
        <Submit busy={show.busy} className="btn btn-outline-primary">نمایش</Submit>
      </form>
      {found && (
        <div className="mt-3">
          <p className="mb-2"><bdi>{faText(found.value)}</bdi>{found.blocked && <span className="badge text-bg-danger ms-2">مسدود است</span>}</p>
          <Limits items={found.limits} />
          <div className="d-flex flex-wrap gap-2 mt-2">
            <button type="button" className="btn btn-sm btn-outline-primary" disabled={clear.busy} onClick={clear.submit}>صفر کردن محدودیت</button>
            {!found.blocked && <button type="button" className="btn btn-sm btn-outline-danger" disabled={block.busy} onClick={block.submit}>مسدود کردن</button>}
          </div>
        </div>
      )}
    </section>
  )
}

function TestMessage({ onSent }) {
  const toast = useToast()
  const [phone, setPhone] = useState('')
  const { submit, busy } = useSubmit(async () => {
    const result = await api('/panel/sms/test/', { method: 'POST', body: { phone: latin(phone) } })
    toast(result.message)
    onSent()
  })
  return (
    <section className="card p-3">
      <h2 className="h6 fw-bold">پیامک آزمایشی</h2>
      <p className="small muted">کد ۱۲۳۴۵ با قالب ورود فرستاده می‌شود و از اعتبار پنل کم می‌کند.</p>
      <form onSubmit={submit}>
        <Field aria-label="شماره موبایل" dir="ltr" inputMode="numeric" placeholder="09123456789" value={phone} onChange={setPhone} />
        <Submit busy={busy} className="btn btn-outline-primary">ارسال</Submit>
      </form>
    </section>
  )
}
