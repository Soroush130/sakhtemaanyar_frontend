/* The inputs of the panel's generic form, one per field type the server describes. */
import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import { api } from '../lib/api'
import { fa, faText, jalali, latin, monthDays, MONTHS } from '../lib/format'

/** Search box that picks one record of a resource. value: its id or null. */
export function Picker({ resource, value, label, onChange, placeholder = 'برای جستجو بنویسید…' }) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState(null)
  const [picked, setPicked] = useState(label || '')

  // a value that arrived from the address bar or the server without its name
  useEffect(() => {
    if (value && !label) {
      api(`/panel/r/${resource}/lookup/?id=${value}`).then((d) => setPicked(d.items[0]?.label || `#${value}`)).catch(() => setPicked(`#${value}`))
    } else {
      setPicked(label || '')
    }
  }, [resource, value, label])

  useEffect(() => {
    if (!open) return undefined
    let alive = true
    const timer = setTimeout(() => {
      api(`/panel/r/${resource}/lookup/?q=${encodeURIComponent(query)}`)
        .then((d) => alive && setItems(d.items))
        .catch(() => alive && setItems([]))
    }, 250)
    return () => { alive = false; clearTimeout(timer) }
  }, [resource, query, open])

  if (value) {
    return (
      <div className="picked">
        <span>{picked || '…'}</span>
        <button type="button" className="btn btn-sm" onClick={() => onChange(null, '')} aria-label="پاک کردن"><X size={16} /></button>
      </div>
    )
  }
  return (
    <div className="picker" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}>
      <input className="form-control" value={query} placeholder={placeholder} aria-label={placeholder}
             onFocus={() => setOpen(true)} onChange={(e) => { setQuery(e.target.value); setOpen(true) }}
             onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()} />
      {open && (
        <ul className="picker-list">
          {items === null && <li className="muted">در حال جستجو…</li>}
          {items?.length === 0 && <li className="muted">چیزی پیدا نشد.</li>}
          {items?.map((i) => (
            <li key={i.id}>
              <button type="button" onClick={() => { setPicked(i.label); setOpen(false); setQuery(''); onChange(i.id, i.label) }}>{i.label}</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** Year, month and day lists of the Persian calendar. value: "1405-10-02" or "". */
function DateInput({ value, onChange, required }) {
  const today = jalali()
  const [parts, setParts] = useState(() => (value ? value.split('-').map(Number) : ['', '', '']))
  const [year, month, day] = parts
  const years = new Set(Array.from({ length: 10 }, (_, i) => today.year + 3 - i))
  if (year) years.add(year)
  const change = (index, text) => {
    const next = [...parts]
    next[index] = text ? Number(text) : ''
    if (next[1] && next[2] > monthDays(next[0] || today.year, next[1])) next[2] = monthDays(next[0] || today.year, next[1])
    setParts(next)
    // a half-chosen date is sent as it is, so the server says it is not valid instead of keeping the old one
    onChange(next.every(Boolean) ? next.map((n) => String(n).padStart(2, '0')).join('-') : next.some(Boolean) ? 'ناقص' : '')
  }
  const select = (index, label, current, options) => (
    <select className="form-select" aria-label={label} value={current} required={required} onChange={(e) => change(index, e.target.value)}>
      <option value="">{label}</option>
      {options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
    </select>
  )
  return (
    <div className="date-row d-flex gap-2">
      {select(2, 'روز', day, Array.from({ length: month ? monthDays(year || today.year, month) : 31 }, (_, i) => [i + 1, faText(i + 1)]))}
      {select(1, 'ماه', month, MONTHS.map((m, i) => [i + 1, m]))}
      {select(0, 'سال', year, [...years].sort().map((y) => [y, faText(y)]))}
    </div>
  )
}

function Checks({ choices, value, onChange }) {
  const [query, setQuery] = useState('')
  const chosen = new Set(value || [])
  const toggle = (id) => onChange(chosen.has(id) ? [...chosen].filter((x) => x !== id) : [...chosen, id])
  if (!choices.length) return <div className="muted small">هنوز موردی تعریف نشده است.</div>
  return (
    <div className="checks">
      {choices.length > 8 && (
        <input className="form-control mb-2" placeholder="جستجو در فهرست" aria-label="جستجو در فهرست" value={query}
               onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()} />
      )}
      <div className="checks-list">
        {choices.filter(([, text]) => text.includes(query)).map(([id, text]) => (
          <label key={id} className="form-check">
            <input type="checkbox" className="form-check-input" checked={chosen.has(id)} onChange={() => toggle(id)} />
            <span className="form-check-label">{text}</span>
          </label>
        ))}
      </div>
      <div className="small muted mt-1">{fa(chosen.size)} مورد انتخاب شده</div>
    </div>
  )
}

/** One field of a record form. */
export function PanelField({ field, value, link, current, onChange, error, disabled }) {
  const { type, label, required, help, name } = field
  const [chosen, setChosen] = useState('')
  const common = { className: `form-control${error ? ' is-invalid' : ''}`, value: value ?? '', disabled, 'aria-label': label }

  let input
  if (type === 'bool') {
    return (
      <div className="mb-3">
        <label className="form-check form-switch">
          <input type="checkbox" role="switch" className="form-check-input" checked={!!value} disabled={disabled}
                 onChange={(e) => onChange(e.target.checked)} />
          <span className="form-check-label">{label}</span>
        </label>
        {help && <span className="form-text d-block">{help}</span>}
        {error && <span className="invalid-feedback d-block">{error}</span>}
      </div>
    )
  }
  if (type === 'textarea') {
    input = <textarea {...common} rows={4} onChange={(e) => onChange(e.target.value)} />
  } else if (type === 'choice') {
    input = (
      <select {...common} className={`form-select${error ? ' is-invalid' : ''}`} onChange={(e) => {
        const found = field.choices.find(([v]) => String(v) === e.target.value)
        onChange(found ? found[0] : '')
      }}>
        {(value === '' || value === undefined || value === null) && <option value="">انتخاب کنید</option>}
        {field.choices.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
      </select>
    )
  } else if (type === 'fk') {
    input = <Picker resource={field.resource} value={value} label={link} onChange={onChange} />
  } else if (type === 'checks') {
    input = <Checks choices={field.choices} value={value} onChange={onChange} />
  } else if (type === 'date') {
    input = <DateInput value={value} onChange={onChange} required={required} />
  } else if (type === 'time') {
    input = <input {...common} type="time" dir="ltr" onChange={(e) => onChange(e.target.value)} />
  } else if (type === 'money') {
    input = (
      <span className="money">
        <input {...common} inputMode="numeric" dir="ltr" value={value === '' || value === undefined || value === null ? '' : fa(Number(value))}
               onChange={(e) => onChange(latin(e.target.value).replace(/\D/g, '').slice(0, 9))} />
        <span>تومان</span>
      </span>
    )
  } else if (type === 'int') {
    input = <input {...common} inputMode="numeric" dir="ltr" onChange={(e) => onChange(latin(e.target.value))} />
  } else if (type === 'file' || type === 'image') {
    input = (
      <div>
        {current && <a className="d-inline-block mb-2" href={current.url} target="_blank" rel="noreferrer">{current.name}</a>}
        {/* the browser's own file button cannot be translated, so it is visually hidden */}
        <label className={`btn btn-outline-primary btn-sm${disabled ? ' disabled' : ''}`}>
          انتخاب فایل
          <input type="file" className="visually-hidden" disabled={disabled} aria-label={label}
                 accept={type === 'image' ? 'image/*' : '.pdf,.jpg,.jpeg,.png'}
                 onChange={(e) => { setChosen(e.target.files[0]?.name || ''); onChange(e.target.files[0] || null) }} />
        </label>
        <span className="small ms-2">{chosen || 'فایلی انتخاب نشده'}</span>
      </div>
    )
  } else {
    input = (
      <input {...common} type={type === 'password' ? 'password' : 'text'} autoComplete={type === 'password' ? 'new-password' : 'off'}
             maxLength={field.max_length || undefined} onChange={(e) => onChange(e.target.value)}
             dir={type === 'password' || ['phone', 'email', 'postal_code', 'domain', 'value', 'phone_number'].includes(name) || name.endsWith('_url') ? 'ltr' : undefined} />
    )
  }

  return (
    <div className="mb-3">
      <span className="form-label d-block">{label}{required && !disabled && <span className="text-danger"> *</span>}</span>
      {disabled && (type === 'fk' || type === 'checks' || type === 'date')
        ? <div className="form-control" aria-disabled="true">{type === 'fk' ? link || '—' : type === 'date' ? faText(value || '—') : field.choices.filter(([id]) => value?.includes(id)).map(([, t]) => t).join('، ') || '—'}</div>
        : input}
      {help && !error && <span className="form-text d-block">{help}</span>}
      {error && <span className="invalid-feedback d-block">{error}</span>}
    </div>
  )
}
