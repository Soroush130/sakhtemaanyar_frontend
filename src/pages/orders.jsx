/* Orders: the buyer's list, and the one page both sides work on. */
import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Phone } from 'lucide-react'
import { api } from '../lib/api'
import { date, fa, faText, latin, toman } from '../lib/format'
import { useApi, useTitle } from '../lib/hooks'
import { TopBar } from '../components/layout'
import { Empty, Field, Load, Modal, MoneyField, Pager, Submit, useConfirm, useSubmit, useToast } from '../components/ui'
import { homeFor } from './market'
import { AccountForm, shownAccount } from './wallet'

const TONE = { requested: 'warning', awaiting: 'warning', paid: 'progress', done: 'progress', disputed: 'danger', completed: 'success', cancelled: 'secondary', refund_due: 'danger', refunded: 'secondary' }
export const OrderBadge = ({ order }) => <span className={`badge text-bg-${TONE[order.status]}`}>{order.status_label}</span>

export function OrderRows({ path }) {
  const [page, setPage] = useState(1)
  const state = useApi(`${path}?page=${page}`)
  return (
    <Load state={state}>
      {(data) => (
        <>
          {data.orders.length === 0 && <Empty>هنوز سفارشی نیست.</Empty>}
          {data.orders.map((o) => (
            <Link key={o.id} to={`/orders/${o.id}`} className="card p-3 mb-2 text-decoration-none">
              <div className="d-flex justify-content-between gap-2">
                <strong>{o.side === 'seller' ? o.buyer_name : o.business.name}</strong><OrderBadge order={o} />
              </div>
              <div className="small">{o.lines.map((l) => l.title).join('، ')}</div>
              <div className="small muted">سفارش {fa(o.id)} · {date(o.created_at)}{o.total !== null && ` · ${toman(o.total)}`}</div>
            </Link>
          ))}
          <Pager page={data.page} pages={data.pages} onPage={setPage} />
        </>
      )}
    </Load>
  )
}

export default function Orders() {
  useTitle('سفارش‌های من')
  const [params] = useSearchParams()
  const place = params.get('for')
  return (
    <>
      <TopBar title="سفارش‌های من" back={place ? `/market?for=${place}` : homeFor(place)} />
      <main className="page page-narrow"><OrderRows path="/market/orders/" /></main>
    </>
  )
}

export function OrderPage() {
  const { orderId } = useParams()
  const state = useApi(`/market/orders/${orderId}/`)
  useTitle(`سفارش ${faText(orderId)}`)
  const seller = state.data?.side === 'seller'
  return (
    <>
      <TopBar title={`سفارش ${faText(orderId)}`} subtitle={seller ? 'سفارش مشتری' : state.data?.business.name} back={seller ? '/business?view=orders' : '/orders'} />
      <main className="page page-narrow">
        <Load state={state}>{(order) => <OrderView order={order} reload={state.reload} />}</Load>
      </main>
    </>
  )
}

/** What this moment means for whoever is looking. */
function explain(order) {
  const seller = order.side === 'seller'
  return {
    requested: seller ? 'خریدار قیمت خواسته است. قیمت کل را اعلام کنید.' : 'منتظر قیمت فروشنده هستیم.',
    awaiting: seller ? 'منتظر پرداخت خریدار. تا پرداخت نشده کاری انجام ندهید.' : 'برای شروع کار، پرداخت کنید. پول تا تأیید شما نزد سایت می‌ماند.',
    paid: seller ? 'پول رسیده و نزد سایت است. کار را انجام دهید و بعد «انجام شد» بزنید.' : 'فروشنده در حال انجام سفارش است.',
    done: seller ? 'منتظر تأیید خریدار. اگر چیزی نگوید، بعد از چند روز خودکار تأیید می‌شود.' : 'اگر تحویل گرفتید تأیید کنید؛ وگرنه اعتراض بدهید. بدون پاسخ، بعد از چند روز خودکار تأیید می‌شود.',
    disputed: 'اعتراض ثبت شده است. مدیر سایت بررسی می‌کند و پول تا آن موقع نگه داشته می‌شود.',
    completed: seller ? 'سفارش تمام شد و سهم شما به موجودی اضافه شد.' : 'سفارش تمام شد.',
    cancelled: 'این سفارش لغو شده است.',
    refund_due: seller ? 'سفارش لغو شد و پول به خریدار برمی‌گردد.' : 'سفارش لغو شد. پول شما کامل برگردانده می‌شود.',
    refunded: seller ? 'سفارش لغو شد و پول به خریدار برگشت.' : 'سفارش لغو شد و پول شما برگشت داده شد.',
  }[order.status]
}

