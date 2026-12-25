/* Orders: the buyer's list, and the one page both sides work on. */
import { useState } from 'react'
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom'
import { Phone } from 'lucide-react'
import { api } from '../lib/api'
import { date, fa, faText, latin, toman } from '../lib/format'
import { useApi, useTitle } from '../lib/hooks'
import { TopBar } from '../components/layout'
import { Empty, Field, Load, Modal, MoneyField, Pager, Submit, useConfirm, useSubmit, useToast } from '../components/ui'
import { homeFor } from './market'
import { AccountForm, shownAccount } from './wallet'
import { dayName } from './book'

const TONE = { requested: 'warning', awaiting: 'warning', paid: 'progress', preparing: 'progress', done: 'progress', disputed: 'danger', completed: 'success', cancelled: 'secondary', refund_due: 'danger', refunded: 'secondary' }
export const OrderBadge = ({ order }) => <span className={`badge text-bg-${TONE[order.status]}`}>{order.status_label}</span>

/** What the seller has to do about an order, as buttons right in the shop's lists. */
export function SellerActions({ order, onDone }) {
  const toast = useToast()
  const confirm = useConfirm()
  const [asking, setAsking] = useState(null)
  const [busy, setBusy] = useState(false)
  const goods = order.kind === 'goods'
  const can = (action) => order.actions.includes(action)
  const run = async (action, body, done) => {
    setBusy(true)
    try {
      await api(`/market/orders/${order.id}/${action}/`, { method: 'POST', body })
      toast(done)
      setAsking(null)
    } catch (e) {
      toast(e.message, true)
    }
    setBusy(false)
    onDone()
  }
  const finished = async () => {
    if (await confirm({ title: 'کار انجام شد؟', text: 'به مشتری خبر می‌دهیم.', ok: 'بله، انجام شد' })) run('done', {}, 'به مشتری خبر دادیم.')
  }
  const request = order.status === 'requested'
  if (!(request && can('approve')) && !can('prepare') && !can('done')) return '—'
  return (
    <span className="row-actions">
      {request && can('approve') && <button type="button" className="btn btn-sm btn-primary" onClick={() => setAsking('approve')}>تأیید درخواست</button>}
      {request && can('reject') && <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => setAsking('reject')}>رد</button>}
      {can('prepare') && <button type="button" className="btn btn-sm btn-primary" disabled={busy} onClick={() => run('prepare', {}, 'به خریدار خبر دادیم.')}>شروع آماده‌سازی</button>}
      {can('done') && <button type="button" className={`btn btn-sm ${can('prepare') ? 'btn-outline-primary' : 'btn-primary'}`} disabled={busy}
                              onClick={() => (goods ? setAsking('done') : finished())}>{goods ? 'ارسال شد' : 'کار انجام شد'}</button>}
      {asking === 'approve' && <Approve order={order} busy={busy} onClose={() => setAsking(null)} onSend={run} />}
      {asking && asking !== 'approve' && <Ask kind={asking} onClose={() => setAsking(null)} onSend={run} />}
    </span>
  )
}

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
              <div className="small">{o.lines.map((l) => l.title).join('، ')}{o.date && ` · ${dayName(o.date)}`}</div>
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
  useTitle('خریدهای من')
  const news = useApi('/notifications/unread-count/')
  const [params] = useSearchParams()
  const place = params.get('for')
  return (
    <>
      <TopBar title="خریدهای من" back={place ? `/market?for=${place}` : homeFor(place)} />
      <main className="page page-narrow">
        {news.data?.shop && (
          <p className="alert alert-info">این‌ها خریدهای خود شماست. سفارش و درخواست‌های مشتریانتان در <Link to="/business/orders" className="fw-bold">پنل کسب‌وکار</Link> است.</p>
        )}
        <OrderRows path="/market/orders/" />
      </main>
    </>
  )
}

export function OrderPage() {
  const { orderId } = useParams()
  const [params] = useSearchParams()
  const state = useApi(`/market/orders/${orderId}/`)
  useTitle(`سفارش ${faText(orderId)}`)
  // the seller reads an order inside the shop panel, whichever link brought them
  if (state.data?.side === 'seller') return <Navigate to={`/business/orders/${orderId}${params.toString() && `?${params}`}`} replace />
  return (
    <>
      <TopBar title={`سفارش ${faText(orderId)}`} subtitle={state.data?.business.name} back="/orders" />
      <main className="page page-narrow">
        <Load state={state}>{(order) => <OrderView order={order} reload={state.reload} />}</Load>
      </main>
    </>
  )
}

