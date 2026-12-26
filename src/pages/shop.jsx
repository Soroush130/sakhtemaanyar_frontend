/* The public shop: looking through what businesses sell, without signing in. */
import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ClipboardList, LogIn, Package, Phone, Store, Wrench } from 'lucide-react'
import { fa, faText, latin } from '../lib/format'
import { useAuth } from '../lib/auth'
import { useApi, useTitle } from '../lib/hooks'
import { Empty, Field, Load, Pager } from '../components/ui'
import { Catalogue, StockNote, priceText } from './market'
import { Buy, CartBar, CartIcon } from '../components/cart'

export function ShopBar({ title }) {
  const { user } = useAuth()
  return (
    <header className="topbar">
      <div className="page topbar-row">
        <Link to="/" className="topbar-mark" aria-label="صفحه اصلی" title="صفحه اصلی"><Store size={22} /></Link>
        <div className="topbar-id"><h1>{title || '\u00a0'}</h1><small>فروشگاه و خدمات ساختمان یار</small></div>
        <CartIcon />
        {user
          ? <Link to="/orders" className="topbar-icon" aria-label="سفارش‌های من" title="سفارش‌های من"><ClipboardList size={20} /></Link>
          : <Link to="/login" className="topbar-icon" aria-label="ورود" title="ورود"><LogIn size={20} /></Link>}
      </div>
    </header>
  )
}

function Tabs({ active }) {
  return (
    <nav className="switch mb-3" aria-label="بخش‌های فروشگاه">
      <Link to="/shop" aria-current={active === 'products' ? 'page' : undefined}>محصولات و خدمات</Link>
      <Link to="/shop/stores" aria-current={active === 'stores' ? 'page' : undefined}>فروشگاه‌ها</Link>
    </nav>
  )
}

/** Filters live in the address, so a result can be shared and the back button returns to it. */
function useFilters() {
  const [params, setParams] = useSearchParams()
  const set = (changes) => {
    const next = new URLSearchParams(params)
    if (!('page' in changes)) next.delete('page')
    Object.entries(changes).forEach(([key, value]) => {
      next.delete(key)
      ;[value].flat().filter(Boolean).forEach((v) => next.append(key, v))
    })
    setParams(next, { replace: true })
  }
  return [params, set, () => setParams({}, { replace: true })]
}

const choices = (all, values) => [['', all], ...values.map((v) => [v, v])]

const Picture = ({ item }) => (item.image ? <img src={item.image} alt="" loading="lazy" />
  : <span>{item.kind === 'service' ? <Wrench size={40} /> : <Package size={40} />}</span>)

export function ProductCard({ item }) {
  return (
    <div className="card shop-card">
      <Link to={`/shop/products/${item.id}`} className="shop-card-body">
        <div className="shop-picture"><Picture item={item} /></div>
        <strong>{item.title}</strong>
        <span className="small muted">{[item.brand, item.seller.name, item.seller.city].filter(Boolean).join(' · ')}</span>
        <span className="fw-bold">{priceText(item)}</span>
        <StockNote item={item} />
      </Link>
      <Buy item={item} block />
    </div>
  )
}

