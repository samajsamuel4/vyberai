/** Shared site meta for client SPA updates and server HTML injection. */

export const SITE_ORIGIN = 'https://vyberai.apps.grok.bot'

export const DEFAULT_TITLE = 'VyberAI — AI výber produktov'

export const DEFAULT_DESCRIPTION =
  'VyberAI — slovenský AI chat na výber elektroniky s affiliate odkazmi na Alza.sk. Napíš rozpočet a použitie, dostaneš 1–3 tipy.'

export const OG_IMAGE_PATH = '/og.png'
export const OG_IMAGE_WIDTH = 1200
export const OG_IMAGE_HEIGHT = 630
export const OG_IMAGE_ALT = 'VyberAI — AI výber elektroniky s tipmi na Alza.sk'

export const JSONLD_WEBSITE_ID = 'vyberai-jsonld-website'
export const JSONLD_FAQ_ID = 'vyberai-jsonld-faq'
export const JSONLD_BREADCRUMB_ID = 'vyberai-jsonld-breadcrumb'

export type FaqItem = { question: string; answer: string }

export type PageMeta = {
  title: string
  description: string
  path: string
  noindex?: boolean
  /** Emit WebSite JSON-LD (home). */
  websiteJsonLd?: boolean
  /** FAQ entries → FAQPage JSON-LD. */
  faq?: FaqItem[]
  /** Category title → BreadcrumbList JSON-LD. */
  breadcrumbTitle?: string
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

export function buildWebsiteJsonLd(): Record<string, unknown> {
  return {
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
  }
}

export function buildFaqJsonLd(
  path: string,
  faq: FaqItem[],
): Record<string, unknown> | null {
  if (!faq.length) return null
  return {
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
    url: `${SITE_ORIGIN}${sanitizeMetaPath(path)}`,
  }
}

export function buildBreadcrumbJsonLd(
  path: string,
  title: string,
): Record<string, unknown> | null {
  const safe = sanitizeMetaPath(path)
  if (safe === '/') return null
  return {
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
  }
}

/** Escape JSON so it is safe inside a `<script type="application/ld+json">` tag. */
export function escapeJsonLd(json: string): string {
  return json.replaceAll('<', '\\u003c')
}

function jsonLdScriptTag(id: string, data: Record<string, unknown>): string {
  return `<script type="application/ld+json" id="${id}">${escapeJsonLd(JSON.stringify(data))}</script>`
}

/** Static HTML JSON-LD block for crawlers (home WebSite / category FAQ + breadcrumb). */
export function buildInjectedJsonLd(meta: PageMeta): string {
  const parts: string[] = []
  if (meta.websiteJsonLd) {
    parts.push(jsonLdScriptTag(JSONLD_WEBSITE_ID, buildWebsiteJsonLd()))
  }
  const faq = meta.faq?.length
    ? buildFaqJsonLd(meta.path, meta.faq)
    : null
  if (faq) {
    parts.push(jsonLdScriptTag(JSONLD_FAQ_ID, faq))
  }
  if (meta.breadcrumbTitle) {
    const crumb = buildBreadcrumbJsonLd(meta.path, meta.breadcrumbTitle)
    if (crumb) {
      parts.push(jsonLdScriptTag(JSONLD_BREADCRUMB_ID, crumb))
    }
  }
  return parts.join('\n    ')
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
  ensureCanonical(url)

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
  ensureJsonLd(JSONLD_WEBSITE_ID, buildWebsiteJsonLd())
}

export function applyFaqJsonLd(path: string, faq: FaqItem[]): void {
  const data = buildFaqJsonLd(path, faq)
  if (!data) return
  ensureJsonLd(JSONLD_FAQ_ID, data)
}

export function clearFaqJsonLd(): void {
  document.getElementById(JSONLD_FAQ_ID)?.remove()
}

export function applyBreadcrumbJsonLd(path: string, title: string): void {
  const data = buildBreadcrumbJsonLd(path, title)
  if (!data) return
  ensureJsonLd(JSONLD_BREADCRUMB_ID, data)
}

export function clearBreadcrumbJsonLd(): void {
  document.getElementById(JSONLD_BREADCRUMB_ID)?.remove()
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
  const parts = [
    `<title>${title}</title>`,
    `<meta name="description" content="${description}" />`,
    `<meta name="robots" content="${robots}" />`,
    `<link rel="canonical" href="${url}" />`,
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
  ]
  const jsonLd = buildInjectedJsonLd(meta)
  if (jsonLd) parts.push(jsonLd)
  return parts.join('\n    ')
}

export function injectHtmlMeta(html: string, meta: PageMeta): string {
  const block = buildInjectedHead(meta)
  let out = html
  out = out.replace(/<title>[^<]*<\/title>/i, '')
  out = out.replace(/<meta\s+name="description"[^>]*>/i, '')
  out = out.replace(/<meta\s+name="robots"[^>]*>/i, '')
  out = out.replace(/<link\s+rel="canonical"[^>]*>/i, '')
  // Drop any prior OG/Twitter stubs so injection is authoritative.
  out = out.replace(/<meta\s+property="og:[^"]+"[^>]*>/gi, '')
  out = out.replace(/<meta\s+name="twitter:[^"]+"[^>]*>/gi, '')
  // Drop prior VyberAI JSON-LD so rebuilds stay idempotent.
  out = out.replace(
    /<script\s+type="application\/ld\+json"\s+id="vyberai-jsonld-[^"]+"[^>]*>[\s\S]*?<\/script>/gi,
    '',
  )
  out = out.replace(/<head([^>]*)>/i, `<head$1>\n    ${block}`)
  return out
}