/** What this moment means for whoever is looking. */
function explain(order) {
  const seller = order.side === 'seller'
  const goods = order.kind === 'goods'
  const rest = order.total !== null && order.paid < order.total
  const texts = {
    requested: seller ? 'مشتری برای این روز درخواست داده است. تأیید کنید و پیش‌پرداخت را بنویسید، یا با دلیل رد کنید.' : 'درخواست فرستاده شد. منتظر تأیید شرکت هستیم؛ هنوز پولی نمی‌دهید.',
    awaiting: seller ? 'منتظر پرداخت مشتری. تا پرداخت نشده کاری انجام ندهید.'
      : goods ? 'برای ثبت نهایی، پرداخت کنید. پول تا تأیید شما نزد سایت می‌ماند.' : 'شرکت تأیید کرد. تا ۴۸ ساعت پرداخت کنید تا روز برای شما بماند.',
    paid: goods ? (seller ? 'پول رسیده و نزد سایت است. سفارش را آماده و ارسال کنید.' : 'پرداخت رسید. فروشنده سفارش را آماده می‌کند.')
      : (seller ? 'رزرو قطعی است. در روز رزرو کار را انجام دهید و بعد «کار انجام شد» بزنید.' : 'رزرو شما قطعی است.'),
    preparing: seller ? 'بعد از فرستادن، «ارسال شد» بزنید.' : 'فروشنده سفارش شما را آماده می‌کند.',
    done: goods ? (seller ? 'منتظر تأیید خریدار. اگر چیزی نگوید، بعد از چند روز خودکار تأیید می‌شود.' : 'سفارش ارسال شد. بعد از تحویل گرفتن تأیید کنید؛ اگر مشکلی بود اعتراض بدهید.')
      : rest ? (seller ? 'منتظر پرداخت باقی‌مانده توسط مشتری. با پرداخت، سهم شما آزاد می‌شود. اگر نپردازد، مدیر سایت پیگیری می‌کند.' : 'شرکت کار را انجام‌شده اعلام کرد. اگر درست انجام شده، باقی‌مانده را بپردازید؛ وگرنه اعتراض بدهید.')
        : (seller ? 'منتظر تأیید مشتری.' : 'اگر کار درست انجام شده تأیید کنید؛ وگرنه اعتراض بدهید.'),
    disputed: 'اعتراض ثبت شده است. مدیر سایت بررسی می‌کند و پول تا آن موقع نگه داشته می‌شود.',
    completed: seller ? 'سفارش تمام شد و سهم شما به موجودی اضافه شد.' : 'سفارش تمام شد.',
    cancelled: order.cancelled_by === 'seller' ? (seller ? 'این سفارش را رد کردید.' : 'فروشنده این سفارش را رد کرد.') : 'این سفارش لغو شده است.',
    refund_due: seller ? 'سفارش لغو شد و پول به خریدار برمی‌گردد.' : 'سفارش لغو شد. پولی که داده‌اید کامل برگردانده می‌شود.',
    refunded: seller ? 'سفارش لغو شد و پول به خریدار برگشت.' : 'سفارش لغو شد و پول شما برگشت داده شد.',
  }
  return texts[order.status]
}

/** The road of this order, and where on it we are. */
function Steps({ order }) {
  const goods = order.kind === 'goods'
  const names = goods ? ['ثبت', 'پرداخت', 'آماده‌سازی', 'ارسال', 'تحویل']
    : ['درخواست', 'تأیید شرکت', order.deposit && order.deposit < order.total ? 'پیش‌پرداخت' : 'پرداخت', 'انجام کار', order.deposit && order.deposit < order.total ? 'تسویه' : 'تأیید']
  const passed = (goods ? { awaiting: 1, paid: 2, preparing: 2, done: 4, disputed: 4, completed: 5 }
    : { requested: 1, awaiting: 2, paid: 3, done: 4, disputed: 4, completed: 5 })[order.status]
  if (!passed) return null
  return (
    <ol className="steps" aria-label="مراحل سفارش">
      {names.map((name, i) => <li key={name} className={i < passed ? 'done' : ''} aria-current={i === passed ? 'step' : undefined}>{name}</li>)}
    </ol>
  )
}

const BACK = {
  paid: ['success', 'پرداخت انجام شد.'],
  pending: ['warning', 'هنوز پاسخ بانک نرسیده است. چند دقیقه‌ی دیگر همین صفحه را دوباره باز کنید.'],
  stray: ['warning', 'پول رسید ولی این سفارش دیگر به آن نیاز نداشت؛ به شما برگردانده می‌شود.'],
  failed: ['warning', 'پرداختی ثبت نشده است. اگر پولی از حسابتان کم شده، بانک آن را برمی‌گرداند.'],
}

function BackNote({ result }) {
  const [tone, text] = BACK[result] || BACK.failed
  return <p className={`alert alert-${tone} mb-0`}>{text}</p>
}

