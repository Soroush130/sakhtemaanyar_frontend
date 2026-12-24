/* The manager's deputy, and passing the building on to a new manager. */
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../lib/api'
import { faText } from '../lib/format'
import { useApi } from '../lib/hooks'
import { has, PlanNote } from './plan'
import { Field, useConfirm, useToast } from './ui'

export default function Team({ buildingId }) {
  const state = useApi(`/buildings/${buildingId}/deputy/`)
  const toast = useToast()
  const confirm = useConfirm()
  const navigate = useNavigate()
  const [next, setNext] = useState('')
  const [busy, setBusy] = useState(false)
  const data = state.data
  if (!data) return null

  const options = (first) => [['', first], ...data.people.map((p) => [p.id, `${p.name} — واحد ${faText(p.unit_number)}`])]
  const act = async (path, request, done) => {
    setBusy(true)
    try {
      const result = await api(`/buildings/${buildingId}/${path}/`, request)
      done(result)
    } catch (e) {
      toast(e.message, true)
    } finally {
      setBusy(false)
    }
  }
  const setDeputy = (id) => act('deputy', { method: 'PUT', body: { user_id: id } }, () => {
    toast(id ? 'معاون انتخاب شد.' : 'معاون برداشته شد.')
    state.reload()
  })
  const handOver = async () => {
    const person = data.people.find((p) => String(p.id) === next)
    if (!person || !await confirm({ title: `مدیریت به ${person.name} تحویل داده شود؟`, ok: 'بله، تحویل بده', danger: true,
      text: `شماره ${person.phone}. از همین لحظه دیگر مدیر نیستید و فقط خود او می‌تواند مدیریت را برگرداند. حساب هیچ واحدی عوض نمی‌شود.` })) return
    act('handover', { method: 'POST', body: { user_id: person.id } }, (result) => {
      toast(result.message)
      navigate('/buildings')
    })
  }

  return (
    <>
      <section className="card p-3 mt-4">
        <h2 className="h6 fw-bold">معاون ساختمان</h2>
        {!has(data.building, 'deputy') && (
          <PlanNote>{data.deputy ? 'معاون در پلن این ساختمان فعال نیست؛ معاون فعلی فقط می‌تواند ببیند.' : 'انتخاب معاون در پلن این ساختمان فعال نیست.'}</PlanNote>
        )}
        {!has(data.building, 'deputy') && !data.deputy ? null : data.people.length === 0 ? <p className="muted mb-0">بعد از اینکه یکی از ساکنین وارد سامانه شد، می‌توانید او را انتخاب کنید.</p> : (
          <>
            <p className="small muted">معاون هزینه، پرداخت، واحد و تعمیرات را مثل شما ثبت می‌کند؛ ولی کارت واریز، مانده‌ی قبلی، مدیریت و حساب واحد خودش دست شما می‌ماند.</p>
            <Field label="معاون" options={options('ندارد')} value={data.deputy ? String(data.deputy.id) : ''}
                   onChange={(id) => !busy && setDeputy(id)} />
          </>
        )}
      </section>
      {data.people.length > 0 && (
        <section className="card p-3 mt-3">
          <h2 className="h6 fw-bold">تحویل مدیریت</h2>
          <p className="small muted">وقتی نوبت مدیر بعدی است. همه‌ی سابقه‌ی ساختمان برایش می‌ماند.</p>
          <Field label="مدیر جدید" options={options('انتخاب کنید')} value={next} onChange={setNext} />
          <button type="button" className="btn btn-outline-danger" disabled={!next || busy} onClick={handOver}>تحویل مدیریت</button>
        </section>
      )}
    </>
  )
}
