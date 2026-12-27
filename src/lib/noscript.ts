/**
 * Static HTML for visitors and crawlers with JavaScript off.
 * Injected into the SPA shell; hidden automatically when JS runs.
 */
import {
  CATEGORY_LANDINGS,
  getLandingBySlug,
  relatedLandings,
} from '../data/landings.ts'
import { escapeHtml, sanitizeMetaPath } from './seo.ts'

export const NOSCRIPT_ID = 'vyberai-noscript'

const JS_NOTE =
  'Chat s tipmi potrebuje JavaScript. Zapni ho, alebo otvor kategóriu vyššie a prečítaj si návod.'

function list(items: string[]): string {
  return `<ul>${items.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>`
}

function categoryLinks(excludeSlug?: string): string {
  const links = CATEGORY_LANDINGS.filter((l) => l.slug !== excludeSlug)
    .map(
      (l) =>
        `<li><a href="/${escapeHtml(l.slug)}">${escapeHtml(l.title)}</a></li>`,
    )
    .join('')
  return `<ul class="noscript-cats">${links}</ul>`
}

function shell(inner: string, note = JS_NOTE): string {
  return [
    `<noscript id="${NOSCRIPT_ID}">`,
    `<div class="noscript-fallback">`,
    `<p class="noscript-brand"><a href="/">VyberAI</a></p>`,
    inner,
    `<p class="noscript-note">${escapeHtml(note)}</p>`,
    `<p class="noscript-foot">VyberAI je affiliate partner Alza.sk. Cena pre teba ostáva rovnaká.</p>`,
    `</div>`,
    `</noscript>`,
  ].join('')
}

function homeBody(): string {
  return [
    `<h1>Povedz, čo potrebuješ.</h1>`,
    `<p>VyberAI je slovenský asistent výberu elektroniky. Napíšeš rozpočet a použitie — dostaneš 1–3 tipy s odkazom na Alza.sk.</p>`,
    `<h2>Kategórie</h2>`,
    categoryLinks(),
  ].join('')
}

function pohybyBody(): string {
  return [
    `<h1>Pohyby na stránke</h1>`,
    `<p>Lokálna analytika v tomto prehliadači. Táto stránka sa neindexuje a potrebuje JavaScript.</p>`,
    `<p><a href="/">Späť na úvod</a></p>`,
  ].join('')
}

function notFoundBody(): string {
  return [
    `<p>404</p>`,
    `<h1>Táto stránka neexistuje</h1>`,
    `<p>Adresa nesedí so žiadnou kategóriou. Vráť sa na úvod alebo vyber kategóriu.</p>`,
    `<p><a href="/">Späť na úvod</a></p>`,
    `<h2>Kategórie</h2>`,
    categoryLinks(),
  ].join('')
}

function landingBody(slug: string): string | null {
  const landing = getLandingBySlug(slug)
  if (!landing) return null

  const faq = landing.faq
    .map(
      (item) =>
        `<div><dt>${escapeHtml(item.question)}</dt><dd>${escapeHtml(item.answer)}</dd></div>`,
    )
    .join('')

  const related = relatedLandings(landing)
    .map(
      (l) =>
        `<li><a href="/${escapeHtml(l.slug)}">${escapeHtml(l.title)}</a> — ${escapeHtml(l.headline)}</li>`,
    )
    .join('')

  return [
    `<nav aria-label="Navigácia"><a href="/">VyberAI</a> / ${escapeHtml(landing.title)}</nav>`,
    `<h1>${escapeHtml(landing.headline)}</h1>`,
    `<p>${escapeHtml(landing.lede)}</p>`,
    `<p>${escapeHtml(landing.body)}</p>`,
    list(landing.bullets),
    `<h2>Na čo sa pozrieť</h2>`,
    list(landing.guideTips),
    `<h2>Časté otázky</h2>`,
    `<dl>${faq}</dl>`,
    related
      ? `<h2>Súvisiace kategórie</h2><ul>${related}</ul>`
      : '',
    `<h2>Ďalšie kategórie</h2>`,
    categoryLinks(landing.slug),
  ].join('')
}

/** Classify a request path into noscript body kind. Unknown paths are 404 copy. */
export function buildNoscriptHtml(urlPath: string): string {
  const raw = (urlPath.split('?')[0]?.split('#')[0] || '/').replace(/\/$/, '') || '/'
  if (raw === '/') return shell(homeBody())
  if (raw === '/pohyby') {
    return shell(pohybyBody(), 'Táto stránka potrebuje JavaScript.')
  }

  const safe = sanitizeMetaPath(raw)
  if (safe !== '/') {
    const slug = safe.slice(1)
    const body = landingBody(slug)
    if (body) return shell(body)
  }
  return shell(notFoundBody())
}

const NOSCRIPT_RE = new RegExp(
  `<noscript\\b[^>]*id="${NOSCRIPT_ID}"[^>]*>[\\s\\S]*?<\\/noscript>`,
  'i',
)

/** Replace or insert the noscript fallback just before `</body>`. */
export function injectNoscript(html: string, urlPath: string): string {
  const block = buildNoscriptHtml(urlPath)
  const stripped = html.replace(NOSCRIPT_RE, '')
  if (/<\/body>/i.test(stripped)) {
    return stripped.replace(/<\/body>/i, `    ${block}\n  </body>`)
  }
  return `${stripped}\n${block}`
}