export function OrderView({ order, reload }) {
  const toast = useToast()
  const confirm = useConfirm()
  const [params] = useSearchParams()
  const [asking, setAsking] = useState(null) // 'approve', 'done', 'reject' or 'dispute'
  const [busy, setBusy] = useState(false)
  const seller = order.side === 'seller'
  const goods = order.kind === 'goods'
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
  const stage = order.due?.stage
  const pay = async () => {
    if (stage === 'balance' && !await confirm({ title: 'کار درست انجام شده؟', text: 'با پرداخت باقی‌مانده، کار را تأیید می‌کنید و پول به شرکت می‌رسد. برگشت‌پذیر نیست.', ok: 'بله، پرداخت می‌کنم' })) return
    run('pay', {})
  }
  const back = params.get('back') // how the payment the buyer just returned from ended
  const phone = seller ? order.buyer_phone : order.business.phone

  return (
    <div className="d-grid gap-3">
      {back && <BackNote result={back} />}
      <section className="card p-3">
        <Steps order={order} />
        <div className="mb-2"><OrderBadge order={order} /></div>
        <p className="mb-2">{explain(order)}</p>
        {order.date && <p className="fw-bold mb-1">روز رزرو: {dayName(order.date)}</p>}
        {order.shipment && <p className="small mb-1">نحوه‌ی ارسال: {faText(order.shipment)}</p>}
        {order.reason && <p className="small text-danger mb-0">دلیل: {order.reason}</p>}
      </section>

      {order.due && !seller && (order.online
        ? <button type="button" className="btn btn-primary btn-lg" disabled={busy} onClick={pay}>
            {{ deposit: 'پرداخت پیش‌پرداخت', balance: 'پرداخت باقی‌مانده', full: 'پرداخت' }[stage]} {toman(order.due.amount)}
          </button>
        : <p className="alert alert-warning mb-0">پرداخت آنلاین هنوز فعال نشده است.</p>)}
      {can('approve') && <button type="button" className="btn btn-primary btn-lg" onClick={() => setAsking('approve')}>{order.status === 'requested' ? 'تأیید درخواست' : 'تغییر مبلغ‌ها'}</button>}
      {can('prepare') && <button type="button" className="btn btn-primary btn-lg" disabled={busy}
                                 onClick={() => run('prepare', {}, 'به خریدار خبر دادیم که در حال آماده‌سازی است.')}>شروع آماده‌سازی</button>}
      {can('done') && (goods
        ? <button type="button" className={`btn btn-lg ${can('prepare') ? 'btn-outline-primary' : 'btn-primary'}`} onClick={() => setAsking('done')}>ارسال شد</button>
        : <button type="button" className="btn btn-primary btn-lg" disabled={busy}
                  onClick={() => ask('done', 'کار انجام شد؟', 'به مشتری خبر می‌دهیم.', 'به مشتری خبر دادیم.', 'بله، انجام شد')}>کار انجام شد</button>)}
      {can('confirm') && <button type="button" className="btn btn-success btn-lg" disabled={busy}
                                 onClick={() => ask('confirm', goods ? 'تحویل گرفتید؟' : 'کار انجام شد؟', 'پول به فروشنده می‌رسد و برگشت‌پذیر نیست.', 'سفارش تمام شد.', 'بله، تأیید می‌کنم')}>{goods ? 'تحویل گرفتم، تأیید می‌کنم' : 'کار انجام شد، تأیید می‌کنم'}</button>}

      <section className="card p-3">
        {order.lines.map((l) => (
          <div key={l.title} className="d-flex justify-content-between gap-2 py-1">
            <span>{l.title} × {fa(l.quantity)}{l.unit && ` ${l.unit}`}</span>
            <span className="text-nowrap">{l.price === null ? '—' : toman(l.price * l.quantity)}</span>
          </div>
        ))}
        <hr />
        <div className="d-flex justify-content-between fw-bold"><span>مبلغ کل</span><span>{order.total === null ? 'هنوز اعلام نشده' : toman(order.total)}</span></div>
        {order.deposit !== null && order.deposit < order.total && (
          <>
            <div className="d-flex justify-content-between"><span>پیش‌پرداخت</span><span>{toman(order.deposit)}</span></div>
            <div className="d-flex justify-content-between"><span>باقی‌مانده بعد از کار</span><span>{toman(order.total - order.deposit)}</span></div>
          </>
        )}
        {order.paid > 0 && <div className="d-flex justify-content-between text-success"><span>پرداخت‌شده</span><span>{toman(order.paid)}</span></div>}
        {seller && order.total !== null && (
          <>
            <div className="d-flex justify-content-between small muted"><span>سهم سایت ({faText(order.commission_percent)}٪)</span><span>{toman(order.commission)}</span></div>
            <div className="d-flex justify-content-between"><span>سهم شما</span><span>{toman(order.share)}</span></div>
          </>
        )}
      </section>
      <section className="card p-3">
        <div className="small muted">{seller ? 'مشتری' : 'فروشنده'}</div>
        <strong>{seller ? order.buyer_name : order.business.name}</strong>
        {phone && <a href={`tel:${phone}`}><Phone size={16} /> {faText(phone)}</a>}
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

      {can('dispute') && <button type="button" className="btn btn-outline-danger" onClick={() => setAsking('dispute')}>مشکلی هست (اعتراض)</button>}
      {can('cancel') && <button type="button" className="btn btn-outline-danger" disabled={busy}
                                onClick={() => ask('cancel', 'سفارش لغو شود؟', order.paid ? 'پولی که داده‌اید برگردانده می‌شود.' : '', 'سفارش لغو شد.', 'بله، لغو کن')}>لغو سفارش</button>}
      {can('reject') && <button type="button" className="btn btn-outline-danger" onClick={() => setAsking('reject')}>{order.paid ? 'نمی‌توانم انجام دهم (برگشت پول)' : 'رد درخواست'}</button>}
      {asking === 'approve' && <Approve order={order} busy={busy} onClose={() => setAsking(null)} onSend={run} />}
      {asking && asking !== 'approve' && <Ask kind={asking} busy={busy} onClose={() => setAsking(null)} onSend={run} />}
    </div>
  )
}

