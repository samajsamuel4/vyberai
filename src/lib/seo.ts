/** Shared site meta for client SPA updates and server HTML injection. */

export const SITE_ORIGIN = 'https://vyberai.apps.grok.bot'

export const DEFAULT_TITLE = 'VyberAI — AI výber produktov'

export const DEFAULT_DESCRIPTION =
  'VyberAI — slovenský AI chat na výber elektroniky s affiliate odkazmi na Alza.sk. Napíš rozpočet a použitie, dostaneš 1–3 tipy.'

export const OG_IMAGE_PATH = '/og.png'
export const OG_IMAGE_WIDTH = 1200
export const OG_IMAGE_HEIGHT = 630
export const OG_IMAGE_ALT = 'VyberAI — AI výber elektroniky s tipmi na Alza.sk'

export const THEME_COLOR = '#08090a'
export const HERO_IMAGE_PATH = '/hero-devices.jpg'

export type PageMeta = {
  title: string
  description: string
  path: string
  noindex?: boolean
}

function ensureMeta(
  attr: 'name' | 'property',
  key: string,
  content: string,
): void {
  const selector = `meta[${attr}="${key}"]`
  let el = document.querySelector(selector)
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attr, key)
    document.head.appendChild(el)
  }
  el.setAttribute('content', content)
}

function ensureCanonical(url: string): void {
  let link = document.querySelector('link[rel="canonical"]')
  if (!link) {
    link = document.createElement('link')
    link.setAttribute('rel', 'canonical')
    document.head.appendChild(link)
  }
  link.setAttribute('href', url)
}

function syncHeroPreload(path: string, noindex?: boolean): void {
  const selector = `link[rel="preload"][href="${HERO_IMAGE_PATH}"]`
  const existing = document.querySelector(selector)
  if (path !== '/' || noindex) {
    existing?.remove()
    return
  }
  if (existing) return
  const link = document.createElement('link')
  link.setAttribute('rel', 'preload')
  link.setAttribute('as', 'image')
  link.setAttribute('href', HERO_IMAGE_PATH)
  link.setAttribute('type', 'image/jpeg')
  link.setAttribute('fetchpriority', 'high')
  document.head.appendChild(link)
}

function ensureJsonLd(id: string, data: Record<string, unknown>): void {
  let script = document.getElementById(id)
  if (!script) {
    script = document.createElement('script')
    script.id = id
    script.setAttribute('type', 'application/ld+json')
    document.head.appendChild(script)
  }
  script.textContent = JSON.stringify(data)
}

export function applyPageMeta(meta: PageMeta): void {
  const url = absolutePageUrl(meta.path)
  const image = `${SITE_ORIGIN}${OG_IMAGE_PATH}`

  document.title = meta.title
  ensureMeta('name', 'description', meta.description)
  ensureMeta(
    'name',
    'robots',
    meta.noindex ? 'noindex, nofollow' : 'index, follow',
  )
  ensureMeta('name', 'theme-color', THEME_COLOR)
  ensureMeta('name', 'color-scheme', 'dark')
  ensureCanonical(url)
  syncHeroPreload(sanitizeMetaPath(meta.path), meta.noindex)

  ensureMeta('property', 'og:type', 'website')
  ensureMeta('property', 'og:locale', 'sk_SK')
  ensureMeta('property', 'og:site_name', 'VyberAI')
  ensureMeta('property', 'og:title', meta.title)
  ensureMeta('property', 'og:description', meta.description)
  ensureMeta('property', 'og:url', url)
  ensureMeta('property', 'og:image', image)
  ensureMeta('property', 'og:image:alt', OG_IMAGE_ALT)
  ensureMeta('property', 'og:image:width', String(OG_IMAGE_WIDTH))
  ensureMeta('property', 'og:image:height', String(OG_IMAGE_HEIGHT))

  ensureMeta('name', 'twitter:card', 'summary_large_image')
  ensureMeta('name', 'twitter:title', meta.title)
  ensureMeta('name', 'twitter:description', meta.description)
  ensureMeta('name', 'twitter:image', image)
  ensureMeta('name', 'twitter:image:alt', OG_IMAGE_ALT)
}

export function applyHomeJsonLd(): void {
  ensureJsonLd('vyberai-jsonld-website', {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'VyberAI',
    url: SITE_ORIGIN,
    inLanguage: 'sk-SK',
    description: DEFAULT_DESCRIPTION,
    potentialAction: {
      '@type': 'SearchAction',
      target: `${SITE_ORIGIN}/?q={search_term_string}`,
      'query-input': 'required name=search_term_string',
    },
  })
}

