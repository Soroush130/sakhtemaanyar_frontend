/* One record of any resource: its form, read-only facts, related lists, delete and password. */
import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { api } from '../lib/api'
import { fa } from '../lib/format'
import { useApi, useTitle } from '../lib/hooks'
import { Field, Load, Modal, Submit, useSubmit, useToast } from '../components/ui'
import { Cell, DeleteDialog } from './common'
import { PanelField } from './fields'
import { PageHead } from './head'
import TutorialFiles from './tutorial-files'

export default function RecordPage({ meta }) {
  const { id } = useParams()
  const creating = id === 'new'
  const state = useApi(creating ? `/panel/r/${meta.key}/new/` : `/panel/r/${meta.key}/${id}/`)
  useTitle(meta.title)
  return (
    <div className="record">
      <Load state={state}>
        {/* a fresh form whenever the server's record differs from the one on screen */}
        {(data) => <Record key={JSON.stringify(data)} meta={meta} data={data} creating={creating} reload={state.reload} />}
      </Load>
    </div>
  )
}

function initialValues(meta, data, creating, params) {
  if (!creating) return data.values
  const values = {}
  data.fields.forEach((f) => {
    const preset = params.get(f.name)
    if (f.type === 'fk') values[f.name] = preset ? Number(preset) : null
    else if (f.type === 'checks') values[f.name] = []
    else if (f.type === 'bool') values[f.name] = !!f.default
    else values[f.name] = f.default ?? ''
  })
  return values
}

function Record({ meta, data, creating, reload }) {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const toast = useToast()
  const [start] = useState(() => initialValues(meta, data, creating, params))
  const [values, setValues] = useState(start)
  const [links, setLinks] = useState(data.links || {})
  const [files, setFiles] = useState({})
  const [clear, setClear] = useState({})
  const [deleting, setDeleting] = useState(false)
  const [password, setPassword] = useState(false)
  const editable = creating || data.can_change

  const change = (field) => (value, label) => {
    if (field.type === 'file' || field.type === 'image') {
      setFiles((f) => ({ ...f, [field.name]: value }))
      return
    }
    setValues((v) => ({ ...v, [field.name]: value }))
    if (field.type === 'fk') setLinks((l) => ({ ...l, [field.name]: label }))
  }

  const { submit, busy, errors } = useSubmit(async () => {
    // only what was touched is sent, so nothing else is overwritten
    const changed = {}
    data.fields.forEach(({ name, type }) => {
      if (type === 'file' || type === 'image') {
        if (clear[name]) changed[`${name}-clear`] = true
      } else if (creating ? values[name] !== '' && values[name] !== null : JSON.stringify(values[name]) !== JSON.stringify(start[name])) {
        changed[name] = values[name]
      }
    })
    const uploads = Object.entries(files).filter(([, file]) => file)
    let body = changed
    if (uploads.length) {
      body = new FormData()
      body.append('data', JSON.stringify(changed))
      uploads.forEach(([name, file]) => body.append(name, file))
    }
    const result = await api(creating ? `/panel/r/${meta.key}/` : `/panel/r/${meta.key}/${data.id}/`,
      { method: creating || uploads.length ? 'POST' : 'PATCH', body })
    toast(result.message)
    if (creating) navigate(`/panel/r/${meta.key}/${result.id}`, { replace: true })
    else {
      setFiles({})
      setClear({})
      reload()
    }
  })

  return (
    <div className="d-grid gap-3">
      <PageHead section={meta.section} back={{ to: `/panel/r/${meta.key}`, label: meta.title }}
                title={creating ? `افزودن: ${data.title}` : data.label} />

      {data.fields.length > 0 && (
        <form className="card p-3" onSubmit={submit} noValidate>
          {data.fields.map((field) => (
            <div key={field.name}>
              <PanelField field={field} value={values[field.name]} link={links[field.name]} current={data.files?.[field.name]}
                          onChange={change(field)} error={errors[field.name]} disabled={!editable} />
              {editable && !field.required && data.files?.[field.name] && (
                <label className="form-check mb-3">
                  <input type="checkbox" className="form-check-input" checked={!!clear[field.name]}
                         onChange={(e) => setClear((c) => ({ ...c, [field.name]: e.target.checked }))} />
                  <span className="form-check-label">حذف فایل فعلی</span>
                </label>
              )}
            </div>
          ))}
          {editable && <Submit busy={busy}>ذخیره</Submit>}
        </form>
      )}

      {meta.key === 'tutorial' && (creating
        ? <p className="alert alert-info m-0">بعد از «ذخیره»، همین‌جا فایل‌ها و لینک‌ها را اضافه کنید.</p>
        : <TutorialFiles id={data.id} editable={data.can_change} />)}

      {!creating && data.readonly.length > 0 && (
        <dl className="card p-3 m-0 facts">
          {data.readonly.map((r) => (
            <div key={r.label}><dt>{r.label}</dt><dd><Cell cell={r} /></dd></div>
          ))}
        </dl>
      )}

      {!creating && data.related.length > 0 && (
        <div className="d-flex flex-wrap gap-2">
          {data.related.map((r) => (
            <Link key={r.to} className="btn btn-outline-primary btn-sm" to={`/panel/r/${r.to}`}>{r.label} ({fa(r.count)})</Link>
          ))}
        </div>
      )}

      {!creating && (
        <div className="d-flex flex-wrap gap-2">
          {data.can_set_password && <button type="button" className="btn btn-outline-primary" onClick={() => setPassword(true)}>تغییر رمز عبور</button>}
          {data.can_delete && <button type="button" className="btn btn-outline-danger" onClick={() => setDeleting(true)}>حذف</button>}
        </div>
      )}

      {deleting && <DeleteDialog resource={meta.key} ids={[data.id]} onClose={() => setDeleting(false)} onDone={() => navigate(`/panel/r/${meta.key}`, { replace: true })} />}
      {password && <PasswordDialog id={data.id} onClose={() => setPassword(false)} />}
    </div>
  )
}

function PasswordDialog({ id, onClose }) {
  const toast = useToast()
  const [value, setValue] = useState('')
  const { submit, busy, errors } = useSubmit(async () => {
    const result = await api(`/panel/users/${id}/password/`, { method: 'POST', body: { password: value } })
    toast(result.message)
    onClose()
  })
  return (
    <Modal title="تغییر رمز عبور" onClose={onClose}>
      <form onSubmit={submit}>
        <Field label="رمز عبور جدید" type="password" dir="ltr" autoComplete="new-password" hint="دست‌کم ۱۲ نویسه؛ رمز رایج یا فقط عدد پذیرفته نمی‌شود"
               error={errors.password} value={value} onChange={setValue} autoFocus />
        <Submit busy={busy}>ثبت رمز</Submit>
      </form>
    </Modal>
  )
}
