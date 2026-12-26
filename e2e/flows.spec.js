import { expect, test } from '@playwright/test'

const USER = { id: 1, phone: '09120000000', first_name: 'سارا', last_name: 'آزمون', full_name: 'سارا آزمون' }

/** Answers every API call from `routes` ("METHOD /path" → body or function); the rest get {}. */
async function fakeApi(page, routes) {
  const calls = []
  await page.route((url) => url.pathname.startsWith('/api/'), async (route) => {
    const request = route.request()
    const key = `${request.method()} ${new URL(request.url()).pathname.slice(4)}`
    calls.push(key)
    const found = routes[key]
    const body = typeof found === 'function' ? found(request) : found
    await route.fulfill({ json: body ?? {} })
  })
  return calls
}

const signedIn = { 'GET /auth/me/': { user: USER, vapid_public_key: '' } }

test('signing in: mobile number, then the code', async ({ page }) => {
  let user = null
  await fakeApi(page, {
    'GET /auth/me/': () => ({ user, vapid_public_key: '' }),
    'POST /auth/otp/send/': { phone: USER.phone, length: 5, resend_in: 60 },
    'POST /auth/otp/verify/': () => { user = USER; return { status: 'signed_in', user } },
    'GET /buildings/mine/': { buildings: [], requests: [] },
  })
  await page.goto('/login')
  await page.getByLabel('شماره موبایل').fill(USER.phone)
  await page.getByRole('button', { name: 'دریافت کد' }).click()
  await page.getByLabel('کد ورود').fill('12345')
  await expect(page).toHaveURL(/\/buildings/)
})

const unit = {
  unit: { id: 7, number: 3, floor: 1, is_manager: false }, building: { id: 1, name: 'برج', locked: false, features: [] },
  total: { owed: 500000, credit: 0, expense: 500000 }, due: { overdue: 0, next: null }, pending: 0, role: 'resident',
  payments: [], costs: [], card: null,
}

test('a payment needs a receipt or a tracking number', async ({ page }) => {
  const calls = await fakeApi(page, {
    ...signedIn,
    'GET /units/7/dashboard/': unit,
    'POST /units/7/payments/': { id: 1, message: 'ثبت شد' },
  })
  await page.goto('/units/7/pay')
  const submit = page.getByRole('button', { name: 'واریز کردم، ثبت شود' })
  await submit.click()
  await expect(page.getByRole('alert')).toContainText('شماره پیگیری')
  expect(calls).not.toContain('POST /units/7/payments/')
  await page.getByLabel('شماره پیگیری').fill('123456')
  await submit.click()
  await expect(page.getByRole('heading', { name: 'ثبت شد' })).toBeVisible()
})

const order = {
  id: 5, kind: 'service', side: 'buyer', status: 'done', status_label: 'انجام شد', actions: [], online: true,
  total: 900000, deposit: 200000, paid: 200000, due: { stage: 'balance', amount: 700000 }, date: null,
  lines: [{ title: 'نظافت', quantity: 1, unit: '', price: 900000 }], place: 'تهران', note: '', reason: '', refunds: [],
  business: { id: 2, name: 'پاک‌سازان', phone: '' }, commission_percent: 10,
}

test('giving up on the balance is not reported as a payment', async ({ page }) => {
  await fakeApi(page, { ...signedIn, 'GET /market/orders/5/': order })
  await page.goto('/orders/5?back=failed')
  await expect(page.getByText('پرداختی ثبت نشده است')).toBeVisible()
  await expect(page.getByText('پرداخت انجام شد')).toHaveCount(0)
})

