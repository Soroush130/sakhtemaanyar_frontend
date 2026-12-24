/* What a manager does with apartments: add many at once, invite a resident, seat a newcomer. */
import { useState } from 'react'
import { api } from '../lib/api'
import { faText } from '../lib/format'
import { Field, Modal, Submit, useFields, useSubmit, useToast } from './ui'

/** "Units 1 to 10, two on each floor": typing them one by one would be the reason to give up. */
export function AddUnits({ buildingId, units, onClose, onDone }) {
  const toast = useToast()
  // the building was registered with one unit, the manager's; ask where they really live
  const onlyMine = units.length === 1 && units[0].is_manager
  const [values, bind] = useFields({ first: '1', last: '', per_floor: '2', first_floor: '1', own_number: '' })
  const { submit, busy, errors } = useSubmit(async () => {
    const data = await api(`/buildings/${buildingId}/units/`, { method: 'POST', body: values })
    toast(data.message)
    onDone()
  })
  return (
    <Modal title="افزودن واحدها" onClose={onClose}>
      <form onSubmit={submit}>
        <div className="row g-2">
          <div className="col-6"><Field label="از واحد" numeric required {...bind('first')} error={errors.first} /></div>
          <div className="col-6"><Field label="تا واحد" numeric required placeholder="مثلاً 10" autoFocus {...bind('last')} error={errors.last} /></div>
          <div className="col-6"><Field label="واحد در هر طبقه" numeric required {...bind('per_floor')} error={errors.per_floor} /></div>
          <div className="col-6"><Field label="اولین طبقه" numeric required hint="همکف: 0" {...bind('first_floor')} error={errors.first_floor} /></div>
        </div>
        {onlyMine && <Field label="واحد خود شما کدام است؟ (اختیاری)" numeric {...bind('own_number')} error={errors.own_number} />}
        <p className="small muted">واحدهایی که از قبل هستند تغییری نمی‌کنند. نام و موبایل ساکن را بعداً با «ویرایش» بنویسید.</p>
        <Submit busy={busy} className="btn btn-primary btn-lg w-100">افزودن</Submit>
      </form>
    </Modal>
  )
}

/** A link for a neighbour whose unit is waiting: signing in with the written number is all it takes. */
export function InviteResident({ unit, code, className = 'btn btn-sm btn-outline-primary' }) {
  const toast = useToast()
  const invite = async () => {
    const url = `${window.location.origin}/${unit.phone ? 'login' : `join/${code}`}`
    const text = unit.phone ? `برای دیدن حساب واحد ${faText(unit.number)} با شماره ${unit.phone} وارد ساختمون یار شوید:`
      : `برای عضویت واحد ${faText(unit.number)} در ساختمون یار:`
    try {
      if (navigator.share) return await navigator.share({ title: 'ساختمون یار', text, url })
      await navigator.clipboard.writeText(`${text} ${url}`)
      toast('متن دعوت کپی شد. برای ساکن بفرستید.')
    } catch (e) {
      if (e.name !== 'AbortError') toast(`${text} ${url}`)
    }
    return undefined
  }
  return <button type="button" className={className} onClick={invite}>دعوت</button>
}

/** Accepting a join request: the manager says which empty apartment it is. */
export function SeatModal({ name, freeUnits, onClose, onChoose }) {
  const [unit, setUnit] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (event) => {
    event.preventDefault()
    setBusy(true)
    await onChoose(unit === 'none' ? undefined : Number(unit))
    setBusy(false)
  }
  const options = [['', 'انتخاب کنید'],
    ...freeUnits.map((u) => [u.id, `واحد ${faText(u.number)}${u.name ? ` — ${u.name}` : ''}`]),
    ['none', 'واحدش در فهرست نیست (خودش وارد کند)']]
  return (
    <Modal title={`${name} ساکن کدام واحد است؟`} onClose={onClose}>
      <form onSubmit={submit}>
        <Field label="واحد" options={options} value={unit} onChange={setUnit} />
        <button type="submit" className="btn btn-success btn-lg w-100" disabled={busy || !unit}>تأیید عضویت</button>
      </form>
    </Modal>
  )
}
