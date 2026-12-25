/* Keeps the head right while moving between pages; the first load already has it from the server. */
import { useEffect } from 'react'
import { api } from './api'

// the same pages api/seo.py lists for search engines
const PUBLIC = /^\/(shop(\/stores)?(\/\d+)?|shop\/products\/\d+|terms|privacy)?\/?$/

function set(selector, make, attribute, value) {
  let tag = document.head.querySelector(selector)
  if (!value) return tag?.remove()
  if (!tag) tag = document.head.appendChild(make())
  return tag.setAttribute(attribute, value)
}

const meta = (kind, name, value) => set(`meta[${kind}="${name}"]`, () => {
  const tag = document.createElement('meta')
  tag.setAttribute(kind, name)
  return tag
}, 'content', value)

function apply(data) {
  meta('name', 'robots', data.robots)
  set('link[rel="canonical"]', () => Object.assign(document.createElement('link'), { rel: 'canonical' }), 'href', data.canonical)
  document.head.querySelectorAll('script[type="application/ld+json"]').forEach((tag) => tag.remove())
  if (!data.title) return
  document.title = data.title
  meta('name', 'description', data.description)
  meta('property', 'og:title', data.title)
  meta('property', 'og:description', data.description)
  meta('property', 'og:url', data.canonical)
  meta('property', 'og:image', data.image)
  if (data.graph?.length) {
    const script = Object.assign(document.createElement('script'), { type: 'application/ld+json' })
    script.textContent = JSON.stringify({ '@context': 'https://schema.org', '@graph': data.graph })
    document.head.appendChild(script)
  }
}

export function useSeo(path) {
  useEffect(() => {
    let alive = true
    if (!PUBLIC.test(path)) apply({ robots: 'noindex, follow' })
    else api(`/seo/meta/?path=${encodeURIComponent(path)}`).then((data) => alive && data.title && apply(data)).catch(() => {})
    return () => { alive = false }
  }, [path])
}
