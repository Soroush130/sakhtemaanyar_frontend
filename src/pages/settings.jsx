/* Where residents send their money, and when they are reminded. */
import { useParams } from 'react-router-dom'
import { api } from '../lib/api'
import { latin } from '../lib/format'
import { useApi } from '../lib/hooks'
import { DayStepper, MonthDayPicker } from '../components/datepicker'
import { Field, MoneyField, Submit, useFields, useSubmit, useToast } from '../components/ui'
import { ManagerPage } from './manager'

export default function Settings() {
  const { buildingId } = useParams()
  const state = useApi(`/buildings/${buildingId}/settings/`)
  return (
    <ManagerPage title="کارت و سررسید" state={state}>
      {(data) => <SettingsForm buildingId={buildingId} data={data} />}
    </ManagerPage>
  )
}

function SettingsForm({ buildingId, data }) {
  const toast = useToast()
  const [values, bind] = useFields({
    card_number: data.card_number, card_owner: data.card_owner, card_bank: data.card_bank, sheba: data.sheba,
    charge_day: String(data.charge_day ?? ''), remind_days: String(data.remind_days),
    opening_fund: data.opening_fund ? String(Math.round(data.opening_fund)) : '',
  })
  const { submit, busy, errors } = useSubmit(async () => {
    await api(`/buildings/${buildingId}/settings/`, {
      method: 'PATCH', body: { ...values, charge_day: latin(values.charge_day), remind_days: latin(values.remind_days) },
    })
    toast('ذخیره شد.')
  })
  return (
    <form className="settings" onSubmit={submit} noValidate>
      <section className="card p-3 mb-3">
        <h2 className="h6 fw-bold">کارتی که ساکنین به آن واریز می‌کنند</h2>
        <Field label="شماره کارت" numeric maxLength={19} {...bind('card_number')} error={errors.card_number} />
        <Field label="نام صاحب کارت" {...bind('card_owner')} error={errors.card_owner} />
        <Field label="بانک" {...bind('card_bank')} />
        <Field label="شماره شبا (اختیاری)" dir="ltr" maxLength={32} placeholder="IR..." {...bind('sheba')} error={errors.sheba} />
      </section>
      <section className="card p-3 mb-3">
        <h2 className="h6 fw-bold">سررسید و یادآوری</h2>
        <MonthDayPicker label="روز سررسید شارژ در هر ماه" {...bind('charge_day')} error={errors.charge_day}
                        hint="اگر تعیین نشود، فقط هزینه‌هایی که خودشان مهلت دارند یادآوری می‌شوند." />
        <DayStepper label="چند روز قبل از مهلت یادآوری شود؟" max={15} {...bind('remind_days')} error={errors.remind_days} />
        <p className="small muted mb-0">بدهکارها قبل از مهلت و روز بعد از آن پیامک و اعلان می‌گیرند.</p>
      </section>
      <section className="card p-3 mb-3">
        <h2 className="h6 fw-bold">موجودی صندوق در شروع</h2>
        <MoneyField label="پولی که قبل از ثبت ساختمان در صندوق بود" {...bind('opening_fund')} />
        <p className="small muted mb-0">بدهی یا طلب قبلی هر واحد را از «واحدها» و دکمه‌ی «ویرایش» وارد کنید.</p>
      </section>
      <Submit busy={busy} className="btn btn-primary btn-lg w-100">ذخیره</Submit>
    </form>
  )
}