export function ShopProducts() {
  useTitle('محصولات و خدمات')
  const [params, set, clear] = useFilters()
  const state = useApi(`/shop/products/?${params}`)
  const get = (key) => params.get(key) || ''
  const chosenSpecs = params.getAll('spec')
  const setSpec = (name, value) => set({ spec: chosenSpecs.filter((c) => !c.startsWith(`${name}:`)).concat(value ? [`${name}:${value}`] : []) })
  const narrowed = ['category', 'group', 'brand', 'city', 'min', 'max', 'stock', 'spec'].some((k) => params.has(k))
  return (
    <>
      <ShopBar title="محصولات و خدمات" />
      <main className="page">
        <Tabs active="products" />
        <Field aria-label="جستجو" placeholder="دنبال چه می‌گردید؟ مثلاً لامپ یا نظافت" value={get('q')} onChange={(q) => set({ q })} />
        <div className="chips mb-3" role="group" aria-label="نوع">
          {[['', 'همه'], ['product', 'محصولات'], ['service', 'خدمات']].map(([key, text]) => (
            <button type="button" key={key} aria-pressed={get('kind') === key} onClick={() => set({ kind: key, group: '', brand: '' })}>{text}</button>
          ))}
        </div>
        <Load state={state}>
          {(data) => (
            <>
              <details className="more card px-3 mb-3" open={narrowed || undefined}>
                <summary>فیلترها و مرتب‌سازی</summary>
                <div className="shop-filters">
                  <Field label="مرتب‌سازی" options={[['', 'تازه‌ترین'], ['cheap', 'ارزان‌ترین'], ['expensive', 'گران‌ترین']]} value={get('sort')} onChange={(sort) => set({ sort })} />
                  <Field label="زمینه‌ی فروشگاه" options={[['', 'همه'], ...data.categories.map(([id, name]) => [String(id), name])]} value={get('category')} onChange={(category) => set({ category, group: '', brand: '' })} />
                  <Field label="دسته" options={choices('همه', data.facets.groups)} value={get('group')} onChange={(group) => set({ group, brand: '', spec: '' })} />
                  <Field label="برند" options={choices('همه', data.facets.brands)} value={get('brand')} onChange={(brand) => set({ brand })} />
                  <Field label="شهر" options={choices('همه', data.facets.cities)} value={get('city')} onChange={(city) => set({ city })} />
                  <Field label="از قیمت (تومان)" numeric value={get('min')} onChange={(min) => set({ min: latin(min).replace(/\D/g, '') })} />
                  <Field label="تا قیمت (تومان)" numeric value={get('max')} onChange={(max) => set({ max: latin(max).replace(/\D/g, '') })} />
                  {data.facets.specs.map(([name, values]) => (
                    <Field key={name} label={name} options={choices('همه', values)} value={chosenSpecs.find((s) => s.startsWith(`${name}:`))?.slice(name.length + 1) || ''} onChange={(v) => setSpec(name, v)} />
                  ))}
                  <label className="form-check align-self-center">
                    <input type="checkbox" className="form-check-input" checked={get('stock') === '1'} onChange={(e) => set({ stock: e.target.checked ? '1' : '' })} />
                    <span className="form-check-label">فقط موجودها</span>
                  </label>
                </div>
                {!get('group') && data.facets.groups.length > 0 && <p className="small muted">با انتخاب «دسته»، ویژگی‌های همان دسته هم برای فیلتر می‌آید.</p>}
                {(narrowed || params.has('sort')) && <button type="button" className="btn btn-sm btn-outline-danger mb-3" onClick={clear}>پاک کردن فیلترها</button>}
              </details>
              <p className="small muted">{fa(data.count)} مورد</p>
              {data.products.length === 0 && <Empty>{params.toString() ? 'چیزی پیدا نشد.' : 'هنوز چیزی برای فروش ثبت نشده است.'}</Empty>}
              <div className="shop-grid">{data.products.map((i) => <ProductCard key={i.id} item={i} />)}</div>
              <Pager page={data.page} pages={data.pages} onPage={(page) => { set({ page: String(page) }); window.scrollTo(0, 0) }} />
            </>
          )}
        </Load>
        <CartBar />
      </main>
    </>
  )
}

