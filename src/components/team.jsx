/* Passing the building on to a new manager. */
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../lib/api'
import { faText } from '../lib/format'
import { useApi } from '../lib/hooks'
import { Field, useConfirm, useToast } from './ui'

export default function Team({ buildingId }) {
  const state = useApi(`/buildings/${buildingId}/handover/`)
  const toast = useToast()
  const confirm = useConfirm()
  const navigate = useNavigate()
  const [next, setNext] = useState('')
  const [busy, setBusy] = useState(false)
  const people = state.data?.people
  if (!people?.length) return null

  const options = [['', 'انتخاب کنید'], ...people.map((p) => [p.id, `${p.name} — واحد ${faText(p.unit_number)}`])]
  const handOver = async () => {
    const person = people.find((p) => String(p.id) === next)
    if (!person || !await confirm({ title: `مدیریت به ${person.name} تحویل داده شود؟`, ok: 'بله، تحویل بده', danger: true,
      text: `شماره ${person.phone}. از همین لحظه دیگر مدیر نیستید و فقط خود او می‌تواند مدیریت را برگرداند. حساب هیچ واحدی عوض نمی‌شود.` })) return
    setBusy(true)
    try {
      const result = await api(`/buildings/${buildingId}/handover/`, { method: 'POST', body: { user_id: person.id } })
      toast(result.message)
      navigate('/buildings')
    } catch (e) {
      toast(e.message, true)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="card p-3 mt-4">
      <h2 className="h6 fw-bold">تحویل مدیریت</h2>
      <p className="small muted">وقتی نوبت مدیر بعدی است. همه‌ی سابقه‌ی ساختمان برایش می‌ماند.</p>
      <Field label="مدیر جدید" options={options} value={next} onChange={setNext} />
      <button type="button" className="btn btn-outline-danger" disabled={!next || busy} onClick={handOver}>تحویل مدیریت</button>
    </section>
  )
}
