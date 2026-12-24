/* The building's plan: what it has now, what the others give, and paying for one. */
import { useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { Check, Minus } from 'lucide-react'
import { api } from '../lib/api'
import { date, fa, noon, toman } from '../lib/format'
import { useApi } from '../lib/hooks'
import { Chips, useConfirm, useToast } from '../components/ui'
import { ManagerPage } from './manager'

export default function Subscription() {
  const { buildingId } = useParams()
  const state = useApi(`/buildings/${buildingId}/subscription/`)
  return (
    <ManagerPage title="اشتراک ساختمان" state={state}>
      {(data) => <Plans buildingId={buildingId} data={data} reload={state.reload} />}
    </ManagerPage>
  )
}

/** What happened at the gateway, after it sends the manager back here. */
function Outcome({ data, reload }) {
  const [params] = useSearchParams()
  const id = Number(params.get('order'))
  if (!id) return null
  const order = data.orders.find((o) => o.id === id)
  if (!order) {
    return <p className="alert alert-danger">پرداخت انجام نشد و پلنی تغییر نکرد. اگر پولی از حساب شما کم شده، بانک آن را برمی‌گرداند.</p>
  }
  if (order.status === 'paid') {
    return <p className="alert alert-success">پرداخت انجام شد و پلن {order.plan} فعال است. {order.ref_number && `شماره مرجع: ${order.ref_number}`}</p>
  }
  return (
    <div className="alert alert-warning d-flex flex-wrap align-items-center justify-content-between gap-2">
      <span>هنوز نتیجه‌ی پرداخت از بانک نرسیده است. چند دقیقه بعد دوباره نگاه کنید.</span>
      <button type="button" className="btn btn-sm btn-outline-primary" onClick={reload}>بررسی دوباره</button>
    </div>
  )
}

function Plans({ buildingId, data, reload }) {
  const toast = useToast()
  const confirm = useConfirm()
  const lengths = [...new Set(data.plans.flatMap((p) => p.offers.map((o) => o.months)))].sort((a, b) => a - b)
  const [months, setMonths] = useState(null)
  const [busy, setBusy] = useState(false)
  const chosen = months ?? lengths[0]
  const { current } = data
  const bought = data.orders.filter((o) => o.status === 'paid')

  const buy = async (plan, offer) => {
    const moving = data.ends && current.id !== plan.id
    if (!await confirm({
      title: `پلن ${plan.name}، ${fa(offer.months)} ماه`, ok: `پرداخت ${toman(offer.price)}`,
      text: `تا ${date(noon(offer.until))} فعال می‌ماند.${moving ? ` روزهای باقی‌مانده‌ی پلن ${current.name} هم در این تاریخ حساب شده است.` : ''} به درگاه زیبال می‌روید.`,
    })) return
    setBusy(true)
    try {
      const result = await api(`/buildings/${buildingId}/subscription/`, { method: 'POST', body: { plan_id: plan.id, months: offer.months } })
      window.location.assign(result.url)
    } catch (e) {
      toast(e.message, true)
      setBusy(false)
    }
  }

  return (
    <>
      <Outcome data={data} reload={reload} />
      {current && (
        <section className={`card p-3 mb-3 plan-now plan-${current.color}`}>
          <span className="small muted">پلن فعلی ساختمان</span>
          <strong className="h4 fw-bold mb-0">{current.name}</strong>
          {data.ends
            ? <span>تا {date(noon(data.ends))} · {fa(data.days_left)} روز مانده</span>
            : <span className="muted">رایگان، بدون تاریخ پایان</span>}
        </section>
      )}
      {!data.can_buy && <p className="alert alert-info">خرید و تمدید پلن با مدیر اصلی ساختمان است.</p>}
      {data.can_buy && !data.online && lengths.length > 0 && <p className="alert alert-warning">پرداخت آنلاین هنوز فعال نشده است.</p>}
      {lengths.length > 1 && <Chips label="برای چند ماه؟" options={lengths.map((m) => [m, `${fa(m)} ماهه`])} value={chosen} onChange={setMonths} />}
      <div className="plan-grid mb-3">
        {data.plans.map((plan) => {
          const offer = plan.offers.find((o) => o.months === chosen)
          const mine = current?.id === plan.id
          return (
            <article key={plan.id} className={`plan-card plan-${plan.color}${mine ? ' mine' : ''}`}>
              <header>
                <h2>{plan.name}</h2>
                {mine && <span className="badge text-bg-secondary">پلن فعلی</span>}
                {plan.summary && <p>{plan.summary}</p>}
              </header>
              <p className="plan-price">{plan.free ? 'رایگان' : offer ? toman(offer.price) : '—'}</p>
              <ul>
                {data.all_features.map((f) => {
                  const on = plan.features.includes(f.key)
                  return (
                    <li key={f.key} className={on ? '' : 'off'}>
                      {on ? <Check size={17} aria-label="دارد" /> : <Minus size={17} aria-label="ندارد" />}{f.label}
                    </li>
                  )
                })}
              </ul>
              {offer && data.can_buy && data.online && (
                <button type="button" className="btn btn-primary btn-lg w-100" disabled={busy} onClick={() => buy(plan, offer)}>
                  {mine && data.ends ? 'تمدید' : 'خرید'}
                </button>
              )}
              {!plan.free && !offer && <p className="small muted mb-0">این مدت برای این پلن فروخته نمی‌شود.</p>}
            </article>
          )
        })}
      </div>
      {bought.length > 0 && (
        <section className="card p-3">
          <h2 className="h6 fw-bold">خریدهای ساختمان</h2>
          {bought.map((o) => (
            <div key={o.id} className="d-flex flex-wrap justify-content-between align-items-center gap-2 border-top py-2">
              <span>
                {o.plan} · {fa(o.months)} ماه
                <span className="small muted d-block">{date(o.created_at)}{o.ref_number && ` · مرجع ${o.ref_number}`}</span>
              </span>
              <span>{toman(o.amount)}</span>
            </div>
          ))}
        </section>
      )}
    </>
  )
}

