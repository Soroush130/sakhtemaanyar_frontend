/* The seller's money: what can be taken out, asking for it, and what was sold. Also the account form,
   which a buyer uses when money has to be sent back to them. */
import { useState } from 'react'
import { Download } from 'lucide-react'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { date, fa, faText, latin, toman } from '../lib/format'
import { useApi } from '../lib/hooks'
import { PERIODS, range, Trend } from './report'
import { daysFromNow, JalaliField } from '../components/money'
import { Chips, Field, Load, Modal, MoneyField, Submit, useFields, useSubmit, useToast } from '../components/ui'

export const shownAccount = (value) => (value.startsWith('IR') ? value : value.replace(/(.{4})(?=.)/g, '$1 '))

export function AccountForm({ path, method, start = {}, onDone }) {
  const toast = useToast()
  const [values, bind] = useFields({
    card_number: start.card_number || '', sheba: start.sheba || '', account_owner: start.account_owner || '',
  })
  const { user } = useAuth()
  const [code, setCode] = useState('')
  const [sent, setSent] = useState(null) // the code asked for before an account is changed
  const { submit, busy, errors } = useSubmit(async () => {
    try {
      const result = await api(path, { method, body: { ...values, code: latin(code) } })
      toast('شماره حساب ذخیره شد.')
      onDone(result)
    } catch (e) {
      if (e.errors.code && !sent) setSent(await api('/auth/otp/send/', { method: 'POST', body: { phone: user.phone } }))
      throw e
    }
  })
  return (
    <form onSubmit={submit}>
      <Field label="شماره کارت" numeric maxLength={19} dir="ltr" {...bind('card_number')} error={errors.card_number} />
      <Field label="شماره شبا" maxLength={32} dir="ltr" placeholder="IR..." hint="کارت یا شبا، یکی کافی است." {...bind('sheba')} error={errors.sheba} />
      <Field label="نام صاحب حساب" maxLength={80} required {...bind('account_owner')} error={errors.account_owner} />
      {sent && <Field label="کد پیامک‌شده" numeric autoFocus autoComplete="one-time-code" value={code} onChange={setCode}
                      hint={sent.dev_code ? `حالت توسعه، کد: ${sent.dev_code}` : undefined} />}
      <Submit busy={busy} className="btn btn-primary btn-lg w-100">ذخیره شماره حساب</Submit>
    </form>
  )
}

const TONE = { requested: 'warning', paid: 'success', rejected: 'danger' }

