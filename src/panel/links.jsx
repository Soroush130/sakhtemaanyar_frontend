/* Tracked links: what each one brought, over a chosen period, and one link's full file. */
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Copy, Download, Pencil, Plus } from 'lucide-react'
import { date, fa, faText, latin, noon, dateTime, toman } from '../lib/format'
import { useApi, useTitle } from '../lib/hooks'
import { Badge, Empty, Field, Load, useToast } from '../components/ui'
import { PageHead } from './head'

const SECTION = 'لینک‌های رهگیری'
const PERIODS = [['7', '۷ روز'], ['30', '۳۰ روز'], ['90', '۹۰ روز'], ['all', 'همه']]

function usePeriod() {
  const [days, setDays] = useState('30')
  const [range, setRange] = useState({ from: '', to: '' })
  const custom = range.from || range.to
  const query = new URLSearchParams(custom ? range : { days }).toString()
  const picker = (
    <div className="card p-3 mb-3">
      <div className="chips mb-2" role="group" aria-label="بازه">
        {PERIODS.map(([key, text]) => (
          <button type="button" key={key} aria-pressed={!custom && days === key} onClick={() => { setRange({ from: '', to: '' }); setDays(key) }}>{text}</button>
        ))}
      </div>
      <div className="row g-2">
        {[['from', 'از تاریخ'], ['to', 'تا تاریخ']].map(([key, label]) => (
          <div className="col-6 col-md-3" key={key}>
            <Field className="" label={label} dir="ltr" placeholder="1405/10/01" value={range[key]} onChange={(v) => setRange((r) => ({ ...r, [key]: latin(v) }))} />
          </div>
        ))}
      </div>
    </div>
  )
  return { query, picker }
}

function Copyable({ url }) {
  const toast = useToast()
  const copy = () => navigator.clipboard.writeText(url).then(() => toast('لینک کپی شد.')).catch(() => toast(url))
  return (
    <span className="d-inline-flex align-items-center gap-1">
      <bdi dir="ltr" className="small text-break">{url}</bdi>
      <button type="button" className="btn btn-sm btn-outline-primary flex-shrink-0" onClick={copy} aria-label="کپی لینک"><Copy size={14} /></button>
    </span>
  )
}

const Figures = ({ totals }) => (
  <div className="stats mb-3">
    {[['بازدید', fa(totals.clicks)], ['بازدیدکننده‌ی یکتا', fa(totals.visitors)], ['ثبت‌نام', fa(totals.signups)],
      ['نرخ ثبت‌نام', `${fa(totals.rate)}٪`], ['ساختمان ثبت‌شده', fa(totals.buildings)], ['درخواست عضویت', fa(totals.joins)],
      ['سفارش پرداخت‌شده', `${fa(totals.paid_orders)} از ${fa(totals.orders)}`], ['مبلغ سفارش‌ها', toman(totals.orders_amount)],
      ['اشتراک فروخته‌شده', fa(totals.subscriptions)], ['مبلغ اشتراک‌ها', toman(totals.subscriptions_amount)],
      ['ربات و پیش‌نمایش', fa(totals.bots)]].map(([label, value]) => (
      <div className="card p-3" key={label}><span className="muted small">{label}</span><b>{value}</b></div>
    ))}
  </div>
)

function Daily({ rows }) {
  const top = Math.max(1, ...rows.map((r) => r.clicks))
  return (
    <section className="card p-3 mb-3">
      <h2 className="h6 fw-bold">بازدید هر روز</h2>
      <div className="link-bars" dir="ltr">
        {rows.map((r) => (
          <span key={r.date} title={`${date(noon(r.date))}: ${fa(r.clicks)} بازدید، ${fa(r.signups)} ثبت‌نام`}>
            <i style={{ height: `${(100 * r.clicks) / top}%` }} />
          </span>
        ))}
      </div>
      {rows.length > 0 && <div className="d-flex justify-content-between small muted" dir="ltr"><span>{date(noon(rows[0].date))}</span><span>{date(noon(rows[rows.length - 1].date))}</span></div>}
    </section>
  )
}

function Table({ title, head, rows }) {
  return (
    <section className="card p-3 mb-3">
      <h2 className="h6 fw-bold">{title}</h2>
      {rows.length === 0 ? <p className="muted small mb-0">داده‌ای نیست.</p> : (
        <div className="table-responsive">
          <table className="table stack mb-0">
            <thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead>
            <tbody>{rows.map(([key, ...cells]) => <tr key={key}>{cells.map((c, i) => <td key={head[i]} data-label={head[i]}>{c}</td>)}</tr>)}</tbody>
          </table>
        </div>
      )}
    </section>
  )
}

