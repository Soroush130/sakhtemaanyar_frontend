import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { BarChart3, Bell, CreditCard, FileText, GraduationCap, PieChart, PlayCircle, ShieldCheck, Users } from 'lucide-react'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { fa, faText, jalali } from '../lib/format'
import { useApi, useTitle } from '../lib/hooks'
import HeroBuilding from '../components/HeroBuilding'
import { ProductCard } from './shop'
import { Field, Modal, Submit, useFields, useSubmit, useToast } from '../components/ui'
import '../styles/landing.css'

const ICONS = { chart: BarChart3, payment: CreditCard, users: Users, bell: Bell, share: PieChart, security: ShieldCheck }
const SECTIONS = [['features', 'ویژگی‌ها'], ['how-it-works', 'نحوه کار'], ['learn', 'آموزش'], ['testimonials', 'نظرات'], ['contact', 'تماس']]

export default function Landing() {
  useTitle('')
  const { user } = useAuth()
  const { data } = useApi('/public/landing/')
  const [menu, setMenu] = useState(false)
  const [modal, setModal] = useState(null)
  const [shop, setShop] = useState(false)
  const latest = useApi('/shop/products/').data?.products.slice(0, 4)
  // "/#contact" from another page: the sections are only there once the content has arrived
  useEffect(() => {
    if (data && window.location.hash) document.getElementById(window.location.hash.slice(1))?.scrollIntoView()
  }, [data])
  const site = data?.site || {}

  return (
    <div className="landing">
      <nav className="navbar navbar-expand-lg sticky-top">
        <div className="container">
          <Link className="navbar-brand brand" to="/"><img src="/brand/mark-on-dark.svg" alt="" />ساختمون یار</Link>
          <button type="button" className="navbar-toggler" aria-label="منو" aria-expanded={menu} onClick={() => setMenu(!menu)}>
            <span className="navbar-toggler-icon" />
          </button>
          <div className={`collapse navbar-collapse${menu ? ' show' : ''}`}>
            <ul className="navbar-nav me-auto">
              <li className="nav-item dropdown" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setShop(false)}>
                <button type="button" className="nav-link dropdown-toggle btn btn-link" aria-expanded={shop} onClick={() => setShop(!shop)}>فروشگاه و خدمات</button>
                <ul className={`dropdown-menu${shop ? ' show' : ''}`}>
                  <li><Link className="dropdown-item" to="/shop/stores">فروشگاه‌ها</Link></li>
                  <li><Link className="dropdown-item" to="/shop">محصولات و خدمات</Link></li>
                </ul>
              </li>
              {SECTIONS.map(([id, label]) => <li key={id} className="nav-item"><a className="nav-link" href={`#${id}`} onClick={() => setMenu(false)}>{label}</a></li>)}
              <li className="nav-item"><a className="nav-link" href="/about.html">درباره ما</a></li>
            </ul>
            <div className="d-flex gap-2 py-2">
              {user ? <Link className="btn btn-teal-solid" to="/buildings">داشبورد</Link> : (
                <>
                  <Link className="btn btn-teal-solid" to="/login">ورود / ثبت‌نام</Link>
                </>
              )}
            </div>
          </div>
        </div>
      </nav>

      <section className="hero">
        <div className="container">
          <div className="row align-items-end gx-lg-5 gy-4">
            <div className="col-lg-7 hero-copy">
              <h1>خانه‌ای که حسابش روشن است، گرم‌تر است</h1>
              <p className="lead">شارژ، هزینه‌ها و درخواست تعمیر همه واحدها در یک جا، تا هیچ همسایه‌ای بی‌خبر نماند.</p>
              <Link className="btn btn-teal-solid btn-lg" to={user ? '/buildings' : '/login'}>ساختمانم را ثبت می‌کنم</Link>
              {data && (
                <dl className="hero-stats">
                  {[['ساختمان فعال', data.stats.buildings], ['واحد مسکونی', data.stats.units], ['کاربر', data.stats.users]].map(([label, value]) => (
                    <div key={label}><dt>{label}</dt><dd>{fa(value)}</dd></div>
                  ))}
                </dl>
              )}
            </div>
            <div className="col-lg-5">
              <HeroBuilding />
            </div>
          </div>
        </div>
      </section>

      {latest?.length > 0 && (
        <section id="shop" className="py-5">
          <div className="container">
            <h2 className="section-title text-center mb-4">تازه‌های فروشگاه و خدمات</h2>
            <div className="shop-grid">{latest.map((i) => <ProductCard key={i.id} item={i} />)}</div>
            <div className="text-center mt-4">
              <Link className="btn btn-teal-solid me-2" to="/shop">همه‌ی محصولات</Link>
              <Link className="btn btn-outline-teal" to="/shop/stores">فروشگاه‌ها</Link>
            </div>
          </div>
        </section>
      )}

      <section id="features" className="py-5">
        <div className="container">
          <h2 className="section-title text-center mb-4">چرا ساختمون یار؟</h2>
          <div className="row g-4">
            {data?.features.map((f) => {
              const Icon = ICONS[f.icon_name] || BarChart3
              return (
                <div className="col-md-4" key={f.id}>
                  <div className="feature-card">
                    <div className="feature-icon"><Icon size={32} /></div>
                    <h3>{f.title}</h3>
                    <p>{f.description}</p>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      <section id="how-it-works" className="py-5">
        <div className="container" style={{ maxWidth: 760 }}>
          <h2 className="section-title text-center mb-4">چگونه کار می‌کند؟</h2>
          {data?.steps.map((s) => (
            <div className="step-card" key={s.id}>
              <div className="step-number">{faText(s.order)}</div>
              <div className="step-content"><h4>{s.title}</h4><p>{s.description}</p></div>
            </div>
          ))}
        </div>
      </section>

      <section id="learn" className="py-5">
        <div className="container">
          <div className="learn-band">
            <span className="learn-window"><GraduationCap size={40} /></span>
            <div>
              <h2 className="section-title">آموزش کار با ساختمون یار</h2>
              <p>راهنمای تصویری و ویدیویی برای مدیران و ساکنین؛ وارد سامانه شوید، ببینید و اگر خواستید دانلود کنید.</p>
              <ul>
                <li><PlayCircle size={18} /> ویدیوهای کوتاه آموزشی</li>
                <li><FileText size={18} /> راهنمای PDF با عکس صفحه‌ها</li>
              </ul>
              <Link className="btn btn-teal-solid" to="/learn">دیدن آموزش‌ها</Link>
            </div>
          </div>
        </div>
      </section>

      <section id="testimonials" className="py-5">
        <div className="container text-center">
          <h2 className="section-title mb-4">آنچه کاربران می‌گویند</h2>
          <div className="row g-4 text-start justify-content-center">
            {data?.testimonials.map((t) => (
              <div className="col-md-4" key={t.id}>
                <div className="testimonial-card">
                  <div className="star-rating" aria-label={`${t.rating} از ۵`}>{'★'.repeat(t.rating)}{'☆'.repeat(5 - t.rating)}</div>
                  <p>«{t.text}»</p>
                  <div className="testimonial-author">
                    <div className="testimonial-avatar">{t.name.slice(0, 1)}</div>
                    <div><strong>{t.name}</strong><br /><small>{t.role || 'کاربر'}</small></div>
                  </div>
                </div>
              </div>
            ))}
          </div>
          <button type="button" className="btn btn-outline-teal mt-4" onClick={() => setModal('testimonial')}>ثبت نظر جدید</button>
        </div>
      </section>

      <div className="cta-outer">
        <div className="container">
          <div className="cta-section text-center">
            <h3 className="fw-bold">آماده شروع هستید؟</h3>
            <p>همین امروز ساختمان خود را هوشمند مدیریت کنید.</p>
            <Link className="btn btn-cta" to="/login">ثبت‌نام رایگان</Link>
          </div>
        </div>
      </div>

      <footer className="footer" id="contact">
        <div className="container">
          <div className="row g-4">
            <div className="col-md-5">
              <div className="footer-logo brand"><img src="/brand/mark-on-dark.svg" alt="" />ساختمون یار</div>
              <p>پلتفرم جامع مدیریت ساختمان، ارتباط شفاف بین مدیر و ساکنین.</p>
              <div className="d-flex gap-3">
                {[['instagram_url', 'اینستاگرام'], ['telegram_url', 'تلگرام'], ['linkedin_url', 'لینکدین']].map(([key, label]) =>
                  site[key] && <a key={key} href={site[key]} target="_blank" rel="noreferrer">{label}</a>)}
              </div>
              {/* Enamad trust seal. It checks the Referer, so keep referrerPolicy="origin" and no rel="noreferrer". */}
              <a className="enamad-seal" referrerPolicy="origin" target="_blank" href="https://trustseal.enamad.ir/?id=9461382&Code=Ytn5f6xrQMoUqBEKIqGYlg9XnpsG6gRy">
                <img referrerPolicy="origin" src="https://trustseal.enamad.ir/logo.aspx?id=9461382&Code=Ytn5f6xrQMoUqBEKIqGYlg9XnpsG6gRy" alt="نماد اعتماد الکترونیکی" code="Ytn5f6xrQMoUqBEKIqGYlg9XnpsG6gRy" />
              </a>
            </div>
            <div className="col-md-3">
              <h6>ارتباط با ما</h6>
              <button type="button" className="btn btn-outline-teal" onClick={() => setModal('contact')}>ارسال پیام</button>
            </div>
            <div className="col-md-4">
              <h6>تماس با ما</h6>
              <p className="mb-1" dir="ltr" style={{ textAlign: 'right' }}>{faText(site.phone_number || '---')}</p>
              <p className="mb-1">{site.email}</p>
              <p className="mb-1">{site.address}</p>
            </div>
          </div>
          <hr className="footer-divider" />
          <p className="text-center mb-2 d-flex justify-content-center gap-3">
            <a href="/about.html">درباره ما</a><Link to="/terms">قوانین استفاده</Link><Link to="/privacy">حریم خصوصی</Link>
          </p>
          <p className="text-center mb-0">© {faText(jalali().year)} ساختمون یار — تمامی حقوق محفوظ است.</p>
        </div>
      </footer>

      {modal === 'contact' && <ContactModal onClose={() => setModal(null)} />}
      {modal === 'testimonial' && <TestimonialModal onClose={() => setModal(null)} />}
    </div>
  )
}

function ContactModal({ onClose }) {
  const toast = useToast()
  const [values, bind] = useFields({ name: '', email: '', phone: '', message: '' })
  const { submit, busy } = useSubmit(async () => {
    const data = await api('/public/contact/', { method: 'POST', body: values })
    toast(data.message)
    onClose()
  })
  return (
    <Modal title="ارسال پیام" onClose={onClose}>
      <form onSubmit={submit}>
        <Field label="نام کامل" required {...bind('name')} />
        <Field label="ایمیل" type="email" dir="ltr" required {...bind('email')} />
        <Field label="شماره تماس (اختیاری)" numeric {...bind('phone')} />
        <Field label="متن پیام" textarea required {...bind('message')} />
        <Submit busy={busy}>ارسال پیام</Submit>
      </form>
    </Modal>
  )
}

function TestimonialModal({ onClose }) {
  const toast = useToast()
  const [values, bind] = useFields({ name: '', email: '', rating: '5', text: '' })
  const { submit, busy, errors } = useSubmit(async () => {
    const data = await api('/public/testimonials/', { method: 'POST', body: values })
    toast(data.message)
    onClose()
  })
  const ratings = [['5', '۵ ستاره – عالی'], ['4', '۴ ستاره – خوب'], ['3', '۳ ستاره – متوسط'], ['2', '۲ ستاره – ضعیف'], ['1', '۱ ستاره – خیلی ضعیف']]
  return (
    <Modal title="ثبت نظر شما" onClose={onClose}>
      <form onSubmit={submit}>
        <Field label="نام کامل" required {...bind('name')} error={errors.name} />
        <Field label="ایمیل" type="email" dir="ltr" required {...bind('email')} error={errors.email} />
        <Field label="امتیاز" options={ratings} {...bind('rating')} />
        <Field label="نظر شما (حداقل ۱۰ حرف)" textarea required {...bind('text')} error={errors.text} />
        <Submit busy={busy}>ارسال نظر</Submit>
      </form>
    </Modal>
  )
}
