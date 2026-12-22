// Same URL as the old Django service worker, so installed apps replace it automatically.
const CACHE = 'sy-web-v1'

self.addEventListener('install', () => self.skipWaiting())

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

// Only the hashed build files and fonts are cached. API responses and uploads never are.
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url)
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return
  if (!url.pathname.startsWith('/assets/') && !url.pathname.startsWith('/fonts/')) return
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const hit = await cache.match(event.request)
      if (hit) return hit
      const response = await fetch(event.request)
      if (response.ok) cache.put(event.request, response.clone())
      return response
    }),
  )
})

self.addEventListener('push', (event) => {
  let data = {}
  try { data = event.data.json() } catch { data = { body: event.data?.text() } }
  event.waitUntil(self.registration.showNotification(data.head || 'ساختمون یار', {
    body: data.body || '', icon: data.icon || '/images/web-app-manifest-192x192.png', dir: 'rtl', data: { url: data.url || '/' },
  }))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(self.clients.openWindow(event.notification.data.url))
})