export function LinksReport() {
  useTitle('گزارش لینک‌ها')
  const { query, picker } = usePeriod()
  const state = useApi(`/panel/links/?${query}`)
  return (
    <>
      <PageHead section={SECTION} title="گزارش لینک‌ها" note="آخرین لینکی که هر نفر در ۳۰ روز قبل زده، امتیاز کارهایش را می‌گیرد.">
        <Link className="btn btn-primary" to="/panel/r/trackedlink/new"><Plus size={18} /> لینک تازه</Link>
        <a className="btn btn-success" href={`/api/panel/links/excel/?${query}`} download><Download size={16} /> اکسل</a>
      </PageHead>
      {picker}
      <Load state={state}>
        {(data) => (
          <>
            <Figures totals={data.totals} />
            <Daily rows={data.daily} />
            {data.links.length === 0 ? <Empty>هنوز لینکی ساخته نشده است.</Empty> : (
              <Table title="مقایسه‌ی لینک‌ها" head={['عنوان', 'لینک کوتاه', 'بازدید', 'یکتا', 'ثبت‌نام', 'نرخ', 'فروش', 'هزینه‌ی هر ثبت‌نام']}
                     rows={data.links.map((l) => [l.id,
                       <span><Link className="fw-bold" to={`/panel/links/${l.id}`}>{l.title}</Link> {!l.active && <Badge>خاموش</Badge>}<small className="d-block muted">{[l.source, l.medium, l.campaign].filter(Boolean).join(' · ')}</small></span>,
                       <Copyable url={l.short_url} />, fa(l.clicks), fa(l.visitors), fa(l.signups), `${fa(l.rate)}٪`,
                       toman(l.orders_amount + l.subscriptions_amount), l.cost_per_signup === null ? '—' : toman(l.cost_per_signup)])} />
            )}
            {[['source', 'به تفکیک منبع'], ['campaign', 'به تفکیک کمپین'], ['owner', 'به تفکیک همکار']].map(([key, title]) => (
              <Table key={key} title={title} head={['نام', 'بازدید', 'ثبت‌نام', 'ساختمان', 'فروش']}
                     rows={data.groups[key].map((g) => [g.name, g.name, fa(g.clicks), fa(g.signups), fa(g.buildings), toman(g.orders_amount + g.subscriptions_amount)])} />
            ))}
          </>
        )}
      </Load>
    </>
  )
}

export function LinkReport() {
  const { id } = useParams()
  const { query, picker } = usePeriod()
  const state = useApi(`/panel/links/${id}/?${query}`)
  const link = state.data?.link
  useTitle(link?.title || 'گزارش لینک')
  const counts = (rows) => rows.map((r) => [r.name, faText(r.name), fa(r.count)])
  return (
    <>
      <PageHead section={SECTION} back={{ to: '/panel/links', label: 'گزارش لینک‌ها' }} title={link?.title || 'گزارش لینک'}>
        <Link className="btn btn-outline-primary" to={`/panel/r/trackedlink/${id}`}><Pencil size={16} /> ویرایش</Link>
        <a className="btn btn-success" href={`/api/panel/links/excel/?link=${id}&${query}`} download><Download size={16} /> اکسل</a>
      </PageHead>
      {picker}
      <Load state={state}>
        {(data) => (
          <>
            <section className="card p-3 mb-3">
              <h2 className="h6 fw-bold">شناسنامه</h2>
              {[['لینک کوتاه (برای اشتراک با دیگران)', data.link.short_url], ['لینک شناسنامه‌دار (منبع و کمپین در آن پیداست)', data.link.url]].map(([name, url]) => (
                <p className="mb-2" key={name}><span className="d-block small muted">{name}</span><Copyable url={url} /></p>
              ))}
              <dl className="shop-specs mt-2 mb-0">
                {[['وضعیت', data.link.active ? 'فعال' : 'خاموش'], ['مقصد', <bdi dir="ltr">{data.link.target}</bdi>], ['منبع', data.link.source],
                  ['رسانه', data.link.medium], ['کمپین', data.link.campaign], ['مسئول', data.link.owner],
                  ['هزینه', data.link.cost === null ? '' : toman(data.link.cost)],
                  ['هزینه‌ی هر بازدیدکننده', data.totals.cost_per_visitor === null ? '' : toman(data.totals.cost_per_visitor)],
                  ['هزینه‌ی هر ثبت‌نام', data.totals.cost_per_signup === null ? '' : toman(data.totals.cost_per_signup)],
                  ['یادداشت', data.link.note]].filter(([, value]) => value).map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}
              </dl>
            </section>
            <Figures totals={data.totals} />
            <Daily rows={data.daily} />
            <div className="row g-3">
              {[['دستگاه', data.devices], ['سیستم‌عامل', data.systems], ['مرورگر', data.browsers], ['از کدام سایت', data.referrers]].map(([title, rows]) => (
                <div className="col-md-6" key={title}><Table title={title} head={['نام', 'بازدید']} rows={counts(rows)} /></div>
              ))}
            </div>
            <Table title="کسانی که از این لینک کاری کردند" head={['کار', 'نام', 'موبایل', 'زمان']}
                   rows={data.conversions.map((c, i) => [i, c.kind, c.name, <bdi dir="ltr">{c.phone}</bdi>, dateTime(c.date)])} />
          </>
        )}
      </Load>
    </>
  )
}
