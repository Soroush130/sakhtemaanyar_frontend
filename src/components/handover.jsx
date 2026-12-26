/* A resident moves out: their account is closed where it stands and the next one starts from zero. */
import { useState } from 'react'
import { api } from '../lib/api'
import { date, faText, toman } from '../lib/format'
import { useApi } from '../lib/hooks'
import { Chips, Field, Load, Modal, MoneyField, Submit, useConfirm, useFields, useSubmit, useToast } from './ui'

const stands = (balance) => (balance > 0 ? `${toman(balance)} بدهکار` : balance < 0 ? `${toman(-balance)} طلبکار` : 'تسویه')

function HandoverForm({ unit, balance, onDone }) {
  const toast = useToast()
  const [values, bind] = useFields({ received: '', remainder: 'keep', name: '', phone: '', residents: String(unit.residents) })
  const { submit, busy, errors } = useSubmit(async () => {
    await api(`/units/${unit.id}/handover/`, { method: 'POST', body: values })
    toast('واحد تحویل شد.')
    onDone()
  })
  return (
    <form onSubmit={submit}>
      <p>حساب <b>{unit.resident}</b> امروز: <b>{stands(balance)}</b></p>
      {balance !== 0 && (
        <MoneyField label={balance > 0 ? 'الان چقدر از او گرفتید؟ (اختیاری)' : 'الان چقدر به او پس دادید؟ (اختیاری)'}
                    {...bind('received')} error={errors.received} />
      )}
      {balance !== 0 && unit.has_owner && (
        <Chips label="باقی‌مانده" options={[['keep', 'به نام ساکن قبلی بماند'], ['owner', 'به حساب مالک برود']]} {...bind('remainder')} />
      )}
      {errors.remainder && <p className="text-danger small">{errors.remainder}</p>}
      <p className="small muted">ساکن جدید (اگر هنوز معلوم نیست، خالی بگذارید)</p>
      <Field label="نام ساکن جدید" maxLength={100} {...bind('name')} />
      <Field label="موبایل ساکن جدید" numeric maxLength={13} placeholder="09123456789" {...bind('phone')} error={errors.phone} />
      <Field label="تعداد نفرات" numeric {...bind('residents')} error={errors.residents} />
      <p className="small muted">
        ساکن جدید از صفر شروع می‌کند. هزینه‌هایی که تا امروز ثبت شده برای ساکن قبلی می‌ماند، پس واحد را روز جابه‌جایی تحویل دهید.
        این کار برگشت ندارد.
      </p>
      <Submit busy={busy}>تحویل واحد</Submit>
    </form>
  )
}

/** A former resident whose account is still open. */
function Past({ unitId, item, onSettled }) {
  const toast = useToast()
  const confirm = useConfirm()
  const [amount, setAmount] = useState('')
  const owing = item.balance > 0
  const settle = async () => {
    if (!await confirm({ title: owing ? 'دریافت بدهی ثبت شود؟' : 'بازگرداندن طلب ثبت شود؟', ok: 'بله، ثبت کن',
      text: `${item.name} · ${toman(Number(amount))}` })) return
    try {
      await api(`/units/${unitId}/handover/${item.id}/settle/`, { method: 'POST', body: { amount } })
      toast('ثبت شد.')
      setAmount('')
      onSettled()
    } catch (e) {
      toast(e.message, true)
    }
  }
  return (
    <li className="border-top py-2">
      <b>{item.name}</b> <span className="muted small">تحویل {faText(date(item.date))}</span>
      <span className="d-block small">{item.to_owner ? 'مانده به حساب مالک رفت' : stands(item.balance)}</span>
      {!item.to_owner && item.balance !== 0 && (
        <div className="d-flex gap-2 align-items-end">
          <MoneyField label={owing ? 'مبلغ دریافتی' : 'مبلغ پس‌داده‌شده'} value={amount} onChange={setAmount} />
          <button type="button" className="btn btn-outline-primary mb-3" disabled={!amount} onClick={settle}>ثبت</button>
        </div>
      )}
    </li>
  )
}

export function Handover({ unit, onDone, onChanged }) {
  const state = useApi(`/units/${unit.id}/handover/`)
  const [open, setOpen] = useState(false)
  const leaving = !unit.is_manager && (unit.linked || unit.name || unit.phone)
  return (
    <Load state={state}>
      {(data) => (
        <>
          {leaving && (
            <button type="button" className="btn btn-outline-primary w-100 mt-2" onClick={() => setOpen(true)}>تسویه و تحویل واحد</button>
          )}
          {data.past.length > 0 && (
            <section className="mt-3">
              <h3 className="h6">ساکنان قبلی</h3>
              <ul className="list-unstyled mb-0">
                {data.past.map((item) => (
                  <Past key={item.id} unitId={unit.id} item={item} onSettled={() => { state.reload(); onChanged() }} />
                ))}
              </ul>
            </section>
          )}
          {open && (
            <Modal title={`تحویل واحد ${faText(unit.number)}`} onClose={() => setOpen(false)}>
              <HandoverForm unit={unit} balance={data.balance} onDone={onDone} />
            </Modal>
          )}
        </>
      )}
    </Load>
  )
}
