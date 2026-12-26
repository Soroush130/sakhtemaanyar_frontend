/* Where residents send their money, and when they are reminded. */
import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { api } from '../lib/api'
import { date, faText, jalali, latin, MONTHS, noon } from '../lib/format'
import { useApi } from '../lib/hooks'
import { DayStepper, MonthDayPicker } from '../components/datepicker'
import { Chips, Field, MoneyField, Submit, useFields, useSubmit, useToast } from '../components/ui'
import Team from '../components/team'
import { has, PlanNote } from '../components/plan'
import { ManagerPage } from './manager'

export default function Settings() {
  const { buildingId } = useParams()
  const state = useApi(`/buildings/${buildingId}/settings/`)
  return (
    <ManagerPage title="کارت و شارژ" state={state}>
      {(data) => (
        <>
          <SettingsForm buildingId={buildingId} data={data} />
          <Team buildingId={buildingId} />
        </>
      )}
    </ManagerPage>
  )
}

const PERIODS = [['1', 'ماهانه'], ['2', '۲ ماهه'], ['3', '۳ ماهه'], ['4', '۴ ماهه'], ['6', '۶ ماهه'], ['12', 'سالانه']]

/** This month and the eleven after it, as [«1405-07», «مهر ۱۴۰۵»]. */
function comingMonths() {
  const now = jalali()
  return Array.from({ length: 12 }, (_, i) => {
    const year = now.year + Math.floor((now.month - 1 + i) / 12)
    const month = (now.month - 1 + i) % 12 + 1
    return [`${year}-${String(month).padStart(2, '0')}`, `${MONTHS[month - 1]} ${faText(year)}`]
  })
}

function SettingsForm({ buildingId, data }) {
  const toast = useToast()
  const [values, bind] = useFields({
    card_number: data.card_number, card_owner: data.card_owner, card_bank: data.card_bank, sheba: data.sheba,
    charge_day: String(data.charge_day ?? ''), remind_days: String(data.remind_days),
    opening_fund: data.opening_fund ? String(Math.round(data.opening_fund)) : '',
    auto_charge_amount: data.auto_charge_amount ? String(Math.round(data.auto_charge_amount)) : '',
    auto_charge_day: String(data.auto_charge_day ?? ''),
    auto_charge_months: String(data.auto_charge_months || 1), auto_charge_month: '',
  })
  const [next, setNext] = useState(data.auto_charge_next)
  const { submit, busy, errors } = useSubmit(async () => {
    const saved = await api(`/buildings/${buildingId}/settings/`, {
      method: 'PATCH', body: { ...values, charge_day: latin(values.charge_day), remind_days: latin(values.remind_days),
        auto_charge_day: latin(values.auto_charge_day) },
    })
    setNext(saved.auto_charge_next)
    values.auto_charge_month = '' // chosen once: the next save must not move the date again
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
        <MonthDayPicker label="مهلت پرداخت هزینه‌ها: چه روزی از ماه؟" {...bind('charge_day')} error={errors.charge_day}
                        hint="اگر تعیین نشود، فقط هزینه‌هایی که خودشان مهلت دارند یادآوری می‌شوند." />
        <DayStepper label="چند روز قبل از مهلت یادآوری شود؟" max={15} {...bind('remind_days')} error={errors.remind_days} />
        <p className="small muted mb-0">بدهکارها قبل از مهلت و روز بعد از آن {has(data.building, 'sms') ? 'پیامک و اعلان' : 'اعلان داخل سایت (پیامک در پلن این ساختمان نیست)'} می‌گیرند.</p>
      </section>
      <section className="card p-3 mb-3">
        <h2 className="h6 fw-bold">شارژ دوره‌ای خودکار</h2>
        {!has(data.building, 'auto_charge') && (
          <PlanNote>{data.auto_charge_amount ? 'شارژ خودکار در پلن این ساختمان فعال نیست و فعلاً ثبت نمی‌شود.' : 'شارژ خودکار در پلن این ساختمان فعال نیست.'}</PlanNote>
        )}
        {(has(data.building, 'auto_charge') || data.auto_charge_amount > 0) && <>
        <p className="small muted">یک بار تعیین کنید تا اول هر دوره خودش ثبت شود. واحد با ضریب ۲ دو برابر می‌دهد. برای خاموش کردن، مبلغ را خالی بگذارید.</p>
        <Chips label="شارژ هر چند وقت یک‌بار است؟" options={PERIODS} {...bind('auto_charge_months')} />
        {errors.auto_charge_months && <p className="small text-danger">{errors.auto_charge_months}</p>}
        <MoneyField label="شارژ هر واحد برای هر دوره" {...bind('auto_charge_amount')} />
        {errors.auto_charge_amount && <p className="small text-danger">{errors.auto_charge_amount}</p>}
        <MonthDayPicker label="روز ثبت شارژ" clear="انتخاب نشده" {...bind('auto_charge_day')} error={errors.auto_charge_day} />
        <Field label="ثبت بعدی در چه ماهی باشد؟" options={[['', next ? 'همان که هست' : 'نزدیک‌ترین ماه'], ...comingMonths()]}
               {...bind('auto_charge_month')} error={errors.auto_charge_month} />
        {next && has(data.building, 'auto_charge') && <p className="small fw-bold mb-0">ثبت بعدی: {date(noon(next))}</p>}
        </>}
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
