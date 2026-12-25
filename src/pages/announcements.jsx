/* Messages to the whole building: whoever runs it writes them, everyone living there reads them. */
import { useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { api } from '../lib/api'
import { dateTime, fa, faText } from '../lib/format'
import { useApi, useTitle } from '../lib/hooks'
import { TopBar } from '../components/layout'
import { PlanNote } from '../components/plan'
import { Empty, Field, Load, Modal, Pager, Submit, useConfirm, useFields, useSubmit, useToast } from '../components/ui'
import { managerLinks } from './manager'
import { residentLinks, unitLabel } from './resident'

const NO_SMS = {
  plan: 'پیامک در پلن این ساختمان نیست؛ پیام فقط به‌صورت اعلان می‌رسد.',
  off: 'ارسال پیامک هنوز راه‌اندازی نشده است؛ پیام فقط به‌صورت اعلان می‌رسد.',
}

export default function Announcements() {
  const { buildingId, unitId } = useParams()
  const manager = !!buildingId
  const [page, setPage] = useState(1)
  const state = useApi(`${manager ? `/buildings/${buildingId}` : `/units/${unitId}`}/announcements/?page=${page}`)
  const [params] = useSearchParams()
  const [writing, setWriting] = useState(manager && params.has('new'))
  const confirm = useConfirm()
  const toast = useToast()
  const building = state.data?.building
  const title = manager ? 'پیام به ساکنین' : 'پیام‌های مدیر'
  useTitle(title)

  const remove = async (item) => {
    if (!await confirm({ title: 'این پیام حذف شود؟', text: 'از فهرست و اعلان‌های ساکنین پاک می‌شود. پیامکی که رفته برنمی‌گردد.', ok: 'بله، حذف کن', danger: true })) return
    try {
      await api(`/announcements/${item.id}/`, { method: 'DELETE' })
      toast('پیام حذف شد.')
      state.reload()
    } catch (e) {
      toast(e.message, true)
    }
  }

  return (
    <>
      <TopBar title={building?.name} subtitle={manager ? 'مدیر ساختمان' : unitLabel(state.data?.unit)} heading={title}
              links={manager ? managerLinks(buildingId) : residentLinks(unitId, building)} narrow />
      <main className="page page-narrow">
        <Load state={state}>
          {(data) => (
            <>
              {data.building.locked && manager && <PlanNote>اشتراک این ساختمان فعال نیست؛ فعلاً ارسال پیام بسته است.</PlanNote>}
              {manager && !data.building.locked && <button type="button" className="btn btn-primary mb-3" onClick={() => setWriting(true)}>پیام تازه</button>}
              {data.announcements.length === 0 && <Empty>{manager ? 'پیامی بنویسید تا همه‌ی ساکنین با خبر شوند.' : 'مدیر هنوز پیامی نفرستاده است.'}</Empty>}
              {data.announcements.map((a) => (
                <article key={a.id} className="card p-3 mb-2">
                  <div className="d-flex justify-content-between gap-2">
                    <h2 className="h6 fw-bold mb-1">{a.title}</h2>
                    {manager && !data.building.locked && <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => remove(a)}>حذف</button>}
                  </div>
                  <div className="small muted">
                    {dateTime(a.created_at)}
                    {manager && ` · ${fa(a.recipients)} گیرنده`}
                    {manager && a.sms_wanted && ` · ${fa(a.sms_queued)} پیامک`}
                  </div>
                  <p className="mb-0 mt-2" style={{ whiteSpace: 'pre-line' }}>{a.message}</p>
                </article>
              ))}
              <Pager page={data.page} pages={data.pages} onPage={setPage} />
              {writing && manager && !data.building.locked && (
                <WriteModal buildingId={buildingId} sms={data.sms} onClose={() => setWriting(false)}
                            onDone={() => { setWriting(false); setPage(1); state.reload() }} />
              )}
            </>
          )}
        </Load>
      </main>
    </>
  )
}

function WriteModal({ buildingId, sms, onClose, onDone }) {
  const toast = useToast()
  const [values, bind] = useFields({ title: '', message: '' })
  const [withSms, setWithSms] = useState(sms === 'ok')
  const { submit, busy, errors } = useSubmit(async () => {
    const sent = await api(`/buildings/${buildingId}/announcements/`, { method: 'POST', body: { ...values, send_sms: withSms } })
    const texts = sent.sms_wanted ? ` و ${fa(sent.sms_queued)} پیامک در صف ارسال است` : ''
    toast(`پیام برای ${fa(sent.recipients)} نفر فرستاده شد${texts}.`)
    onDone()
  })
  return (
    <Modal title="پیام به همه‌ی ساکنین" onClose={onClose}>
      <form onSubmit={submit}>
        <Field label="موضوع" maxLength={60} placeholder="مثلاً قطع آب" {...bind('title')} error={errors.title} />
        <Field label="متن پیام" textarea rows={5} maxLength={1000} {...bind('message')} error={errors.message}
               hint={`${faText(values.message.length)} از ${faText(1000)} حرف`} />
        {sms === 'ok' ? (
          <label className="form-check mb-3">
            <input type="checkbox" className="form-check-input" checked={withSms} onChange={(e) => setWithSms(e.target.checked)} />
            <span className="form-check-label">پیامک هم بفرست
              <small className="d-block muted">پیامک فقط نام ساختمان و موضوع را دارد؛ متن کامل در سایت خوانده می‌شود.</small>
            </span>
          </label>
        ) : <p className="small muted">{NO_SMS[sms]}</p>}
        <Submit busy={busy} className="btn btn-primary btn-lg w-100">ارسال پیام</Submit>
      </form>
    </Modal>
  )
}
