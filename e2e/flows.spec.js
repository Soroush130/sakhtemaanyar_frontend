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
  await page.getByRole('button', { name: 'خروج از همه‌ی دستگاه‌ها' }).click()
  await page.getByRole('button', { name: 'بله، خارج شو' }).click()
  await expect(page).toHaveURL(/\/login/)
  expect(sent).toEqual({ everywhere: true })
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
  const link = { id: 1, title: 'استوری بهار', url: 'https://sakhtemaanyar.ir/r/abc234', target: '/shop', source: 'instagram',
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
