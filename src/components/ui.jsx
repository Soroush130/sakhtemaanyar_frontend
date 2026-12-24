import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { CircleAlert, CircleCheck, CircleHelp, Download, Info, TriangleAlert, X } from 'lucide-react'
import { fa, faText, latin } from '../lib/format'
import { PlanNote } from './plan'

/* ── Messages: toasts and "are you sure?" ── */
const ToastContext = createContext(() => {})
export const useToast = () => useContext(ToastContext)
const ConfirmContext = createContext(() => Promise.resolve(false))
/** const confirm = useConfirm(); if (await confirm({ title, text, ok, danger })) ... */
export const useConfirm = () => useContext(ConfirmContext)
// an open dialog covers the rest of the page, so messages are drawn inside the topmost one
const HostContext = createContext(() => () => {})

const KINDS = {
  success: { title: 'انجام شد', Icon: CircleCheck, seconds: 4 },
  error: { title: 'انجام نشد', Icon: CircleAlert, seconds: 7 },
  warning: { title: 'توجه', Icon: TriangleAlert, seconds: 7 },
  info: { title: 'پیام', Icon: Info, seconds: 6 },
}

export function ToastProvider({ children }) {
  const [items, setItems] = useState([])
  const [hosts, setHosts] = useState([])
  const [question, setQuestion] = useState(null)

  /** type: 'success' (default), 'error' (or true), 'warning' or 'info'. */
  const show = useCallback((message, type) => {
    const kind = type === true ? 'error' : KINDS[type] ? type : 'success'
    // the same message again replaces the old one instead of piling up
    setItems((list) => [...list.filter((i) => i.message !== message), { id: Math.random(), message, kind }].slice(-3))
  }, [])
  const dismiss = useCallback((id) => setItems((list) => list.filter((i) => i.id !== id)), [])
  const register = useCallback((element) => {
    setHosts((list) => [...list, element])
    return () => setHosts((list) => list.filter((x) => x !== element))
  }, [])
  const ask = useCallback((options) => new Promise((resolve) => setQuestion({ ...options, resolve })), [])
  const answer = (yes) => {
    question?.resolve(yes)
    setQuestion(null)
  }

  return (
    <ToastContext.Provider value={show}>
      <ConfirmContext.Provider value={ask}>
        <HostContext.Provider value={register}>
          {children}
          {question && <Question {...question} onAnswer={answer} />}
          {createPortal(
            <div className="toast-stack" aria-live="polite">
              {items.map((i) => <Toast key={i.id} {...i} onDone={dismiss} />)}
            </div>,
            hosts.at(-1) || document.body,
          )}
        </HostContext.Provider>
      </ConfirmContext.Provider>
    </ToastContext.Provider>
  )
}

/** One message. It leaves by itself; touching or pointing at it keeps it. */
function Toast({ id, message, kind, onDone }) {
  const { title, Icon, seconds } = KINDS[kind]
  const [held, setHeld] = useState(false)
  const left = useRef(seconds * 1000)
  useEffect(() => {
    if (held) return undefined
    const started = Date.now()
    const timer = setTimeout(() => onDone(id), left.current)
    return () => { clearTimeout(timer); left.current -= Date.now() - started }
  }, [held, id, onDone])
  return (
    <div className={`toast-note ${kind}${held ? ' held' : ''}`} role={kind === 'error' ? 'alert' : 'status'}
         onPointerEnter={() => setHeld(true)} onPointerLeave={() => setHeld(false)}>
      <span className="toast-icon"><Icon size={22} /></span>
      <div className="toast-body"><strong>{title}</strong><span>{message}</span></div>
      <button type="button" onClick={() => onDone(id)} aria-label="بستن پیام"><X size={16} /></button>
      <i style={{ animationDuration: `${seconds}s` }} />
    </div>
  )
}

function Question({ title, text, ok = 'بله', cancel = 'انصراف', danger, onAnswer }) {
  const Icon = danger ? TriangleAlert : CircleHelp
  return (
    <Modal title="" label={title} className="confirm" onClose={() => onAnswer(false)}>
      <div className="text-center">
        <span className={`confirm-icon${danger ? ' danger' : ''}`}><Icon size={30} /></span>
        <h2 className="h5 fw-bold">{title}</h2>
        {text && <p className="muted">{text}</p>}
      </div>
      <div className="actions mt-3">
        <button type="button" className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`} onClick={() => onAnswer(true)}>{ok}</button>
        <button type="button" className="btn btn-outline-primary" onClick={() => onAnswer(false)} autoFocus>{cancel}</button>
      </div>
    </Modal>
  )
}

/** Native <dialog>: focus trap and Escape come with the browser. */
export function Modal({ title, label, onClose, children, className = '' }) {
  const ref = useRef(null)
  const host = useContext(HostContext)
  useEffect(() => {
    if (!ref.current.open) ref.current.showModal()
    return host(ref.current)
  }, [host])
  // a dialog opened from inside another one must not close its parent
  return (
    <dialog ref={ref} className={`sheet ${className}`} aria-label={label || title} onClose={(e) => e.target === ref.current && onClose()} onClick={(e) => e.target === ref.current && onClose()}>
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
               onChange={(e) => onChange(latin(e.target.value).replace(/\D/g, '').slice(0, 11))} {...props} />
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
export const More = ({ label, open, children }) => (
  <details className="more mb-3" open={open}><summary>{label}</summary>{children}</details>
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
  if (state.error?.status === 402) return <PlanNote className="m-3">{state.error.message}</PlanNote>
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
