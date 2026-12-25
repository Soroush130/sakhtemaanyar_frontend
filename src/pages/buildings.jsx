import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { date, faText, latin } from '../lib/format'
import { useApi, useTitle } from '../lib/hooks'
import { TopBar } from '../components/layout'
import { Badge, Field, Load, Modal, Submit, useFields, useSubmit, useToast } from '../components/ui'
import { homeOf, roleOf } from './account'

export default function SelectBuilding() {
  useTitle('انتخاب ساختمان')
  const { user } = useAuth()
  const state = useApi('/buildings/mine/')
  const news = useApi('/notifications/unread-count/')
  const { code: invited } = useParams()
  const [params] = useSearchParams()
  const toast = useToast()
  const navigate = useNavigate()
  const [modal, setModal] = useState(null)
  const [invite, setInvite] = useState(null)
  const done = () => { setModal(null); setInvite(null); if (invited) navigate('/buildings?all=1'); else state.reload() }

  useEffect(() => {
    if (!invited) return
    api(`/buildings/code/${encodeURIComponent(invited)}/`).then((b) => setInvite({ ...b, code: invited }))
      .catch((e) => toast(e.status === 404 ? 'این لینک دعوت درست نیست. کد ساختمان را از مدیر بگیرید.' : e.message, true))
  }, [invited, toast])

  // Accepted somewhere but the unit is not told yet: that comes before anything else.
  const unfinished = state.data?.requests.find((r) => r.needs_details)
  if (unfinished) return <Navigate to={`/complete/${unfinished.id}`} replace />

  // Most people have one home: go straight to it.
  const only = state.data?.buildings.length === 1 && state.data.buildings[0]
  if (only && !invited && !params.has('all')) return <Navigate to={homeOf(only)} replace />
  // a seller who belongs to no building has one place to go
  if (news.data?.shop && state.data?.buildings.length === 0 && state.data.requests.length === 0 && !invited && !params.has('all')) return <Navigate to="/business" replace />
  const member = invite && state.data?.buildings.find((b) => b.id === invite.id)
  if (member) return <Navigate to={homeOf(member)} replace />

  return (
    <>
      <TopBar title="انتخاب ساختمان" subtitle={`سلام ${user.full_name}`} shopButton narrow />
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
                  <div className="col-sm-6" key={`${b.role}-${b.unit_id || b.id}`}>
                    <Link to={homeOf(b)} className="card p-3 h-100 text-decoration-none">
                      <div className="d-flex justify-content-between">
                        <h2 className="h5 fw-bold mb-1">{b.name}</h2>
                        <span className="badge text-bg-secondary align-self-start">{roleOf(b)}</span>
                      </div>
                      <span className="muted small">{b.city} · {faText(b.units_count)} واحد</span>
                      {b.locked && <span className="small fw-bold d-block">نیازمند خرید پلن</span>}
                    </Link>
                  </div>
                ))}
              </div>
              <div className="d-flex flex-wrap gap-2 mb-4">
                <button type="button" className="btn btn-primary" onClick={() => setModal('join')}>درخواست عضویت</button>
                <button type="button" className="btn btn-outline-primary" onClick={() => setModal('create')}>ثبت ساختمان جدید (مدیریت)</button>
              </div>
              <p className="small text-center">
                <Link to="/shop" className="d-block mb-2">خرید از فروشگاه و خدمات</Link>
                {!news.data?.shop && <>فروشگاه لوازم ساختمانی یا شرکت خدماتی دارید؟ <Link to="/business" className="fw-bold">کسب‌وکارتان را رایگان ثبت کنید</Link></>}
              </p>
              {data.requests.length > 0 && (
                <div className="card p-3">
                  <div className="d-flex justify-content-between align-items-center gap-2">
                    <h2 className="h6 fw-bold">درخواست‌های عضویت شما</h2>
                    {data.requests.some((r) => r.status === 'pending') && (
                      <button type="button" className="btn btn-sm btn-outline-primary mb-2" onClick={state.reload}>بررسی دوباره</button>
                    )}
                  </div>
                  {data.requests.map((r) => (
                    <div key={r.id} className="border-top py-2">
                      <div className="d-flex justify-content-between"><strong>{r.building_name}</strong><Badge code={r.status}>{r.status_label}</Badge></div>
                      <div className="small muted">
                        {r.unit_number !== null && `واحد ${faText(r.unit_number)}، طبقه ${faText(r.unit_floor)}، `}{date(r.created_at)}
                      </div>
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

/** Joining takes one thing: the code the manager handed out. */
function JoinModal({ building, onClose, onDone }) {
  const toast = useToast()
  const [code, setCode] = useState('')
  const [found, setFound] = useState(building || null)
  const [problem, setProblem] = useState('')
  const typed = building ? building.code : latin(code).replace(/[\s-]/g, '').toUpperCase()

  useEffect(() => {
    if (building) return undefined
    setFound(null)
    setProblem('')
    if (typed.length < 6) return undefined
    let alive = true
    api(`/buildings/code/${encodeURIComponent(typed)}/`)
      .then((b) => alive && setFound(b))
      .catch((e) => alive && setProblem(e.status === 404 ? 'ساختمانی با این کد پیدا نشد.' : e.message))
    return () => { alive = false }
  }, [typed, building])

  const { submit, busy } = useSubmit(async () => {
    if (!found) throw new Error(problem || 'کد شش‌حرفی ساختمان را کامل وارد کنید.')
    const data = await api('/memberships/', { method: 'POST', body: { code: typed } })
    toast(data.message)
    onDone()
  })

  return (
    <Modal title={building ? `عضویت در ${building.name}` : 'درخواست عضویت در ساختمان'} onClose={onClose}>
      <form onSubmit={submit}>
        {!building && (
          <Field label="کد ساختمان" hint="این کد را از مدیر ساختمان بگیرید." error={problem} className="mb-3 join-code"
                 dir="ltr" autoCapitalize="characters" autoComplete="off" maxLength={8} autoFocus value={code} onChange={setCode} />
        )}
        {found && <div className="alert alert-success">ساختمان: <strong>{found.name}</strong> — {found.city}</div>}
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
    if (data.needs_plan) toast('ساختمان ثبت شد. چون از سقف رایگان بیشتر است، برای کار با آن پلن بخرید.', 'warning')
    else toast('ساختمان ثبت شد. حالا همسایه‌ها را دعوت کنید.')
    navigate(`/buildings/${data.building_id}/${data.needs_plan ? 'subscription' : 'manage'}`)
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
