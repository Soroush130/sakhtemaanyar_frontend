import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { date, faText, latin } from '../lib/format'
import { useApi, useTitle } from '../lib/hooks'
import { TopBar } from '../components/layout'
import { Badge, Field, Load, Modal, Submit, useFields, useSubmit, useToast } from '../components/ui'
import { homeOf } from './account'

export default function SelectBuilding() {
  useTitle('انتخاب ساختمان')
  const { user } = useAuth()
  const state = useApi('/buildings/mine/')
  const { buildingId: invited } = useParams()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const [modal, setModal] = useState(null)
  const [invite, setInvite] = useState(null)
  const done = () => { setModal(null); setInvite(null); if (invited) navigate('/buildings?all=1'); else state.reload() }

  useEffect(() => {
    if (invited) api(`/buildings/${invited}/card/`).then(setInvite).catch(() => {})
  }, [invited])

  // Most people have one home: go straight to it.
  const only = state.data?.buildings.length === 1 && state.data.buildings[0]
  if (only && !invited && !params.has('all')) return <Navigate to={homeOf(only)} replace />
  const member = invite && state.data?.buildings.find((b) => b.id === invite.id)
  if (member) return <Navigate to={homeOf(member)} replace />

  return (
    <>
      <TopBar title="انتخاب ساختمان" subtitle={`سلام ${user.full_name}`} />
      <main className="page page-narrow">
        <Load state={state}>
          {(data) => (
            <>
              {data.buildings.length === 0 && (
                <div className="card p-4 text-center mb-3">
                  <h2 className="h5 fw-bold">هنوز عضو هیچ ساختمانی نیستید</h2>
                  <p className="muted mb-0">به ساختمان خود درخواست عضویت بدهید، یا اگر مدیر هستید ساختمانتان را ثبت کنید.</p>
                </div>
              )}
              <div className="row g-3 mb-3">
                {data.buildings.map((b) => (
                  <div className="col-sm-6" key={b.id}>
                    <Link to={homeOf(b)} className="card p-3 h-100 text-decoration-none">
                      <div className="d-flex justify-content-between">
                        <h2 className="h5 fw-bold mb-1">{b.name}</h2>
                        <span className="badge text-bg-secondary align-self-start">{b.role === 'manager' ? 'مدیر' : 'ساکن'}</span>
                      </div>
                      <span className="muted small">{b.city} · {faText(b.units_count)} واحد</span>
                    </Link>
                  </div>
                ))}
              </div>
              <div className="d-flex flex-wrap gap-2 mb-4">
                <button type="button" className="btn btn-primary" onClick={() => setModal('join')}>درخواست عضویت</button>
                <button type="button" className="btn btn-outline-primary" onClick={() => setModal('create')}>ثبت ساختمان جدید (مدیریت)</button>
              </div>
              {data.requests.length > 0 && (
                <div className="card p-3">
                  <h2 className="h6 fw-bold">درخواست‌های عضویت شما</h2>
                  {data.requests.map((r) => (
                    <div key={r.id} className="border-top py-2">
                      <div className="d-flex justify-content-between"><strong>{r.building_name}</strong><Badge code={r.status}>{r.status_label}</Badge></div>
                      <div className="small muted">واحد {faText(r.unit_number)}، طبقه {faText(r.unit_floor)}، {date(r.created_at)}</div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </Load>
      </main>
      {modal === 'join' && <JoinModal onClose={() => setModal(null)} onDone={done} />}
      {invite && state.data && <JoinModal building={invite} onClose={() => { setInvite(null); navigate('/buildings?all=1') }} onDone={done} />}
      {modal === 'create' && <CreateModal onClose={() => setModal(null)} />}
    </>
  )
}

function JoinModal({ building, onClose, onDone }) {
  const toast = useToast()
  const [values, bind] = useFields({ query: '', unit_number: '', unit_floor: '', message: '' })
  const [results, setResults] = useState([])
  const [chosen, setChosen] = useState(building || null)

  useEffect(() => {
    const query = latin(values.query.trim())
    if (query.length < 2) { setResults([]); return undefined }
    const timer = setTimeout(() => {
      api(`/buildings/search/?q=${encodeURIComponent(query)}`).then((d) => setResults(d.buildings)).catch(() => {})
    }, 400)
    return () => clearTimeout(timer)
  }, [values.query])

  const { submit, busy } = useSubmit(async () => {
    if (!chosen) throw new Error('ابتدا ساختمان را از نتایج انتخاب کنید.')
    const data = await api('/memberships/', { method: 'POST', body: { ...values, building_id: chosen.id } })
    toast(data.message)
    onDone()
  })

  return (
    <Modal title={building ? `عضویت در ${building.name}` : 'درخواست عضویت در ساختمان'} onClose={onClose}>
      <form onSubmit={submit}>
        {!building && <Field label="جستجوی ساختمان (شهر یا کد پستی)" {...bind('query')} />}
        <div className="list-group mb-3">
          {results.map((b) => (
            <button type="button" key={b.id} className={`list-group-item list-group-item-action${chosen?.id === b.id ? ' fw-bold' : ''}`}
                    onClick={() => setChosen(b)}>{b.name} — {b.city}</button>
          ))}
        </div>
        {chosen && !building && <p className="small">ساختمان انتخاب‌شده: <strong>{chosen.name}</strong></p>}
        <div className="row g-2">
          <div className="col"><Field label="شماره واحد شما" numeric required {...bind('unit_number')} /></div>
          <div className="col"><Field label="طبقه" numeric {...bind('unit_floor')} /></div>
        </div>
        <Submit busy={busy} className="btn btn-primary btn-lg w-100">ارسال برای مدیر</Submit>
      </form>
    </Modal>
  )
}

function CreateModal({ onClose }) {
  const toast = useToast()
  const navigate = useNavigate()
  const [values, bind] = useFields({ name: '', city: '', address: '', postal_code: '' })
  const { submit, busy } = useSubmit(async () => {
    const data = await api('/buildings/', { method: 'POST', body: values })
    toast('ساختمان ثبت شد. حالا همسایه‌ها را دعوت کنید.')
    navigate(`/buildings/${data.building_id}/manage`)
  })
  return (
    <Modal title="ثبت ساختمان جدید" onClose={onClose}>
      <form onSubmit={submit}>
        <Field label="نام ساختمان" required {...bind('name')} />
        <Field label="شهر" required {...bind('city')} />
        <Field label="کد پستی" numeric maxLength={10} required {...bind('postal_code')} />
        <Field label="آدرس (اختیاری)" textarea {...bind('address')} />
        <Submit busy={busy}>ثبت ساختمان</Submit>
      </form>
    </Modal>
  )
}