/** Accepting a booking: the price (when the listing had none) and what is paid in advance. */
function Approve({ order, busy, onClose, onSend }) {
  const priced = order.lines.every((l) => l.price !== null)
  const [total, setTotal] = useState(order.total ? String(order.total) : '')
  const [deposit, setDeposit] = useState(order.deposit ? String(order.deposit) : '')
  const whole = Number(latin(total) || 0)
  const { submit, busy: sending } = useSubmit(async () => {
    if (!whole) throw new Error('قیمت کل را بنویسید.')
    const first = Number(latin(deposit) || 0)
    if (first < 1000 || first > whole) throw new Error('پیش‌پرداخت باید از ۱٬۰۰۰ تومان تا کل مبلغ باشد.')
    await onSend('approve', { total: priced ? '' : latin(total), deposit: latin(deposit) }, 'تأیید شد و به مشتری خبر دادیم.')
  })
  return (
    <Modal title="تأیید درخواست" onClose={onClose}>
      <form onSubmit={submit}>
        {priced ? <p className="fw-bold">مبلغ کل: {toman(whole)}</p> : <MoneyField label="قیمت کل" value={total} onChange={setTotal} />}
        <MoneyField label="پیش‌پرداخت" value={deposit} onChange={setDeposit} />
        {whole > 0 && (
          <div className="chips mb-3" role="group" aria-label="پیش‌پرداخت پیشنهادی">
            {[[20, '۲۰٪'], [30, '۳۰٪'], [50, '۵۰٪'], [100, 'کل مبلغ']].map(([p, text]) => {
              const value = String(Math.max(1000, Math.round((whole * p) / 100)))
              return <button type="button" key={p} aria-pressed={deposit === value} onClick={() => setDeposit(value)}>{text}</button>
            })}
          </div>
        )}
        <p className="small muted">مشتری تا ۴۸ ساعت فرصت دارد پیش‌پرداخت را بدهد؛ وگرنه روز آزاد می‌شود.</p>
        <Submit busy={busy || sending} className="btn btn-primary btn-lg w-100">تأیید و اعلام به مشتری</Submit>
      </form>
    </Modal>
  )
}

const ASK = {
  done: ['چطور فرستادید؟', 'به خریدار خبر دادیم که ارسال شد.'],
  reject: ['چرا رد می‌کنید؟', 'سفارش رد شد و دلیل به مشتری رسید.'],
  dispute: ['مشکل چیست؟', 'اعتراض ثبت شد.'],
}

function Ask({ kind, onClose, onSend }) {
  const [value, setValue] = useState('')
  const optional = kind === 'done'
  const { submit, busy } = useSubmit(async () => {
    if (!optional && !value.trim()) throw new Error('دلیل را بنویسید.')
    await onSend(kind, optional ? { shipment: value } : { reason: value }, ASK[kind][1])
  })
  return (
    <Modal title={ASK[kind][0]} onClose={onClose}>
      <form onSubmit={submit}>
        <Field aria-label={ASK[kind][0]} textarea maxLength={optional ? 200 : 300} placeholder={optional ? 'مثلاً: پیک، کد پیگیری پست (اختیاری)' : ''} value={value} onChange={setValue} />
        <Submit busy={busy} className="btn btn-primary btn-lg w-100">{optional ? 'ثبت ارسال' : 'ثبت'}</Submit>
      </form>
    </Modal>
  )
}
