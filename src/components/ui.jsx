import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { Download, X } from 'lucide-react'
import { fa, faText, latin } from '../lib/format'

/* ── Toasts ── */
const ToastContext = createContext(() => {})
export const useToast = () => useContext(ToastContext)

export function ToastProvider({ children }) {
  const [items, setItems] = useState([])
  const show = useCallback((message, bad = false) => {
    const id = Math.random()
    setItems((list) => [...list, { id, message, bad }])
    setTimeout(() => setItems((list) => list.filter((i) => i.id !== id)), 4000)
  }, [])
  return (
    <ToastContext.Provider value={show}>
      {children}
      <div className="toast-stack" role="status">
        {items.map((i) => <div key={i.id} className={`toast-note${i.bad ? ' bad' : ''}`}>{i.message}</div>)}
      </div>
    </ToastContext.Provider>
  )
}

/** Native <dialog>: focus trap and Escape come with the browser. */
export function Modal({ title, onClose, children, className = '' }) {
  const ref = useRef(null)
  useEffect(() => { if (!ref.current.open) ref.current.showModal() }, [])
  // a dialog opened from inside another one must not close its parent
  return (
    <dialog ref={ref} className={`sheet ${className}`} onClose={(e) => e.target === ref.current && onClose()} onClick={(e) => e.target === ref.current && onClose()}>
      <div className="p-4">
        <div className="d-flex justify-content-between align-items-center mb-3">
          <h2 className="h5 fw-bold m-0">{title}</h2>
          <button type="button" className="btn btn-sm" onClick={onClose} aria-label="بستن"><X size={18} /></button>
        </div>
        {children}
      </div>
    </dialog>
  )
}

/** A form that runs an async submit, keeps the button busy and collects server errors. */
export function useSubmit(action) {
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const [errors, setErrors] = useState({})
  const submit = async (event) => {
    event?.preventDefault()
    const form = event?.currentTarget
    setBusy(true)
    setErrors({})
    try {
      await action(form)
    } catch (e) {
      setErrors(e.errors || {})
      toast(e.message, true)
    } finally {
      setBusy(false)
    }
  }
  return { submit, busy, errors }
}

