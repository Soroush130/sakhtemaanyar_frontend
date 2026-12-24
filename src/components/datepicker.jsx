/* Choosing a day of the Persian calendar: one look everywhere a date, or a day of the month, is asked. */
import { useState } from 'react'
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Minus, Plus } from 'lucide-react'
import { fa, faText, jalali, monthDays, MONTHS } from '../lib/format'
import { Modal } from './ui'

const WEEKDAYS = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه']
const DAY = 86400000

/** "1405/10/2" or "1405-10-02" → [1405, 10, 2]; null when there is no date. */
const split = (text) => (text ? text.split(/[/-]/).map(Number) : null)
const order = ([y, m, d]) => y * 10000 + m * 100 + d

/** The real day behind a Persian date: a close guess, then corrected by the browser's own calendar. */
function realDay([year, month, day]) {
  const passed = (month <= 6 ? (month - 1) * 31 : 186 + (month - 7) * 30) + day - 1
  let time = Date.UTC(year + 621, 2, 21, 8, 30) + passed * DAY
  for (let tries = 0; tries < 6; tries += 1) {
    const found = jalali(new Date(time))
    const gap = order([year, month, day]) - order([found.year, found.month, found.day])
    if (!gap) break
    time += Math.sign(gap) * DAY
  }
  return new Date(time)
}

/** 0 for Saturday, the first day of the Iranian week. */
const weekday = (parts) => (realDay(parts).getUTCDay() + 1) % 7

/** The closed box: a lit window with the day in it, the date in words beside it. */
function Trigger({ label, window: inside, line, note, empty, invalid, ...props }) {
  return (
    <button type="button" className={`pick${invalid ? ' is-invalid' : ''}`} aria-label={`${label}: ${line || empty}`} {...props}>
      <span className={`pick-window${line ? ' is-lit' : ''}`} aria-hidden="true">{inside || <CalendarDays size={22} />}</span>
      <span className="pick-text">
        <strong>{line || empty}</strong>
        {note && <small>{note}</small>}
      </span>
      <ChevronDown size={18} className="pick-arrow" aria-hidden="true" />
    </button>
  )
}

/**
 * value: "1405/10/15" or "". min/max: same form. years: [first, last] offered in the year list.
 * onClear: shows "no date" when the field may stay empty.
 */
export function DatePicker({ label, value, onChange, min, max, years, onClear, invalid, disabled, compact }) {
  const [open, setOpen] = useState(false)
  const chosen = split(value)
  return (
    <>
      <Trigger label={label} disabled={disabled} invalid={invalid} onClick={() => setOpen(true)} empty="انتخاب تاریخ"
               window={chosen && faText(chosen[2])}
               line={chosen && `${faText(chosen[2])} ${MONTHS[chosen[1] - 1]} ${faText(chosen[0])}`}
               note={chosen && !compact ? WEEKDAYS[weekday(chosen)] : null} />
      {open && (
        <Modal title={label} className="picker" onClose={() => setOpen(false)}>
          <Calendar chosen={chosen} min={split(min)} max={split(max)} years={years}
                    onPick={(parts) => { onChange(parts.join('/')); setOpen(false) }}
                    onClear={onClear && (() => { onClear(); setOpen(false) })} />
        </Modal>
      )}
    </>
  )
}

