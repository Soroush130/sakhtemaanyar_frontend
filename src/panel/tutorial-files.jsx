/* The files and links of one guide: any number of them, added one by one and removed one by one. */
import { useState } from 'react'
import { ExternalLink, FileText, Image as ImageIcon, Link2, Play, Upload, X } from 'lucide-react'
import { api } from '../lib/api'
import { dateTime, fa } from '../lib/format'
import { useApi } from '../lib/hooks'
import { Load, useConfirm, useToast } from '../components/ui'
import { sizeText } from '../pages/learn'

const KINDS = { video: ['ویدیو', Play], pdf: ['PDF', FileText], image: ['عکس', ImageIcon], link: ['لینک ویدیو', Link2] }

export default function TutorialFiles({ id, editable }) {
  const state = useApi(`/panel/r/tutorial/${id}/files/`)
  const toast = useToast()
  const confirm = useConfirm()
  const [sending, setSending] = useState('') // what is being uploaded right now
  const [link, setLink] = useState('')
  const base = `/panel/r/tutorial/${id}/files/`

  const upload = async (files) => {
    let added = 0
    // one request each: every file has the whole size limit, and one refusal does not stop the rest
    for (const [i, file] of files.entries()) {
      setSending(`در حال بارگذاری ${fa(i + 1)} از ${fa(files.length)}: ${file.name}`)
      const body = new FormData()
      body.append('file', file)
      try {
        await api(base, { method: 'POST', body })
        added += 1
      } catch (e) {
        toast(`${file.name}: ${e.message}`, true)
      }
    }
    setSending('')
    if (added) toast(`${fa(added)} فایل اضافه شد.`)
    state.reload()
  }

  const addLink = async (event) => {
    event.preventDefault()
    try {
      toast((await api(base, { method: 'POST', body: { link } })).message)
      setLink('')
      state.reload()
    } catch (e) {
      toast(e.message, true)
    }
  }

  const remove = async (item) => {
    const sure = await confirm({ title: 'مطمئنی؟', text: `«${item.name || item.link}» برای همیشه پاک می‌شود.`, ok: 'بله، پاک شود', danger: true })
    if (!sure) return
    try {
      toast((await api(`/panel/r/tutorial/files/${item.id}/`, { method: 'DELETE' })).message)
      state.reload()
    } catch (e) {
      toast(e.message, true)
    }
  }

  return (
    <section className="card p-3">
      <h2 className="h6 fw-bold mb-3">فایل‌ها و لینک‌ها</h2>
      <Load state={state}>
        {({ items }) => (
          <ul className="file-list">
            {items.length === 0 && <li className="muted small">هنوز چیزی اضافه نشده است. تا وقتی خالی باشد، کاربران این آموزش را نمی‌بینند.</li>}
            {items.map((item) => {
              const [kind, Icon] = KINDS[item.kind]
              return (
                <li key={item.id} className="file-card">
                  <span className="file-icon"><Icon size={22} /></span>
                  <div className="file-about">
                    <strong><bdi>{item.name || item.link}</bdi></strong>
                    <small>{[kind, item.size > 0 && sizeText(item.size), item.pages > 0 && `${fa(item.pages)} صفحه`, dateTime(item.date)].filter(Boolean)
                      .map((part) => <bdi key={part}>{part}</bdi>)}</small>
                  </div>
                  <a className="btn btn-sm btn-outline-primary" href={item.file || item.link} target="_blank" rel="noreferrer"
                     aria-label={`دیدن ${item.name || item.link}`} title="دیدن"><ExternalLink size={16} /></a>
                  {editable && (
                    <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => remove(item)}
                            aria-label={`حذف ${item.name || item.link}`} title="حذف"><X size={16} /></button>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </Load>
      {editable && (
        <>
          <label className={`file-drop${sending ? ' disabled' : ''}`}>
            <Upload size={26} />
            <strong>{sending || 'افزودن فایل (می‌توانید چند تا را با هم انتخاب کنید)'}</strong>
            <small>ویدیو (MP4 یا WebM)، PDF یا عکس؛ هر کدام تا ۹۵ مگابایت</small>
            <input type="file" multiple className="visually-hidden" disabled={!!sending} aria-label="افزودن فایل"
                   accept=".mp4,.webm,.pdf,.jpg,.jpeg,.png"
                   onChange={(e) => { upload([...e.target.files]); e.target.value = '' }} />
          </label>
          <form className="d-flex gap-2 mt-3" onSubmit={addLink} noValidate>
            <input className="form-control" dir="ltr" placeholder="https://www.aparat.com/v/..." aria-label="لینک ویدیو"
                   value={link} onChange={(e) => setLink(e.target.value)} />
            <button type="submit" className="btn btn-outline-primary flex-shrink-0" disabled={!link.trim()}>افزودن لینک</button>
          </form>
        </>
      )}
    </section>
  )
}