function OrderView({ order, reload }) {
  const toast = useToast()
  const confirm = useConfirm()
  const [params] = useSearchParams()
  const [asking, setAsking] = useState(null) // 'quote', 'reject' or 'dispute'
  const [busy, setBusy] = useState(false)
  const seller = order.side === 'seller'
  const can = (action) => order.actions.includes(action)

  const run = async (action, body, done) => {
    setBusy(true)
    try {
      const result = await api(`/market/orders/${order.id}/${action}/`, { method: 'POST', body })
      if (result.url) return window.location.assign(result.url)
      toast(done)
      setAsking(null)
    } catch (e) {
      toast(e.message, true)
    }
    setBusy(false)
    return reload()
  }
  const ask = async (action, title, text, done, ok) => {
    if (await confirm({ title, text, ok, danger: action === 'cancel' })) run(action, {}, done)
  }

  return (
    <div className="d-grid gap-3">
      {params.has('back') && (order.paid_at
        ? <p className="alert alert-success mb-0">پرداخت انجام شد.</p>
        : <p className="alert alert-warning mb-0">پرداختی ثبت نشده است. اگر پولی از حسابتان کم شده، بانک آن را برمی‌گرداند.</p>)}
      <section className="card p-3">
        <div className="mb-2"><OrderBadge order={order} /></div>
        <p className="mb-2">{explain(order)}</p>
        {order.reason && <p className="small text-danger mb-0">دلیل: {order.reason}</p>}
      </section>
      <section className="card p-3">
        {order.lines.map((l) => (
          <div key={l.title} className="d-flex justify-content-between gap-2 py-1">
            <span>{l.title} × {fa(l.quantity)}{l.unit && ` ${l.unit}`}</span>
            <span className="text-nowrap">{l.price === null ? '—' : toman(l.price * l.quantity)}</span>
          </div>
        ))}
        <hr />
        <div className="d-flex justify-content-between fw-bold"><span>مبلغ کل</span><span>{order.total === null ? 'هنوز اعلام نشده' : toman(order.total)}</span></div>
        {seller && order.total !== null && (
          <>
            <div className="d-flex justify-content-between small muted"><span>سهم سایت ({faText(order.commission_percent)}٪)</span><span>{toman(order.commission)}</span></div>
            <div className="d-flex justify-content-between"><span>سهم شما</span><span>{toman(order.share)}</span></div>
          </>
        )}
      </section>
      <section className="card p-3">
        <div className="small muted">{seller ? 'خریدار' : 'فروشنده'}</div>
        <strong>{seller ? order.buyer_name : order.business.name}</strong>
        {(seller ? order.buyer_phone : order.business.phone) && (
          <a href={`tel:${seller ? order.buyer_phone : order.business.phone}`}><Phone size={16} /> {faText(seller ? order.buyer_phone : order.business.phone)}</a>
        )}
        <div className="small mt-2">{faText(order.place)}</div>
        {order.note && <p className="mb-0 mt-2" style={{ whiteSpace: 'pre-line' }}>{order.note}</p>}
      </section>
      {order.refunds?.map((r, i) => (
        <section className="card p-3" key={i}>
          <strong>برگشت {toman(r.amount)}: {r.status_label}</strong>
          {r.tracking && <span className="small">پیگیری {faText(r.tracking)}</span>}
          {r.receipt && <a href={r.receipt} target="_blank" rel="noreferrer">دیدن رسید واریز</a>}
          {r.status === 'due' && r.account && <bdi dir="ltr" className="text-end">{faText(shownAccount(r.account))}</bdi>}
        </section>
      ))}
      {can('refund-account') && (
        <section className="card p-3">
          <h2 className="h6 fw-bold">{order.refunds.some((r) => r.account) ? 'تغییر حساب' : 'پول به کدام حساب برگردد؟'}</h2>
          <AccountForm path={`/market/orders/${order.id}/refund-account/`} method="POST" onDone={reload} />
        </section>
      )}

      {can('pay') && (order.online
        ? <button type="button" className="btn btn-primary btn-lg" disabled={busy} onClick={() => run('pay', {})}>پرداخت {toman(order.total)}</button>
        : <p className="alert alert-warning mb-0">پرداخت آنلاین هنوز فعال نشده است.</p>)}
      {can('quote') && <button type="button" className="btn btn-primary btn-lg" onClick={() => setAsking('quote')}>{order.total === null ? 'اعلام قیمت' : 'تغییر قیمت'}</button>}
      {can('done') && <button type="button" className="btn btn-primary btn-lg" disabled={busy}
                              onClick={() => ask('done', 'کار انجام شد؟', 'از خریدار می‌خواهیم تأیید کند.', 'به خریدار خبر دادیم.', 'بله، انجام شد')}>انجام شد</button>}
      {can('confirm') && <button type="button" className="btn btn-success btn-lg" disabled={busy}
                                 onClick={() => ask('confirm', 'تحویل گرفتید؟', 'پول به فروشنده می‌رسد و برگشت‌پذیر نیست.', 'سفارش تمام شد.', 'بله، تأیید می‌کنم')}>تحویل گرفتم، تأیید می‌کنم</button>}
      {can('dispute') && <button type="button" className="btn btn-outline-danger" onClick={() => setAsking('dispute')}>مشکلی هست (اعتراض)</button>}
      {can('cancel') && <button type="button" className="btn btn-outline-danger" disabled={busy}
                                onClick={() => ask('cancel', 'سفارش لغو شود؟', '', 'سفارش لغو شد.', 'بله، لغو کن')}>لغو سفارش</button>}
      {can('reject') && <button type="button" className="btn btn-outline-danger" onClick={() => setAsking('reject')}>{order.paid_at ? 'نمی‌توانم انجام دهم (برگشت پول)' : 'رد سفارش'}</button>}
      {asking && <Ask kind={asking} busy={busy} onClose={() => setAsking(null)} onSend={run} />}
    </div>
  )
}

const ASK = {
  quote: ['اعلام قیمت کل', 'قیمت برای خریدار فرستاده شد.'],
  reject: ['چرا رد می‌کنید؟', 'سفارش رد شد.'],
  dispute: ['مشکل چیست؟', 'اعتراض ثبت شد.'],
}

function Ask({ kind, onClose, onSend }) {
  const [value, setValue] = useState('')
  const { submit, busy } = useSubmit(async () => {
    if (!value.trim()) throw new Error(kind === 'quote' ? 'قیمت را بنویسید.' : 'دلیل را بنویسید.')
    await onSend(kind, kind === 'quote' ? { total: latin(value) } : { reason: value }, ASK[kind][1])
  })
  return (
    <Modal title={ASK[kind][0]} onClose={onClose}>
      <form onSubmit={submit}>
        {kind === 'quote' ? <MoneyField label="قیمت کل" value={value} onChange={setValue} />
          : <Field aria-label={ASK[kind][0]} textarea maxLength={300} value={value} onChange={setValue} />}
        <Submit busy={busy} className="btn btn-primary btn-lg w-100">ثبت</Submit>
      </form>
    </Modal>
  )
}