export function Field({ label, error, numeric, textarea, options, onChange, hint, className = 'mb-3', ...props }) {
  const Tag = textarea ? 'textarea' : options ? 'select' : 'input'
  const change = (e) => onChange?.(numeric ? latin(e.target.value) : e.target.value)
  return (
    <label className={`d-block ${className}`}>
      {label && <span className="form-label d-block">{label}</span>}
      <Tag
        className={`${options ? 'form-select' : 'form-control'}${error ? ' is-invalid' : ''}`}
        inputMode={numeric ? 'numeric' : undefined}
        dir={numeric ? 'ltr' : undefined}
        rows={textarea ? 3 : undefined}
        onChange={change}
        {...props}
      >
        {options?.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
      </Tag>
      {hint && !error && <span className="form-text">{hint}</span>}
      {error && <span className="invalid-feedback d-block">{error}</span>}
    </label>
  )
}

/** Amount in toman, grouped while typing so big numbers are easy to check. value: Latin digits. */
export function MoneyField({ label, value, onChange, ...props }) {
  return (
    <label className="d-block mb-3">
      <span className="form-label d-block">{label}</span>
      <span className="money">
        <input className="form-control" inputMode="numeric" dir="ltr" value={value ? fa(Number(value)) : ''}
               onChange={(e) => onChange(latin(e.target.value).replace(/\D/g, '').slice(0, 9))} {...props} />
        <span>تومان</span>
      </span>
    </label>
  )
}

/** A few big buttons instead of a drop-down: every choice is visible and one tap away. */
export function Chips({ label, options, value, onChange }) {
  return (
    <div className="mb-3">
      <span className="form-label d-block">{label}</span>
      <div className="chips" role="group" aria-label={label}>
        {options.map(([key, text]) => (
          <button type="button" key={key} aria-pressed={value === key} onClick={() => onChange(key)}>{text}</button>
        ))}
      </div>
    </div>
  )
}

/** Optional fields stay out of the way until asked for. */
export const More = ({ label, children }) => (
  <details className="more mb-3"><summary>{label}</summary>{children}</details>
)

/** Controlled values for a small form: const [values, bind] = useFields({...}) */
export function useFields(initial) {
  const [values, setValues] = useState(initial)
  const bind = (name) => ({ name, value: values[name], onChange: (v) => setValues((s) => ({ ...s, [name]: v })) })
  return [values, bind, setValues]
}

export function FilePicker({ label, files, onChange }) {
  return (
    <div className="mb-3">
      <span className="form-label d-block">{label}</span>
      {/* The browser's own file button cannot be translated, so it is visually hidden. */}
      <label className="btn btn-outline-primary btn-sm">
        انتخاب فایل
        <input type="file" multiple accept=".pdf,.jpg,.jpeg,.png" className="visually-hidden"
               onChange={(e) => onChange(e.target.files)} />
      </label>
      <span className="small ms-2">
        {files.length > 0 ? Array.from(files, (f) => f.name).join('، ') : 'فایلی انتخاب نشده'}
      </span>
      <span className="form-text d-block">حداکثر ۵ فایل، هر کدام تا ۵ مگابایت (PDF، JPG، PNG)</span>
    </div>
  )
}

export function Attachments({ items }) {
  if (!items?.length) return null
  return (
    <div className="mb-3">
      <div className="muted small mb-1">فایل‌های ضمیمه</div>
      {items.map((a) => <Attachment key={a.id} file={a} />)}
    </div>
  )
}

/** A picture of the file made by the server (PDF too, so every phone shows it), and the file itself. */
function Attachment({ file }) {
  const [state, setState] = useState('loading')
  const [big, setBig] = useState(false)
  return (
    <figure className="attachment">
      {state === 'failed' ? <p className="muted small text-center p-3 mb-0">پیش‌نمایش این فایل ساخته نشد؛ آن را دانلود کنید.</p> : (
        <>
          {state === 'loading' && <p className="muted small text-center p-3 mb-0">در حال آماده کردن پیش‌نمایش…</p>}
          <div className="attachment-view">
            <button type="button" className={big ? 'big' : ''} onClick={() => setBig(!big)} aria-label={big ? 'کوچک کردن' : 'بزرگ کردن'}>
              <img src={`${file.url}preview/`} alt={`پیش‌نمایش ${file.name}`} onLoad={() => setState('ready')} onError={() => setState('failed')} />
            </button>
          </div>
        </>
      )}
      <figcaption>
        <span className="attachment-name">
          <bdi>{file.name}</bdi>
          {state === 'ready' && <small className="muted d-block">برای بزرگ‌نمایی بزنید{/\.pdf$/i.test(file.name) && ' (تا ۵ صفحه)'}</small>}
        </span>
        <a className="btn btn-sm btn-primary" href={`${file.url}?download=1`} download={file.name}><Download size={16} /> دانلود</a>
      </figcaption>
    </figure>
  )
}

export function Submit({ busy, children, className = 'btn btn-primary w-100', ...props }) {
  return <button type="submit" className={className} disabled={busy} {...props}>{busy ? 'کمی صبر کنید…' : children}</button>
}

/** Loading and error states of useApi. */
export function Load({ state, children }) {
  if (state.error) {
    return (
      <div className="alert alert-danger m-3" role="alert">
        {state.error.message}{' '}
        <button type="button" className="btn btn-sm btn-outline-danger" onClick={state.reload}>تلاش دوباره</button>
      </div>
    )
  }
  if (!state.data) return <div className="text-center muted py-5">در حال بارگذاری…</div>
  return children(state.data)
}

export const Empty = ({ children }) => <div className="card p-4 text-center muted">{children}</div>

const COLORS = {
  approved: 'success', completed: 'success', pending: 'warning', in_progress: 'progress', rejected: 'danger',
  urgent: 'danger', high: 'warning', medium: 'secondary', low: 'secondary',
}
export const Badge = ({ code, children }) => (
  <span className={`badge text-bg-${COLORS[code] || 'secondary'}`}>{children}</span>
)

export function Pager({ page, pages, onPage }) {
  if (!pages || pages < 2) return null
  return (
    <nav className="d-flex justify-content-center align-items-center gap-3 mt-3">
      <button type="button" className="btn btn-sm btn-outline-primary" disabled={page <= 1} onClick={() => onPage(page - 1)}>قبلی</button>
      <span className="small muted">{faText(page)} از {faText(pages)}</span>
      <button type="button" className="btn btn-sm btn-outline-primary" disabled={page >= pages} onClick={() => onPage(page + 1)}>بعدی</button>
    </nav>
  )
}
