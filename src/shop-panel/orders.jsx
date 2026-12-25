/* The shop's orders: a filtered table, like the admin panel's lists, and the page of one order. */
import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { api } from '../lib/api'
import { date, fa, faText, latin, toman } from '../lib/format'
import { useApi, useTitle } from '../lib/hooks'
import { Empty, Load, Pager } from '../components/ui'
import { dayName } from '../pages/book'
import { OrderBadge, OrderView, SellerActions } from '../pages/orders'
import { PageHead } from '../panel/head'

const STATES = [['todo', 'منتظر شما'], ['open', 'در جریان'], ['closed', 'تمام‌شده'], ['all', 'همه']]
const KINDS = [['', 'همه'], ['goods', 'محصول'], ['service', 'خدمت']]

export function OrderTable({ orders, onDone }) {
  const navigate = useNavigate()
  return (
    <div className="table-responsive">
      <table className="table table-hover stack">
        <thead><tr><th>سفارش</th><th>مشتری</th><th>موارد</th><th>روز رزرو</th><th>مبلغ</th><th>وضعیت</th><th>اقدام</th></tr></thead>
        <tbody>
          {orders.map((o) => (
            // a dialog is drawn inside its row, so only clicks on the cells themselves open the order
            <tr key={o.id} className="clickable" onClick={(e) => e.currentTarget.contains(e.target) && !e.target.closest('a, button, dialog') && navigate(`/business/orders/${o.id}`)}>
              <td data-label="سفارش"><Link to={`/business/orders/${o.id}`} className="fw-bold">{fa(o.id)}</Link><span className="small muted d-block">{date(o.created_at)}</span></td>
              <td data-label="مشتری">{o.buyer_name}{o.buyer_phone && <a className="small d-block" href={`tel:${o.buyer_phone}`}>{faText(o.buyer_phone)}</a>}</td>
              <td data-label="موارد" className="cell-wrap">{o.lines.map((l) => `${l.title} × ${fa(l.quantity)}`).join('، ')}</td>
              <td data-label="روز رزرو">{o.date ? dayName(o.date) : '—'}</td>
              <td data-label="مبلغ">{o.total === null ? '—' : toman(o.total)}</td>
              <td data-label="وضعیت"><OrderBadge order={o} /></td>
              <td data-label="اقدام"><SellerActions order={o} onDone={onDone} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function OrderList({ onChange }) {
  useTitle('سفارش‌ها')
  const [params, setParams] = useSearchParams()
  const [search, setSearch] = useState(params.get('q') || '')
  const current = params.get('state') || 'todo'
  const query = new URLSearchParams({ state: current, q: params.get('q') || '', kind: params.get('kind') || '', page: params.get('page') || 1 })
  const state = useApi(`/market/business/orders/?${query}`)
  const counts = state.data?.counts
  const set = (name, value) => {
    const next = new URLSearchParams(params)
    if (value === '') next.delete(name)
    else next.set(name, value)
    if (name !== 'page') next.delete('page')
    setParams(next, { replace: true })
  }
  const done = () => { state.reload(); onChange() }
  return (
    <>
      <PageHead section="فروش" title="سفارش‌ها و درخواست‌ها" />
      <div className="card p-3 mb-3 filters">
        <form className="d-flex gap-2" onSubmit={(e) => { e.preventDefault(); set('q', latin(search.trim())) }}>
          <input className="form-control" type="search" placeholder="شماره، نام مشتری یا کالا" aria-label="جستجو" value={search} onChange={(e) => setSearch(e.target.value)} />
          <button type="submit" className="btn btn-outline-primary">بگرد</button>
        </form>
        <div>
          <span className="small muted d-block">وضعیت</span>
          <select className="form-select" aria-label="وضعیت" value={current} onChange={(e) => set('state', e.target.value)}>
            {STATES.map(([v, text]) => <option key={v} value={v}>{text}{counts?.[v] > 0 ? ` (${fa(counts[v])})` : ''}</option>)}
          </select>
        </div>
        <div>
          <span className="small muted d-block">نوع</span>
          <select className="form-select" aria-label="نوع" value={params.get('kind') || ''} onChange={(e) => set('kind', e.target.value)}>
            {KINDS.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
          </select>
        </div>
      </div>
      <Load state={state}>
        {(data) => (
          <>
            <span className="small muted d-block mb-2">{fa(data.count)} مورد</span>
            {data.orders.length === 0 ? <Empty>{current === 'todo' && !params.get('q') ? 'کاری منتظر شما نیست.' : 'چیزی پیدا نشد.'}</Empty>
              : <div className="card p-2"><OrderTable orders={data.orders} onDone={done} /></div>}
            <Pager page={data.page} pages={data.pages} onPage={(page) => set('page', String(page))} />
          </>
        )}
      </Load>
    </>
  )
}

export function OrderDetail({ onChange }) {
  const { orderId } = useParams()
  const state = useApi(`/market/orders/${orderId}/`)
  useTitle(`سفارش ${faText(orderId)}`)
  return (
    <>
      <PageHead section="فروش" back={{ to: '/business/orders', label: 'سفارش‌ها' }} title={`سفارش ${faText(orderId)}`} />
      <div className="record">
        <Load state={state}>{(order) => <OrderView order={order} reload={() => { state.reload(); onChange() }} />}</Load>
      </div>
    </>
  )
}