export function applyFaqJsonLd(
  path: string,
  faq: { question: string; answer: string }[],
): void {
  if (!faq.length) return
  ensureJsonLd('vyberai-jsonld-faq', {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faq.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.answer,
      },
    })),
    url: `${SITE_ORIGIN}${path}`,
  })
}

export function clearFaqJsonLd(): void {
  document.getElementById('vyberai-jsonld-faq')?.remove()
}

export function applyBreadcrumbJsonLd(
  path: string,
  title: string,
): void {
  const safe = sanitizeMetaPath(path)
  if (safe === '/') return
  ensureJsonLd('vyberai-jsonld-breadcrumb', {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'VyberAI',
        item: `${SITE_ORIGIN}/`,
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: title,
        item: `${SITE_ORIGIN}${safe}`,
      },
    ],
  })
}

export function clearBreadcrumbJsonLd(): void {
  document.getElementById('vyberai-jsonld-breadcrumb')?.remove()
}

/** Escape text for safe HTML attribute / text node injection on the server. */
export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

/**
 * Only allow `/` or a single kebab slug path into HTML meta URLs.
 * Rejects anything that could break out of attributes (quotes, tags, spaces).
 */
export function sanitizeMetaPath(path: string): string {
  if (!path || path === '/') return '/'
  const clean = path.split('?')[0]?.split('#')[0] || '/'
  if (clean === '/') return '/'
  if (/^\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(clean)) return clean
  return '/'
}

export function absolutePageUrl(path: string): string {
  const safe = sanitizeMetaPath(path)
  return safe === '/' ? `${SITE_ORIGIN}/` : `${SITE_ORIGIN}${safe}`
}

export function buildInjectedHead(meta: PageMeta): string {
  const url = escapeHtml(absolutePageUrl(meta.path))
  const image = escapeHtml(`${SITE_ORIGIN}${OG_IMAGE_PATH}`)
  const title = escapeHtml(meta.title)
  const description = escapeHtml(meta.description)
  const robots = meta.noindex ? 'noindex, nofollow' : 'index, follow'
  const safePath = sanitizeMetaPath(meta.path)
  const heroPreload =
    safePath === '/' && !meta.noindex
      ? [
          `<link rel="preload" as="image" href="${HERO_IMAGE_PATH}" type="image/jpeg" fetchpriority="high" />`,
        ]
      : []
  return [
    `<title>${title}</title>`,
    `<meta name="description" content="${description}" />`,
    `<meta name="robots" content="${robots}" />`,
    `<meta name="theme-color" content="${THEME_COLOR}" />`,
    `<meta name="color-scheme" content="dark" />`,
    `<link rel="canonical" href="${url}" />`,
    ...heroPreload,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:locale" content="sk_SK" />`,
    `<meta property="og:site_name" content="VyberAI" />`,
    `<meta property="og:title" content="${title}" />`,
    `<meta property="og:description" content="${description}" />`,
    `<meta property="og:url" content="${url}" />`,
    `<meta property="og:image" content="${image}" />`,
    `<meta property="og:image:alt" content="${escapeHtml(OG_IMAGE_ALT)}" />`,
    `<meta property="og:image:width" content="${OG_IMAGE_WIDTH}" />`,
    `<meta property="og:image:height" content="${OG_IMAGE_HEIGHT}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${title}" />`,
    `<meta name="twitter:description" content="${description}" />`,
    `<meta name="twitter:image" content="${image}" />`,
    `<meta name="twitter:image:alt" content="${escapeHtml(OG_IMAGE_ALT)}" />`,
  ].join('\n    ')
}

export function injectHtmlMeta(html: string, meta: PageMeta): string {
  const block = buildInjectedHead(meta)
  let out = html
  out = out.replace(/<title>[^<]*<\/title>/i, '')
  out = out.replace(/<meta\s+name="description"[^>]*>/i, '')
  out = out.replace(/<meta\s+name="robots"[^>]*>/i, '')
  out = out.replace(/<meta\s+name="theme-color"[^>]*>/i, '')
  out = out.replace(/<meta\s+name="color-scheme"[^>]*>/i, '')
  out = out.replace(/<link\s+rel="canonical"[^>]*>/i, '')
  out = out.replace(
    /<link[^>]+href="\/hero-devices\.jpg"[^>]*>/gi,
    '',
  )
  // Drop any prior OG/Twitter stubs so injection is authoritative.
  out = out.replace(/<meta\s+property="og:[^"]+"[^>]*>/gi, '')
  out = out.replace(/<meta\s+name="twitter:[^"]+"[^>]*>/gi, '')
  out = out.replace(
    /<head([^>]*)>/i,
    `<head$1>\n    ${block}`,
  )
  return out
}
