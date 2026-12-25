/* The shop's own details and its licence: registering, and changing them later. */
import { useState } from 'react'
import { FileCheck } from 'lucide-react'
import { api } from '../lib/api'
import { faText } from '../lib/format'
import { shrink } from '../lib/image'
import { Field, Submit, useFields, useSubmit, useToast } from '../components/ui'
import { PictureField, post } from './form'

export default function ProfileForm({ data, reload }) {
  const toast = useToast()
  const b = data.business
  const [values, bind] = useFields({
    name: b?.name || '', category: b?.category || '', phone: b?.phone || '', city: b?.city || '',
    address: b?.address || '', about: b?.about || '',
  })
  const [logo, setLogo] = useState(null)
  const [license, setLicense] = useState(null)
  const { submit, busy, errors } = useSubmit(async () => {
    if (!b?.license && !license) throw new Error('عکس یا PDF مجوز کسب‌وکار را انتخاب کنید.')
    const body = await post(values, 'logo', logo)
    if (license) body.append('license', license.type.startsWith('image/') ? await shrink(license) : license)
    await api('/market/business/', { method: b ? 'PATCH' : 'POST', body })
    toast(b ? 'ذخیره شد.' : 'کسب‌وکار شما ثبت شد و پس از تأیید دیده می‌شود.')
    setLogo(null)
    setLicense(null)
    reload()
  })
  return (
    <form className="card p-3" onSubmit={submit}>
      <Field label="نام کسب‌وکار" maxLength={80} required {...bind('name')} error={errors.name} />
      <Field label="زمینه‌ی کار" required options={[['', 'انتخاب کنید'], ...data.categories]} {...bind('category')} error={errors.category} />
      <Field label="شماره تماس" numeric maxLength={20} required hint="مشتری با این شماره تماس می‌گیرد." {...bind('phone')} error={errors.phone} />
      <Field label="شهر" maxLength={60} required {...bind('city')} error={errors.city} />
      <Field label="آدرس (اختیاری)" maxLength={300} {...bind('address')} error={errors.address} />
      <Field label="معرفی کوتاه (اختیاری)" textarea maxLength={1000} {...bind('about')} error={errors.about} />
      <PictureField label="نشان یا عکس (اختیاری)" current={b?.logo} file={logo} onChange={setLogo} />
      <div className="mb-3">
        <span className="form-label d-block">مجوز کسب‌وکار {!b?.license && <span className="text-danger">(لازم است)</span>}</span>
        <label className={`btn btn-outline-primary mb-0${errors.license ? ' border-danger' : ''}`}>
          <FileCheck size={18} /> {b?.license ? 'عوض کردن مجوز' : 'انتخاب عکس یا PDF مجوز'}
          <input type="file" accept="image/jpeg,image/png,application/pdf" className="visually-hidden" onChange={(e) => setLicense(e.target.files[0] || null)} />
        </label>
        {license && <span className="small text-break ms-2">{license.name}</span>}
        {b?.license && !license && <a className="small ms-2" href={b.license} target="_blank" rel="noreferrer">دیدن مجوز فعلی</a>}
        <span className="form-text d-block">پروانه‌ی کسب یا مجوز فعالیت. فقط شما و مدیر سایت آن را می‌بینید. تا ۵ مگابایت.</span>
        {errors.license && <span className="invalid-feedback d-block">{errors.license}</span>}
      </div>
      <p className="alert alert-info">
        ثبت‌نام رایگان است. از هر فروش، {faText(data.commission_percent)} درصد سهم سایت کم می‌شود.
      </p>
      {b?.status === 'approved' && <p className="small muted">تغییر نام، دسته یا مجوز، فروشگاه را تا تأیید دوباره‌ی مدیر سایت از نمایش خارج می‌کند.</p>}
      <Submit busy={busy} className="btn btn-primary btn-lg w-100">{b ? 'ذخیره' : 'ثبت کسب‌وکار'}</Submit>
    </form>
  )
}