test('ordering from the cart goes to the bank', async ({ page }) => {
  const calls = await fakeApi(page, {
    ...signedIn,
    'GET /shop/cart/': { online: true, places: [], items: [{ id: 9, title: 'لامپ', price: 50000, stock: 5, unit: '', image: null, own: false, seller: { id: 2, name: 'نور' } }] },
    'POST /market/orders/': { id: 11 },
    'POST /market/orders/11/pay/': { url: '/orders/11?back=paid' },
    'GET /market/orders/11/': { ...order, id: 11, kind: 'goods', status: 'paid', due: null },
  })
  await page.addInitScript(() => localStorage.setItem('sy-cart', '{"9":2}'))
  await page.goto('/cart')
  await page.getByLabel('شهر', { exact: true }).fill('تهران')
  await page.getByLabel('نشانی کامل').fill('خیابان آزادی، پلاک ۱')
  await page.getByRole('button', { name: /ثبت و پرداخت/ }).click()
  await expect(page).toHaveURL(/\/orders\/11/)
  expect(calls).toContain('POST /market/orders/11/pay/')
})

test('a resident can leave a unit that is not theirs', async ({ page }) => {
  const calls = await fakeApi(page, {
    ...signedIn,
    'GET /units/7/dashboard/': unit,
    'POST /units/7/leave/': { message: 'از این واحد خارج شدید.' },
    'GET /buildings/mine/': { buildings: [], requests: [] },
  })
  await page.goto('/units/7')
  await page.getByRole('button', { name: /خروج از واحد/ }).click()
  await page.getByRole('button', { name: 'بله، خارج شوم' }).click()
  await expect(page).toHaveURL(/\/buildings\?all=1/)
  expect(calls).toContain('POST /units/7/leave/')
})

test('signing out of every device', async ({ page }) => {
  let user = USER, sent
  await fakeApi(page, {
    'GET /auth/me/': () => ({ user, vapid_public_key: '' }),
    'GET /profile/': { user: USER, buildings: [] },
    'POST /auth/logout/': (request) => { sent = request.postDataJSON(); user = null; return {} },
  })
  await page.goto('/profile')
  await page.evaluate(() => localStorage.setItem('sy-cart', '{"5":2}'))
  await page.getByRole('button', { name: 'خروج از همه‌ی دستگاه‌ها' }).click()
  await page.getByRole('button', { name: 'بله، خارج شو' }).click()
  await expect(page).toHaveURL(/\/login/)
  expect(sent).toEqual({ everywhere: true })
  expect(await page.evaluate(() => localStorage.getItem('sy-cart'))).toBe('{}') // nothing left for the next person
})

test('the manager writes to the whole building', async ({ page }) => {
  let body = null
  await fakeApi(page, {
    ...signedIn,
    'GET /buildings/1/announcements/': { building: unit.building, sms: 'ok', announcements: [], page: 1, pages: 1 },
    'POST /buildings/1/announcements/': (request) => {
      body = request.postDataJSON()
      return { id: 1, recipients: 8, sms_wanted: true, sms_queued: 8 }
    },
  })
  await page.goto('/buildings/1/announcements?new')
  await page.getByRole('textbox', { name: 'موضوع' }).fill('قطع آب')
  await page.getByRole('textbox', { name: 'متن پیام' }).fill('فردا آب قطع است.')
  await page.getByRole('button', { name: 'ارسال پیام' }).click()
  await expect(page.getByText('پیام برای ۸ نفر فرستاده شد')).toBeVisible()
  expect(body).toEqual({ title: 'قطع آب', message: 'فردا آب قطع است.', send_sms: true })
})