function Calendar({ chosen, min, max, years, onPick, onClear }) {
  const now = jalali()
  const today = [now.year, now.month, now.day]
  const allowed = (parts) => (!min || order(parts) >= order(min)) && (!max || order(parts) <= order(max))
  const [[year, month], show] = useState((chosen && allowed(chosen) ? chosen : allowed(today) ? today : min || max).slice(0, 2))
  const [choosing, setChoosing] = useState(false) // the month and year board

  const first = min?.[0] ?? years?.[0] ?? now.year - 5
  const last = max?.[0] ?? years?.[1] ?? now.year + 3
  const inside = (y, m) => (!min || y * 100 + m >= min[0] * 100 + min[1]) && (!max || y * 100 + m <= max[0] * 100 + max[1])
  const step = (by) => {
    const index = year * 12 + month - 1 + by
    return [Math.floor(index / 12), (index % 12) + 1]
  }
  const can = (by) => { const [y, m] = step(by); return y >= first && y <= last && inside(y, m) }
  const list = []
  for (let y = Math.min(first, year); y <= Math.max(last, year); y += 1) list.push(y)

  return (
    <div className="calendar">
      <div className="calendar-head">
        {/* right is "back" in a right-to-left month */}
        <button type="button" className="calendar-step" disabled={!can(-1)} onClick={() => show(step(-1))} aria-label="ماه قبل"><ChevronRight size={22} /></button>
        <button type="button" className="calendar-title" aria-expanded={choosing} onClick={() => setChoosing(!choosing)}>
          {MONTHS[month - 1]} {faText(year)} <ChevronDown size={16} />
        </button>
        <button type="button" className="calendar-step" disabled={!can(1)} onClick={() => show(step(1))} aria-label="ماه بعد"><ChevronLeft size={22} /></button>
      </div>

      {choosing ? (
        <div className="calendar-board">
          <div className="calendar-years" role="group" aria-label="سال">
            {list.map((y) => <button type="button" key={y} aria-pressed={y === year} onClick={() => show([y, inside(y, month) ? month : y === min?.[0] ? min[1] : max?.[1] || month])}>{faText(y)}</button>)}
          </div>
          <div className="calendar-months" role="group" aria-label="ماه">
            {MONTHS.map((name, i) => (
              <button type="button" key={name} aria-pressed={i + 1 === month} disabled={!inside(year, i + 1)}
                      onClick={() => { show([year, i + 1]); setChoosing(false) }}>{name}</button>
            ))}
          </div>
        </div>
      ) : (
        <div className="calendar-grid">
          {WEEKDAYS.map((name) => <span key={name} className="calendar-week" aria-hidden="true">{name[0]}</span>)}
          {Array.from({ length: weekday([year, month, 1]) }, (_, i) => <span key={`gap${i}`} />)}
          {Array.from({ length: monthDays(year, month) }, (_, i) => {
            const parts = [year, month, i + 1]
            const column = (weekday([year, month, 1]) + i) % 7
            const marks = [column === 6 && 'is-friday', order(parts) === order(today) && 'is-today',
              chosen && order(parts) === order(chosen) && 'is-chosen'].filter(Boolean).join(' ')
            return (
              <button type="button" key={i} className={marks} disabled={!allowed(parts)} onClick={() => onPick(parts)}
                      aria-label={`${WEEKDAYS[column]} ${faText(i + 1)} ${MONTHS[month - 1]} ${faText(year)}`}>
                {faText(i + 1)}
              </button>
            )
          })}
        </div>
      )}

      <div className="calendar-foot">
        {allowed(today) && <button type="button" className="btn btn-outline-primary" onClick={() => onPick(today)}>امروز</button>}
        {onClear && <button type="button" className="btn btn-link" onClick={onClear}>بدون تاریخ</button>}
      </div>
    </div>
  )
}

/** A day that repeats every month (1–31). value: "" or "10". */
export function MonthDayPicker({ label, value, onChange, error, hint, clear = 'سررسید ماهانه ندارد' }) {
  const [open, setOpen] = useState(false)
  const day = Number(value) || null
  const pick = (next) => { onChange(next); setOpen(false) }
  return (
    <div className="mb-3">
      <span className="form-label d-block">{label}</span>
      <Trigger label={label} invalid={error} onClick={() => setOpen(true)} empty="تعیین نشده"
               window={day && faText(day)} line={day && `روز ${faText(day)} هر ماه`} note={day ? 'برای تغییر بزنید' : null} />
      {hint && !error && <span className="form-text d-block">{hint}</span>}
      {error && <span className="invalid-feedback d-block">{error}</span>}
      {open && (
        <Modal title={label} className="picker" onClose={() => setOpen(false)}>
          <div className="calendar">
            <div className="calendar-grid">
              {Array.from({ length: 31 }, (_, i) => (
                <button type="button" key={i} className={day === i + 1 ? 'is-chosen' : ''} aria-pressed={day === i + 1}
                        onClick={() => pick(String(i + 1))}>{faText(i + 1)}</button>
              ))}
            </div>
            <p className="small muted mt-2 mb-0">در ماه‌های کوتاه‌تر، آخرین روز ماه حساب می‌شود.</p>
            <div className="calendar-foot"><button type="button" className="btn btn-link" onClick={() => pick('')}>{clear}</button></div>
          </div>
        </Modal>
      )}
    </div>
  )
}

/** A small count of days, changed with two big buttons. */
export function DayStepper({ label, value, onChange, min = 0, max, error, hint }) {
  const count = Number(value) || 0
  return (
    <div className="mb-3">
      <span className="form-label d-block">{label}</span>
      <div className="stepper" role="group" aria-label={label}>
        <button type="button" disabled={count >= max} onClick={() => onChange(String(count + 1))} aria-label="یک روز بیشتر"><Plus size={20} /></button>
        <output aria-live="polite">{count ? `${fa(count)} روز قبل` : 'همان روز'}</output>
        <button type="button" disabled={count <= min} onClick={() => onChange(String(count - 1))} aria-label="یک روز کمتر"><Minus size={20} /></button>
      </div>
      {hint && !error && <span className="form-text d-block">{hint}</span>}
      {error && <span className="invalid-feedback d-block">{error}</span>}
    </div>
  )
}
