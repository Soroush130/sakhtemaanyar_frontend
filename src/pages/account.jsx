import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { dateTime, faText } from '../lib/format'
import { useApi, useTitle } from '../lib/hooks'
import { TopBar } from '../components/layout'
import { useConfirm, Badge, Empty, Field, Load, Pager, Submit, useFields, useSubmit, useToast } from '../components/ui'

const ROLE_NAMES = { manager: 'مدیر', deputy: 'معاون', resident: 'ساکن', owner: 'مالک' }
/** "ساکن · واحد ۳": one person may have several units in a building. */
export const roleOf = (b) => `${ROLE_NAMES[b.role]}${b.unit_number != null ? ` · واحد ${faText(b.unit_number)}` : ''}`
export const homeOf = (b) => (b.role === 'manager' || b.role === 'deputy' ? `/buildings/${b.id}/manage` : `/units/${b.unit_id}`)

export function Profile() {
  useTitle('پروفایل کاربری')
  const state = useApi('/profile/')
  return (
    <>
      <TopBar title="پروفایل کاربری" back="/buildings" />
      <main className="page page-narrow">
        <Load state={state}>{(data) => <ProfileForms data={data} reload={state.reload} />}</Load>
      </main>
    </>
  )
}

function ProfileForms({ data, reload }) {
  const { setUser, logout } = useAuth()
  const toast = useToast()
  const confirm = useConfirm()
  const signOutEverywhere = async () => {
    if (!await confirm({ title: 'از همه‌ی دستگاه‌ها خارج شوید؟', text: 'همین دستگاه هم خارج می‌شود و باید دوباره با کد وارد شوید.', ok: 'بله، خارج شو', danger: true })) return
    try {
      await logout(true) // signed out, the page guard leads to the login page
    } catch (e) {
      toast(e.message, true)
    }
  }
  const [values, bind] = useFields({ first_name: data.user.first_name, last_name: data.user.last_name })

  const save = useSubmit(async () => {
    const result = await api('/profile/', { method: 'PATCH', body: values })
    setUser(result.user)
    reload()
    toast('اطلاعات ذخیره شد.')
  })
  const image = async (file) => {
    try {
      let body
      if (file) { body = new FormData(); body.append('image', file) }
      const result = await api('/profile/image/', { method: file ? 'POST' : 'DELETE', body })
      setUser(result.user)
      reload()
    } catch (e) {
      toast(e.message, true)
    }
  }
  const { user, buildings } = data

  return (
    <div className="d-grid gap-3">
      <div className="card p-3 flex-row align-items-center gap-3">
        {user.image ? <img className="avatar" src={user.image} alt="" /> : <span className="avatar">{user.first_name.slice(0, 1)}</span>}
        <div className="flex-grow-1">
          <div className="fw-bold">{user.full_name}</div>
          <div className="muted small" dir="ltr">{user.phone}</div>
        </div>
        <label className="btn btn-sm btn-outline-primary mb-0">
          تغییر عکس
          <input type="file" accept="image/*" hidden onChange={(e) => e.target.files[0] && image(e.target.files[0])} />
        </label>
        {user.image && <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => image(null)}>حذف</button>}
      </div>

      {buildings.length > 0 && (
        <div className="card p-3">
          <h2 className="h6 fw-bold">ساختمان‌های مرتبط</h2>
          {buildings.map((b) => (
            <Link key={`${b.role}-${b.unit_id || b.id}`} to={homeOf(b)} className="d-flex justify-content-between py-2 text-decoration-none">
              <span>{b.name}</span><span className="muted small">{roleOf(b)}</span>
            </Link>
          ))}
        </div>
      )}

      <form className="card p-3" onSubmit={save.submit}>
        <h2 className="h6 fw-bold">اطلاعات شخصی</h2>
        <Field label="نام" {...bind('first_name')} error={save.errors.first_name} />
        <Field label="نام خانوادگی" {...bind('last_name')} error={save.errors.last_name} />
        <Submit busy={save.busy}>ذخیره تغییرات</Submit>
      </form>
      <button type="button" className="btn btn-outline-danger" onClick={signOutEverywhere}>خروج از همه‌ی دستگاه‌ها</button>
    </div>
  )
}

export function Notifications() {
  return (
    <>
      <TopBar title="اعلان‌ها" back="/buildings" />
      <main className="page page-narrow"><NotificationList /></main>
    </>
  )
}

/** The messages themselves, for whichever frame they are shown in. */
export function NotificationList() {
  useTitle('اعلان‌ها')
  const [page, setPage] = useState(1)
  const state = useApi(`/notifications/?page=${page}`)
  const toast = useToast()
  const mark = (path) => api(path, { method: 'POST' }).then(state.reload).catch((e) => toast(e.message, true))

  return (
        <Load state={state}>
          {(data) => (data.notifications.length === 0 ? <Empty>هنوز اعلانی ندارید.</Empty> : (
            <>
              <button type="button" className="btn btn-sm btn-outline-primary mb-3" onClick={() => mark('/notifications/read-all/')}>همه را خوانده‌شده کن</button>
              {data.notifications.map((n) => (
                <article key={n.id} className={`card p-3 mb-2${n.is_read ? ' opacity-75' : ''}`}>
                  <div className="d-flex justify-content-between small muted">
                    <Badge>{n.type_label}</Badge><span>{dateTime(n.created_at)}</span>
                  </div>
                  <h2 className="h6 fw-bold mt-2 mb-1">{n.title}</h2>
                  <p className="mb-2" style={{ whiteSpace: 'pre-line' }}>{n.message}</p>
                  {n.link && <Link to={n.link} className="btn btn-sm btn-outline-primary align-self-start mb-2" onClick={() => !n.is_read && mark(`/notifications/${n.id}/read/`)}>دیدن سفارش</Link>}
                  {!n.is_read && <button type="button" className="btn btn-sm btn-primary align-self-start" onClick={() => mark(`/notifications/${n.id}/read/`)}>خوانده شد</button>}
                </article>
              ))}
              <Pager page={data.page} pages={data.pages} onPage={setPage} />
            </>
          ))}
        </Load>
  )
}
