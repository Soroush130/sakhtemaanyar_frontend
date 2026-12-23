/* Login codes and SMS: today's numbers, limits, waiting codes and a test message. */
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api'
import { dateTime, fa, faText, latin } from '../lib/format'
import { useApi, useTitle } from '../lib/hooks'
import { Chips, Field, Load, Submit, useConfirm, useSubmit, useToast } from '../components/ui'
import { PageHead, SMS_SECTION } from './head'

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
  const confirm = useConfirm()
  const [busy, setBusy] = useState(false)
  useTitle('پیامک و کد ورود')

  const act = async (path, method, question) => {
    if (question && !await confirm({ title: question, ok: 'بله، انجام بده', danger: true })) return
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
      <PageHead section={SMS_SECTION} title="وضعیت و تنظیم پیامک">
        <button type="button" className="btn btn-outline-primary" onClick={() => { state.reload(); credit.reload() }}>تازه‌سازی</button>
      </PageHead>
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

            <Templates onChanged={() => { state.reload(); credit.reload() }} />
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

/** Every message the site can send: its sms.ir template code, its switch and a test. */
function Templates({ onChanged }) {
  const state = useApi('/panel/sms/templates/')
  return (
    <section>
      <h2 className="h6 fw-bold">قالب‌های پیامک</h2>
      <Load state={state}>
        {(data) => (
          <div className="d-grid gap-3">
            {!data.has_api_key && <div className="alert alert-warning mb-0">کلید API پیامک (SMSIR_API_KEY) روی سرور وارد نشده است.</div>}
            {data.templates.map((t) => (
              <Template key={`${t.key}-${t.template_id}-${t.enabled}`} template={t} onChanged={() => { state.reload(); onChanged() }} />
            ))}
          </div>
        )}
      </Load>
    </section>
  )
}

function Template({ template, onChanged }) {
  const toast = useToast()
  const [templateId, setTemplateId] = useState(template.template_id)
  const [enabled, setEnabled] = useState(template.enabled)
  const [phone, setPhone] = useState('')
  const confirm = useConfirm()
  const save = useSubmit(async () => {
    if (template.key === 'login_code' && !enabled && template.enabled
        && !await confirm({ title: 'کد ورود خاموش شود؟', text: 'با خاموش کردن آن، هیچ کاربری نمی‌تواند وارد سایت شود.', ok: 'بله، خاموش کن', danger: true })) return
    const result = await api(`/panel/sms/templates/${template.key}/`, { method: 'POST', body: { template_id: latin(templateId), enabled } })
    toast(result.message)
    onChanged()
  })
  const test = useSubmit(async () => {
    const result = await api('/panel/sms/test/', { method: 'POST', body: { phone: latin(phone), key: template.key } })
    toast(result.message)
    onChanged()
  })
  const copy = () => navigator.clipboard.writeText(template.text).then(() => toast('متن قالب کپی شد.'), () => toast('کپی نشد.', true))
  const [state, color] = !template.enabled ? ['خاموش', 'text-bg-secondary']
    : template.ready ? ['آماده ارسال', 'text-bg-success'] : ['کد یا کلید وارد نشده', 'text-bg-warning']

  return (
    <div className="card p-3">
      <div className="d-flex justify-content-between align-items-start gap-2">
        <h3 className="h6 fw-bold mb-1">{template.title}</h3><span className={`badge ${color}`}>{state}</span>
      </div>
      <p className="small muted">{template.when}</p>
      <form onSubmit={save.submit}>
        <Field label="کد (شناسه) قالب در sms.ir" dir="ltr" inputMode="numeric" value={templateId} onChange={setTemplateId}
               error={save.errors.template_id} hint={template.from_env ? `فعلاً از تنظیمات سرور خوانده می‌شود: ${template.from_env}` : undefined} />
        <label className="form-check form-switch mb-2">
          <input type="checkbox" role="switch" className="form-check-input" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
          <span className="form-check-label">ارسال این پیامک روشن باشد</span>
        </label>
        <p className="small muted">{template.off}</p>
        <Submit busy={save.busy} className="btn btn-primary">ذخیره</Submit>
      </form>
      <details className="more mt-2">
        <summary>متن قالب برای ساختن در sms.ir</summary>
        <pre className="template-text" dir="rtl">{template.text}</pre>
        <ul className="small">{template.variables.map(([name, meaning]) => <li key={name}><bdi dir="ltr">#{name}#</bdi> : {meaning}</li>)}</ul>
        <button type="button" className="btn btn-sm btn-outline-primary" onClick={copy}>کپی متن</button>
      </details>
      <details className="more">
        <summary>ارسال آزمایشی</summary>
        <p className="small muted">با کد ذخیره‌شده فرستاده می‌شود و از اعتبار پنل کم می‌کند.</p>
        <form className="d-flex gap-2" onSubmit={test.submit}>
          <input className="form-control" dir="ltr" inputMode="numeric" placeholder="09123456789" aria-label="شماره موبایل" value={phone} onChange={(e) => setPhone(e.target.value)} />
          <Submit busy={test.busy} className="btn btn-outline-primary">ارسال</Submit>
        </form>
      </details>
    </div>
  )
}
