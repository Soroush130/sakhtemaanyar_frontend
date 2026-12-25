/* The panel's sections and the heading every page starts with. */
import { Link } from 'react-router-dom'
import { Bell, Building2, ClipboardList, CreditCard, Package, FolderOpen, Globe, GraduationCap, Layers, Link2, MessageSquare, Paperclip, Store, Users, Wallet } from 'lucide-react'

export const SMS_SECTION = 'پیامک و کد ورود'

const ICONS = {
  'کاربران و دسترسی': Users,
  'ساختمان': Building2,
  'مالی': Wallet,
  'اشتراک': CreditCard,
  'بازار خدمات': Store,
  'فروش': ClipboardList,
  'کالا و خدمت': Package,
  'فروشگاه': Store,
  'فایل‌ها': Paperclip,
  'پیام‌رسانی': Bell,
  [SMS_SECTION]: MessageSquare,
  'آموزش': GraduationCap,
  'محتوای سایت': Globe,
  'لینک‌های رهگیری': Link2,
}

export const sectionIcon = (name) => ICONS[name] || FolderOpen

/** The menu's groups, in the server's order. The SMS page belongs to the SMS group. */
export function sectionsOf(resources, user) {
  const names = [...new Set(resources.map((r) => r.section))]
  if (user.is_superuser && !names.includes(SMS_SECTION)) names.push(SMS_SECTION)
  return names.map((name) => {
    const items = resources.filter((r) => r.section === name).map((r) => ({ to: `/panel/r/${r.key}`, title: r.title }))
    if (name === SMS_SECTION && user.is_superuser) items.unshift({ to: '/panel/sms', title: 'وضعیت و تنظیم پیامک' })
    if (resources.some((r) => r.key === 'trackedlink' && r.section === name)) items.unshift({ to: '/panel/links', title: 'گزارش لینک‌ها' })
    return { name, items }
  })
}

/** Where this page is (the section), its name, and what can be done on it. */
export function PageHead({ section, back, title, note, children }) {
  const Icon = section ? sectionIcon(section) : Layers
  return (
    <header className="page-head">
      <span className="menu-window"><Icon size={22} /></span>
      <div>
        {section && <p className="crumbs">{section}{back && <> / <Link to={back.to}>{back.label}</Link></>}</p>}
        <h1>{title}</h1>
        {note && <p className="crumbs">{note}</p>}
      </div>
      {children && <div className="page-head-actions">{children}</div>}
    </header>
  )
}