export function Wallet() {
  const state = useApi('/market/business/wallet/')
  const [editing, setEditing] = useState(false)
  const [asking, setAsking] = useState(false)
  return (
    <Load state={state}>
      {(data) => {
        const to = data.account.sheba || data.account.card_number
        const open = data.payouts.some((p) => p.status === 'requested')
        const done = () => { setEditing(false); setAsking(false); state.reload() }
        return (
          <>
            <div className="stats mb-3">
              {[['قابل تسویه', data.balance], ['نزد سایت تا پایان سفارش', data.held], ['واریزشده تا امروز', data.paid]].map(([label, amount]) => (
                <div className="card p-3" key={label}><span className="muted small">{label}</span><b>{toman(amount)}</b></div>
              ))}
            </div>
            <div className="row g-3 align-items-start">
            <div className="col-lg-5">
            {!to ? (
              <div className="card p-3 mb-3">
                <h2 className="h6 fw-bold">پول به کدام حساب واریز شود؟</h2>
                <AccountForm path="/market/business/wallet/" method="PUT" onDone={done} />
              </div>
            ) : (
              <>
                {open ? <p className="alert alert-info">درخواست شما ثبت شده و منتظر واریز است.</p>
                  : (
                    <button type="button" className="btn btn-primary btn-lg w-100 mb-2" disabled={data.balance < data.min} onClick={() => setAsking(true)}>
                      درخواست تسویه
                    </button>
                  )}
                {!open && data.balance < data.min && <p className="small muted">از {toman(data.min)} به بالا می‌توانید درخواست بدهید.</p>}
                <div className="card p-3 mb-3">
                  <span className="small muted">واریز به</span>
                  <bdi dir="ltr" className="fw-bold text-end">{faText(shownAccount(to))}</bdi>
                  <span>{data.account.account_owner}</span>
                  <button type="button" className="btn btn-outline-primary mt-2" onClick={() => setEditing(true)}>تغییر شماره حساب</button>
                </div>
              </>
            )}

            </div>
            <div className="col-lg-7">
              <section className="card p-3">
                <h2 className="h6 fw-bold">درخواست‌های تسویه</h2>
                {data.payouts.length === 0 ? <p className="muted mb-0">هنوز تسویه‌ای نداشته‌اید.</p> : (
                  <div className="table-responsive">
                    <table className="table stack">
                      <thead><tr><th>تاریخ</th><th>مبلغ</th><th>وضعیت</th><th>پیگیری و رسید</th></tr></thead>
                      <tbody>
                        {data.payouts.map((p) => (
                          <tr key={p.id}>
                            <td data-label="تاریخ">{date(p.created_at)}</td>
                            <td data-label="مبلغ" className="fw-bold">{toman(p.amount)}</td>
                            <td data-label="وضعیت">
                              <span className={`badge text-bg-${TONE[p.status]}`}>{p.status_label}</span>
                              {p.reason && <span className="small text-danger d-block">دلیل: {p.reason}</span>}
                            </td>
                            <td data-label="پیگیری و رسید">
                              {p.tracking && <span className="small d-block">{faText(p.tracking)}</span>}
                              {p.receipt ? <a href={p.receipt} target="_blank" rel="noreferrer">دیدن رسید واریز</a> : !p.tracking && '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>
            </div>

            {editing && (
              <Modal title="شماره حساب" onClose={() => setEditing(false)}>
                <AccountForm path="/market/business/wallet/" method="PUT" start={data.account} onDone={done} />
              </Modal>
            )}
            {asking && <Ask balance={data.balance} onClose={() => setAsking(false)} onDone={done} />}
          </>
        )
      }}
    </Load>
  )
}

function Ask({ balance, onClose, onDone }) {
  const toast = useToast()
  const [amount, setAmount] = useState(String(balance))
  const { submit, busy } = useSubmit(async () => {
    await api('/market/business/wallet/', { method: 'POST', body: { amount: latin(amount) } })
    toast('درخواست ثبت شد.')
    onDone()
  })
  return (
    <Modal title="چقدر واریز شود؟" onClose={onClose}>
      <form onSubmit={submit}>
        <MoneyField label={`مبلغ (حداکثر ${toman(balance)})`} value={amount} onChange={setAmount} />
        <Submit busy={busy} className="btn btn-primary btn-lg w-100">ثبت درخواست</Submit>
      </form>
    </Modal>
  )
}

export function Sales() {
  const [period, setPeriod] = useState('month')
  const [custom, setCustom] = useState({ from: daysFromNow(-30), to: daysFromNow(0) })
  const query = new URLSearchParams(Object.entries(range(period, custom)).filter(([, v]) => v)).toString()
  const state = useApi(`/market/business/report/?${query}`)
  return (
    <>
      <Chips label="بازه گزارش" options={PERIODS} value={period} onChange={setPeriod} />
      {period === 'custom' && (
        <>
          <JalaliField label="از تاریخ" max={custom.to} value={custom.from} onChange={(from) => setCustom((c) => ({ ...c, from }))} />
          <JalaliField label="تا تاریخ" min={custom.from} value={custom.to} onChange={(to) => setCustom((c) => ({ ...c, to }))} />
        </>
      )}
      <Load state={state}>
        {(data) => (
          <>
            <p className="muted">{faText(data.period)}</p>
            <div className="stats mb-3">
              {[['سهم شما', toman(data.share)], ['فروش', toman(data.gross)], ['سهم سایت', toman(data.commission)],
                ['سفارش تمام‌شده', fa(data.count)]].map(([label, value]) => (
                <div className="card p-3" key={label}><span className="small muted">{label}</span><b>{value}</b></div>
              ))}
            </div>
            {data.cancelled > 0 && <p className="small muted">{fa(data.cancelled)} سفارشِ پرداخت‌شده لغو شده است.</p>}
            <div className="mb-3"><Trend months={data.trend} title="فروش ماه به ماه" names={['فروش', 'سهم شما']} /></div>
            {data.best.length > 0 && (
              <div className="card p-3 mb-3">
                <h2 className="h6 fw-bold">پرفروش‌ها</h2>
                {data.best.map((b) => (
                  <div key={b.title} className="d-flex justify-content-between gap-2 py-1"><span>{b.title}</span><span className="text-nowrap">{fa(b.quantity)} بار</span></div>
                ))}
              </div>
            )}
            <a className="btn btn-success w-100" href={`/api/market/business/report/?${query}&export=xlsx`} download>
              <Download size={18} /> دریافت فایل اکسل
            </a>
          </>
        )}
      </Load>
    </>
  )
}