test('the site admin reads what a tracked link brought', async ({ page }) => {
  const figures = { clicks: 12, visitors: 9, signups: 3, rate: 33.3, buildings: 1, joins: 0, orders: 2, paid_orders: 1,
    orders_amount: 500000, subscriptions: 0, subscriptions_amount: 0, bots: 4, cost_per_visitor: 1000, cost_per_signup: 3000 }
  const link = { id: 1, title: 'استوری بهار', url: 'https://sakhtemaanyar.ir/r/abc234?utm_source=instagram', short_url: 'https://sakhtemaanyar.ir/r/abc234', target: '/shop', source: 'instagram',
    medium: 'story', campaign: 'بهار', owner: '', note: '', cost: 9000, active: true }
  const daily = [{ date: '2026-12-24', clicks: 4, signups: 1 }, { date: '2026-12-25', clicks: 8, signups: 2 }]
  await fakeApi(page, {
    ...signedIn,
    'GET /panel/me/': { user: { ...USER, is_superuser: true } },
    'GET /panel/schema/': { resources: [{ key: 'trackedlink', title: 'لینک‌های رهگیری', section: 'لینک‌های رهگیری', columns: [], filters: [], actions: [] }] },
    'GET /panel/links/': { totals: figures, daily, links: [{ ...link, ...figures }], groups: { source: [{ name: 'instagram', ...figures }], campaign: [], owner: [] } },
    'GET /panel/links/1/': { link, totals: figures, daily, devices: [{ name: 'موبایل', count: 9 }], systems: [], browsers: [], referrers: [],
      conversions: [{ kind: 'ثبت‌نام', name: 'علی رضایی', phone: '09120000001', date: '2026-12-25T10:00:00+03:30' }] },
  })
  await page.goto('/panel/links')
  await page.getByRole('link', { name: 'استوری بهار' }).click()
  await expect(page.getByText('علی رضایی')).toBeVisible()
  await expect(page.getByRole('link', { name: 'اکسل' })).toHaveAttribute('href', '/api/panel/links/excel/?link=1&days=30')
})

test('a guide holds several files and removing one asks first', async ({ page }) => {
  let deleted = false
  const item = { id: 7, kind: 'pdf', name: 'راهنمای مدیر.pdf', size: 3000000, pages: 12, link: '', file: '/api/tutorials/items/7/file/', date: '2026-12-25T10:00:00+03:30' }
  await fakeApi(page, {
    ...signedIn,
    'GET /panel/me/': { user: { ...USER, is_superuser: true } },
    'GET /panel/schema/': { resources: [{ key: 'tutorial', title: 'آموزش‌ها', section: 'آموزش', columns: [], filters: [], actions: [] }] },
    'GET /panel/r/tutorial/3/': { id: 3, title: 'آموزش‌ها', label: 'پنل کسب و کار', fields: [], values: {}, links: {}, files: {}, readonly: [], related: [], can_change: true, can_delete: true },
    'GET /panel/r/tutorial/3/files/': { items: [item] },
    'DELETE /panel/r/tutorial/files/7/': () => { deleted = true; return { message: 'حذف شد.' } },
  })
  await page.goto('/panel/r/tutorial/3')
  await expect(page.getByText('راهنمای مدیر.pdf')).toBeVisible()
  await page.getByRole('button', { name: 'حذف راهنمای مدیر.pdf' }).click()
  await page.getByRole('button', { name: 'انصراف' }).click()
  expect(deleted).toBe(false)
  await page.getByRole('button', { name: 'حذف راهنمای مدیر.pdf' }).click()
  await page.getByRole('button', { name: 'بله، پاک شود' }).click()
  await expect.poll(() => deleted).toBe(true)
})

test('a business owner gets one tab to a panel of its own', async ({ page }) => {
  await fakeApi(page, {
    ...signedIn,
    'GET /notifications/unread-count/': { count: 0, building: false, shop: { name: 'فروشگاه نمونه', todo: 2 } },
    'GET /buildings/mine/': { buildings: [], requests: [] },
    'GET /market/business/': { business: { id: 1, name: 'فروشگاه نمونه', status: 'approved', status_reason: '' } },
    'GET /tutorials/': { items: [] },
  })
  await page.goto('/buildings?all=1')
  await page.getByRole('link', { name: 'پنل کسب‌وکار' }).first().click()
  await expect(page).toHaveURL(/\/business$/)
  await page.goto('/business/learn')
  await expect(page.getByText('هنوز آموزشی گذاشته نشده است.')).toBeVisible()
  await expect(page).toHaveURL(/\/business\/learn$/)
  await expect(page.getByRole('link', { name: 'پنل ساختمان' })).toHaveCount(0)
})

