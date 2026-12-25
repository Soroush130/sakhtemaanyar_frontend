export class ApiError extends Error {
  constructor(message, status, errors = {}) {
    super(message)
    this.status = status
    this.errors = errors
  }
}

const cookie = (name) => document.cookie.split('; ').find((c) => c.startsWith(`${name}=`))?.split('=')[1] ?? ''

/** All calls go to the same origin; the session cookie identifies the user. */
export async function api(path, { method = 'GET', body } = {}) {
  const headers = {}
  if (method !== 'GET') headers['X-CSRFToken'] = cookie('csrftoken')
  const isForm = body instanceof FormData
  if (body && !isForm) headers['Content-Type'] = 'application/json'

  // a stalled connection must not leave a button waiting for ever; files are given longer
  const signal = AbortSignal.timeout?.(isForm ? 120000 : 30000)
  let response, data
  try {
    response = await fetch(`/api${path}`, {
      method, headers, signal, credentials: 'same-origin', body: body && !isForm ? JSON.stringify(body) : body,
    })
    data = await response.json().catch((e) => { if (signal?.aborted) throw e; return {} })
  } catch {
    throw new ApiError(signal?.aborted ? 'پاسخی نرسید. اینترنت را بررسی کنید و پیش از تکرار، صفحه را تازه کنید.' : 'ارتباط با سرور برقرار نشد.', 0)
  }
  if (!response.ok) {
    if (response.status === 403 && !path.startsWith('/auth/')) window.dispatchEvent(new Event('sy:forbidden'))
    throw new ApiError(data.error || 'خطایی رخ داد. دوباره تلاش کنید.', response.status, data.errors)
  }
  return data
}

export function formData(values, files = []) {
  const form = new FormData()
  Object.entries(values).forEach(([key, value]) => form.append(key, value ?? ''))
  Array.from(files).forEach((file) => form.append('files', file))
  return form
}
