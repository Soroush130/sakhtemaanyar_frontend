/* Paying, on one screen and in order: how much, to which card, then tell the manager. */
import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Camera, CircleCheck } from 'lucide-react'
import { api, formData } from '../lib/api'
import { toman } from '../lib/format'
import { useApi, useTitle } from '../lib/hooks'
import { TopBar } from '../components/layout'
import { CopyRow, groupCard } from '../components/money'
import { has, PlanNote } from '../components/plan'
import { Field, Load, MoneyField, Submit, useSubmit } from '../components/ui'
import History from './history'
import { residentLinks, stillToPay, unitLabel } from './resident'

export default function Pay() {
  const { unitId } = useParams()
  const state = useApi(`/units/${unitId}/dashboard/`)
  const [params] = useSearchParams()
  const history = params.get('view') === 'history'
  useTitle(history ? 'سابقه و گزارش پرداخت' : 'پرداخت')
  return (
    <>
      <TopBar title={state.data?.building.name} subtitle={unitLabel(state.data?.unit)} links={residentLinks(unitId, state.data?.building)} heading="پرداخت‌ها" narrow />
      <main className="page page-narrow">
        {(history || has(state.data?.building, 'reports')) && <nav className="switch mb-3" aria-label="بخش پرداخت‌ها">
          <Link to={`/units/${unitId}/pay`} aria-current={history ? undefined : 'page'}>پرداخت کردن</Link>
          <Link to={`/units/${unitId}/pay?view=history`} aria-current={history ? 'page' : undefined}>سابقه و گزارش</Link>
        </nav>}
        {history ? <History unitId={unitId} /> : (
          <Load state={state}>
            {(data) => (data.unit.is_manager
              ? <p className="card p-3 text-center muted">سهم واحد مدیر پرداخت‌شده حساب می‌شود؛ لازم نیست چیزی ثبت کنید.</p>
              : data.building.locked ? <PlanNote>اشتراک این ساختمان فعال نیست؛ فعلاً ثبت پرداخت بسته است.</PlanNote>
              : <PayForm unitId={unitId} data={data} />)}
          </Load>
        )}
      </main>
    </>
  )
}

/** Phone photos are often larger than the server takes; a receipt stays readable at 1600 px. */
async function shrink(file) {
  if (!file.type.startsWith('image/') || file.size < 1024 * 1024) return file
  try {
    const picture = await createImageBitmap(file)
    const scale = Math.min(1, 1600 / Math.max(picture.width, picture.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(picture.width * scale)
    canvas.height = Math.round(picture.height * scale)
    canvas.getContext('2d').drawImage(picture, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise((done) => canvas.toBlob(done, 'image/jpeg', 0.85))
    return blob ? new File([blob], 'receipt.jpg', { type: 'image/jpeg' }) : file
  } catch {
    return file
  }
}

function PayForm({ unitId, data }) {
  const most = stillToPay(data)
  const [amount, setAmount] = useState(String(most || ''))
  const [receipt, setReceipt] = useState(null)
  const [tracking, setTracking] = useState('')
  const [sent, setSent] = useState(false)
  const { submit, busy } = useSubmit(async () => {
    if (!Number(amount)) throw new Error('مبلغ را وارد کنید.')
    if (Number(amount) > most) throw new Error(`مبلغ نمی‌تواند از بدهی (${toman(most)}) بیشتر باشد.`)
    const description = tracking.trim() ? `شماره پیگیری: ${tracking.trim()}` : ''
    await api(`/units/${unitId}/payments/`, {
      method: 'POST', body: formData({ amount, description }, receipt ? [await shrink(receipt)] : []),
    })
    setSent(true)
  })

  if (sent || !most) {
    return (
      <section className="card p-4 text-center">
        <CircleCheck size={64} className="mx-auto text-success" aria-hidden="true" />
        <h2 className="h5 fw-bold mt-3">{sent ? 'ثبت شد' : 'چیزی برای پرداخت نیست'}</h2>
        <p className="muted">
          {sent ? 'به مدیر خبر دادیم. بعد از تأیید او از بدهی شما کم می‌شود.'
            : data.pending > 0 ? `${toman(data.pending)} ثبت کرده‌اید و منتظر تأیید مدیر است.` : 'بدهی ندارید.'}
        </p>
        <Link to={`/units/${unitId}`} className="btn btn-primary btn-lg">برگشت به خانه</Link>
      </section>
    )
  }

  const { card, due } = data
  const late = Math.min(due.overdue, most)
  return (
    <form onSubmit={submit} className="pay">
      <section className="card p-3 mb-3">
        <h2 className="pay-step"><b>۱</b> چقدر پرداخت می‌کنید؟</h2>
        <MoneyField label="مبلغ" value={amount} onChange={setAmount} />
        {late > 0 && late < most && (
          <div className="chips">
            <button type="button" aria-pressed={Number(amount) === most} onClick={() => setAmount(String(most))}>کل بدهی</button>
            <button type="button" aria-pressed={Number(amount) === late} onClick={() => setAmount(String(late))}>فقط مهلت‌گذشته</button>
          </div>
        )}
      </section>

      <section className="card p-3 mb-3">
        <h2 className="pay-step"><b>۲</b> به این کارت واریز کنید</h2>
        {!card && <p className="muted mb-0">مدیر هنوز شماره کارت ثبت نکرده است. شماره را از او بگیرید.</p>}
        {card && (
          <>
            {card.number && <CopyRow label="شماره کارت" shown={groupCard(card.number)} text={card.number} />}
            {card.sheba && <CopyRow label="شماره شبا" shown={card.sheba} text={card.sheba} />}
            <p className="mb-0 mt-2">به نام <strong>{card.owner}</strong>{card.bank && ` · بانک ${card.bank.replace(/^بانک\s*/, '')}`}</p>
          </>
        )}
      </section>

      <section className="card p-3 mb-3">
        <h2 className="pay-step"><b>۳</b> بعد از واریز، خبر بدهید</h2>
        <label className="btn btn-outline-primary btn-lg w-100">
          <Camera size={22} /> {receipt ? 'عکس رسید انتخاب شد (تغییر)' : 'عکس رسید را بگذارید'}
          <input type="file" accept="image/jpeg,image/png,application/pdf" className="visually-hidden" onChange={(e) => setReceipt(e.target.files[0] || null)} />
        </label>
        <p className="small muted text-break">{receipt ? receipt.name : 'اگر عکس ندارید، شماره پیگیری را بنویسید.'}</p>
        <Field label="شماره پیگیری (اختیاری)" numeric maxLength={30} value={tracking} onChange={setTracking} />
        <Submit busy={busy} className="btn btn-primary btn-lg w-100">واریز کردم، ثبت شود</Submit>
      </section>
    </form>
  )
}