test('the landing page leads to the business panel', async ({ page }) => {
  await fakeApi(page, { 'GET /public/landing/': { site: {}, stats: { buildings: 0, units: 0, users: 0 }, features: [], steps: [], testimonials: [] } })
  await page.goto('/')
  await page.getByRole('navigation').getByRole('link', { name: 'پنل کسب‌وکار' }).click()
  await expect(page.getByRole('heading', { name: 'ورود به پنل کسب‌وکار' })).toBeVisible()
})

test('a reload while waiting for the SMS comes back to the code', async ({ page }) => {
  await page.route('**/api/**', (route) => {
    const path = new URL(route.request().url()).pathname
    if (path === '/api/auth/otp/send/') return route.fulfill({ json: { phone: '09120000000', length: 5, resend_in: 60 } })
    return route.fulfill({ json: path === '/api/auth/me/' ? { user: null, vapid_public_key: '' } : {} })
  })
  await page.goto('/login')
  await page.getByLabel('شماره موبایل').fill('09120000000')
  await page.getByRole('button', { name: 'دریافت کد' }).click()
  await expect(page.getByLabel('کد ورود')).toBeVisible()
  await page.reload()
  await expect(page.getByLabel('کد ورود')).toBeVisible()
  await page.getByRole('button', { name: 'تغییر شماره' }).click()
  await page.reload()
  await expect(page.getByLabel('شماره موبایل')).toBeVisible()
})

test('the manager sets a charge for every three months', async ({ page }) => {
  let sent = null
  const settings = { building: { id: 1, name: 'برج', features: ['auto_charge'], locked: false }, card_number: '', card_owner: '',
    card_bank: '', sheba: '', charge_day: null, remind_days: 3, opening_fund: 0, auto_charge_amount: 0, auto_charge_day: null,
    auto_charge_next: null, auto_charge_months: 1 }
  await fakeApi(page, {
    ...signedIn,
    'GET /buildings/1/settings/': settings,
    'GET /buildings/1/handover/': { people: [] },
    'PATCH /buildings/1/settings/': (request) => { sent = request.postDataJSON(); return settings },
  })
  await page.goto('/buildings/1/settings')
  await page.getByRole('button', { name: '۳ ماهه' }).click()
  await page.getByLabel('شارژ هر واحد برای هر دوره').fill('900000')
  await page.getByRole('button', { name: 'ذخیره' }).click()
  await expect.poll(() => sent).toMatchObject({ auto_charge_months: '3', auto_charge_amount: '900000' })
  await expect(page.getByText('معاون')).toHaveCount(0)
})

test('the manager settles a unit and hands it to the next resident', async ({ page }) => {
  let sent = null
  const flat = { id: 7, number: 3, floor: 1, share: 1, residents: 2, area: 0, resident: 'رضا پیشین', phone: '09120000002',
    name: '', linked: true, is_active: true, is_manager: false, has_owner: false, owner: '', opening: 0, postal_code: '' }
  await fakeApi(page, {
    ...signedIn,
    'GET /buildings/1/units/': { building: { id: 1, name: 'برج', features: [], locked: false }, units: [flat] },
    'GET /units/7/handover/': { balance: 700000, past: [] },
    'GET /units/7/previous-costs/': { items: [], amount: 0, included: false },
    'POST /units/7/handover/': (request) => { sent = request.postDataJSON(); return { message: 'واحد تحویل شد.' } },
  })
  await page.goto('/buildings/1/units')
  await page.getByRole('button', { name: 'ویرایش' }).click()
  await page.getByRole('button', { name: 'تسویه و تحویل واحد' }).click()
  const form = page.getByRole('dialog', { name: 'تحویل واحد ۳' })
  await form.getByLabel('موبایل ساکن جدید').fill('09120000003')
  await form.getByRole('button', { name: 'تحویل واحد' }).click()
  await expect(form).toBeHidden()
  expect(sent).toMatchObject({ phone: '09120000003', residents: '2', remainder: 'keep', received: '' })
})