export function ShopStores() {
  useTitle('فروشگاه‌ها')
  const [params, set] = useFilters()
  const state = useApi(`/market/sellers/?${params}`)
  const get = (key) => params.get(key) || ''
  return (
    <>
      <ShopBar title="فروشگاه‌ها" />
      <main className="page">
        <Tabs active="stores" />
        <Field aria-label="جستجو" placeholder="نام فروشگاه یا چیزی که می‌فروشد" value={get('q')} onChange={(q) => set({ q })} />
        <Load state={state}>
          {(data) => (
            <>
              <div className="shop-filters">
                <Field label="زمینه‌ی کار" options={[['', 'همه'], ...data.categories.map(([id, name]) => [String(id), name])]} value={get('category')} onChange={(category) => set({ category })} />
                <Field label="شهر" options={choices('همه', data.cities)} value={get('city')} onChange={(city) => set({ city })} />
              </div>
              {data.sellers.length === 0 && <Empty>{params.toString() ? 'چیزی پیدا نشد.' : 'هنوز فروشگاهی ثبت نشده است.'}</Empty>}
              <div className="shop-stores">
                {data.sellers.map((s) => (
                  <Link key={s.id} to={`/shop/stores/${s.id}`} className="card market-item text-decoration-none">
                    {s.logo ? <img src={s.logo} alt="" className="market-thumb" /> : <span className="market-thumb"><Store size={24} /></span>}
                    <span className="flex-grow-1">
                      <strong className="d-block">{s.name}</strong>
                      <span className="small muted d-block">{s.category} · {s.city}</span>
                      {s.about && <span className="small d-block market-about">{s.about}</span>}
                    </span>
                  </Link>
                ))}
              </div>
            </>
          )}
        </Load>
      </main>
    </>
  )
}

export function ShopStore() {
  const { businessId } = useParams()
  const [params] = useSearchParams()
  const state = useApi(`/market/sellers/${businessId}/`)
  useTitle(state.data?.seller.name || 'فروشگاه')
  return (
    <>
      <ShopBar title={state.data?.seller.name} />
      <main className="page page-narrow">
        <Tabs active="stores" />
        <Load state={state}>{(data) => <Catalogue data={data} item={Number(params.get('item'))} />}</Load>
        <CartBar />
      </main>
    </>
  )
}

export function ShopProduct() {
  const { listingId } = useParams()
  const state = useApi(`/shop/products/${listingId}/`)
  const [zoom, setZoom] = useState(false)
  useTitle(state.data?.product.title || 'محصول')
  return (
    <>
      <ShopBar title={state.data?.product.title} />
      <main className="page page-narrow">
        <Tabs active="products" />
        <Load state={state}>
          {({ product: item, seller, own }) => (
            <div className="d-grid gap-3">
              <section className="card p-3">
                <button type="button" className={`shop-picture shop-photo${zoom ? ' zoom' : ''}`} aria-label="بزرگ کردن عکس" onClick={() => setZoom(!zoom)}><Picture item={item} /></button>
                <h2 className="h5 fw-bold mt-3">{item.title}</h2>
                <span className="small muted">{[item.kind === 'service' ? 'خدمت' : 'محصول', item.group, item.brand && `برند ${item.brand}`].filter(Boolean).join(' · ')}</span>
                <span className="h5 fw-bold my-2">{priceText(item)}</span>
                <StockNote item={item} />
                {item.description && <p className="mt-2 mb-0" style={{ whiteSpace: 'pre-line' }}>{item.description}</p>}
              </section>
              {item.specs.length > 0 && (
                <section className="card p-3">
                  <h3 className="h6 fw-bold">مشخصات</h3>
                  <dl className="shop-specs">{item.specs.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{faText(value)}</dd></div>)}</dl>
                </section>
              )}
              {own ? <p className="alert alert-info mb-0">این کسب‌وکار خودتان است. <Link to="/business/catalogue" className="fw-bold">مدیریت در پنل کسب‌وکار</Link></p>
                : item.stock === 0 ? <p className="alert alert-warning mb-0">این مورد فعلاً تمام شده است.</p>
                  : <div className="buy-block"><Buy item={item} block /></div>}
              <section className="card p-3">
                <div className="small muted">فروشنده</div>
                <Link to={`/shop/stores/${seller.id}`} className="fw-bold">{seller.name}</Link>
                <span className="small muted">{seller.city}{seller.address && `، ${seller.address}`}</span>
                <a href={`tel:${seller.phone}`} className="mt-1"><Phone size={16} /> {faText(seller.phone)}</a>
              </section>
            </div>
          )}
        </Load>
        <CartBar />
      </main>
    </>
  )
}
