/* The guides the admins publish, for whoever is signed in: watched or read here, or downloaded. */
import { Fragment, useState } from 'react'
import { BookOpen, Download, ExternalLink, FileText, Image as ImageIcon, Play } from 'lucide-react'
import { TopBar } from '../components/layout'
import { Empty, Load, Modal } from '../components/ui'
import { fa, faText } from '../lib/format'
import { useApi, useTitle } from '../lib/hooks'

const KINDS = {
  video: { label: 'ویدیو', Icon: Play, action: 'تماشا' },
  pdf: { label: 'راهنمای PDF', Icon: FileText, action: 'خواندن' },
  image: { label: 'عکس', Icon: ImageIcon, action: 'دیدن' },
  link: { label: 'ویدیو در سایت دیگر', Icon: ExternalLink, action: 'باز کردن' },
}
export const sizeText = (bytes) => (bytes >= 1024 * 1024 ? `${fa(Math.round(bytes / 1024 / 1024))} مگابایت` : `${fa(Math.max(1, Math.round(bytes / 1024)))} کیلوبایت`)

export default function Learn() {
  return (
    <>
      <TopBar title="آموزش" subtitle="کار با ساختمان یار" back="/buildings" />
      <main className="page page-narrow"><GuideList /></main>
    </>
  )
}

/** The guides themselves, for whichever frame they are shown in. */
export function GuideList() {
  useTitle('آموزش')
  const state = useApi('/tutorials/')
  const [open, setOpen] = useState(null) // { file, title }

  return (
    <>
      <Load state={state}>
        {({ items }) => (
          <div className="d-grid gap-3">
            {items.length === 0 && <Empty><BookOpen size={36} /><p className="mb-0 mt-2">هنوز آموزشی گذاشته نشده است.</p></Empty>}
            {items.map((guide) => <Guide key={guide.id} guide={guide} onOpen={setOpen} />)}
          </div>
        )}
      </Load>
      {open && <Viewer item={open} onClose={() => setOpen(null)} />}
    </>
  )
}

const address = (item, extra = '') => `${item.file}?v=${encodeURIComponent(item.version)}${extra}`

function Guide({ guide, onOpen }) {
  return (
    <article className="card p-3">
      <h2 className="h6 fw-bold mb-1">{guide.title}</h2>
      {guide.description && <p className="small muted mb-0">{guide.description}</p>}
      {guide.files.map((item, i) => (
        // the number tells apart several files of one guide
        <GuideFile key={item.id} item={item} title={guide.files.length > 1 ? `${guide.title} (${fa(i + 1)})` : guide.title} onOpen={onOpen} />
      ))}
    </article>
  )
}

function GuideFile({ item, title, onOpen }) {
  const { label, Icon, action } = KINDS[item.kind]
  const name = item.name ? item.name.replace(/\.[^.]+$/, '') : label
  return (
    <div className="guide">
      <span className="guide-window"><Icon size={24} /></span>
      <div className="guide-text">
        <h3><bdi>{name}</bdi></h3>
        <p className="muted small mb-0">
          {/* isolated, or the Latin "PDF" pulls the numbers after it out of order */}
          {[label, item.size > 0 && sizeText(item.size), item.pages > 0 && `${fa(item.pages)} صفحه`].filter(Boolean)
            .map((part, i) => <Fragment key={part}>{i > 0 && ' · '}<bdi>{part}</bdi></Fragment>)}
        </p>
      </div>
      <div className="guide-actions">
        {item.kind === 'link'
          ? <a className="btn btn-primary" href={item.link} target="_blank" rel="noreferrer"><Icon size={18} />{action}</a>
          : <button type="button" className="btn btn-primary" onClick={() => onOpen({ ...item, title })}><Icon size={18} />{action}</button>}
        {item.file && <a className="btn btn-outline-primary" href={address(item, '&download=1')} download><Download size={18} />دانلود</a>}
      </div>
    </div>
  )
}

function Viewer({ item, onClose }) {
  const [failed, setFailed] = useState(false)
  return (
    <Modal title={item.title} className="viewer" onClose={onClose}>
      {failed && <div className="alert alert-warning">نمایش داده نشد. فایل را دانلود کنید و باز کنید.</div>}
      {item.kind === 'video' && <video src={address(item)} controls playsInline preload="metadata" onError={() => setFailed(true)} />}
      {item.kind === 'image' && <img src={address(item)} alt={item.title} onError={() => setFailed(true)} />}
      {item.kind === 'pdf' && (item.pages === 0
        ? <div className="alert alert-warning">پیش‌نمایش ندارد. فایل را دانلود کنید.</div>
        : Array.from({ length: item.pages }, (_, i) => (
          <img key={i} loading="lazy" src={`/api/tutorials/items/${item.id}/pages/${i + 1}/?v=${encodeURIComponent(item.version)}`}
               alt={`صفحه ${faText(i + 1)}`} onError={() => setFailed(true)} />
        )))}
      <a className="btn btn-outline-primary w-100 mt-2" href={address(item, '&download=1')} download><Download size={18} />دانلود فایل</a>
    </Modal>
  )
}
