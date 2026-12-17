/**
 * Privacy-friendly local analytics.
 * Events stay in this browser only — no PII, no chat text, no third-party pixels.
 */

export type PageViewEvent = {
  type: 'page_view'
  path: string
  at: string
}

export type ChatStartEvent = {
  type: 'chat_start'
  source: 'cta' | 'composer' | 'suggestion' | 'landing'
  at: string
}

export type RecommendationsShownEvent = {
  type: 'recommendations_shown'
  count: number
  productIds: string[]
  at: string
}

export type OutboundClickSource = 'chat' | 'compare' | 'landing'

export type OutboundClickEvent = {
  type: 'outbound_click'
  productId: string
  category: string
  rank: number
  /** Where the Alza CTA was shown — older events omit this. */
  source?: OutboundClickSource
  at: string
}

export type ShareClickEvent = {
  type: 'share_click'
  path: string
  at: string
}

/** One assistant reply after a user turn — no chat text / PII. */
export type ChatOutcomeEvent = {
  type: 'chat_outcome'
  kind: 'recommend' | 'clarify' | 'error'
  tipCount: number
  mode: 'llm' | 'fallback' | 'unknown'
  /** Present when kind === 'error' (e.g. API rate limit). */
  error?: 'rate_limit'
  at: string
}

export type AnalyticsEvent =
  | PageViewEvent
  | ChatStartEvent
  | RecommendationsShownEvent
  | OutboundClickEvent
  | ShareClickEvent
  | ChatOutcomeEvent

export type AnalyticsSummary = {
  pageViews: number
  chatStarts: number
  recommendationsShown: number
  outboundClicks: number
  shareClicks: number
  chatReplies: number
  chatRecommends: number
  chatClarifies: number
  chatErrors: number
  /** clarify / (recommend + clarify) as 0–100 — excludes API errors. Null when none. */
  clarifyRate: number | null
  /**
   * Tip CTA clicks (chat/compare; excludes landing) per recommendations_shown batch.
   * Can exceed 100 when several tips are clicked from one batch. Null when no tip impressions.
   */
  tipToClickRate: number | null
  byPath: Record<string, number>
  byProductClicks: Record<string, number>
  byOutboundSource: Record<string, number>
  /** Tip CTA clicks by recommendation rank ("1", "2", …). Excludes landing samples. */
  byOutboundRank: Record<string, number>
  byChatMode: Record<string, number>
  recent: AnalyticsEvent[]
}

/** Landing samples are not chat tip impressions. Legacy events omit source → tip CTAs. */
function isTipOutboundSource(source: OutboundClickSource | undefined): boolean {
  return source !== 'landing'
}

/** @deprecated prefer OutboundClickEvent via trackOutboundClick */
export type AffiliateClickEvent = {
  productId: string
  productName: string
  category: string
  priceEur: number
  affiliateUrl: string
  rank: number
  at: string
}

const STORAGE_KEY = 'vyberai.analytics.v1'
const LEGACY_CLICKS_KEY = 'vyberai.affiliate.clicks'
const MAX_EVENTS = 200

function readEvents(): AnalyticsEvent[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return migrateLegacyClicks()
    const parsed = JSON.parse(raw) as AnalyticsEvent[]
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function migrateLegacyClicks(): AnalyticsEvent[] {
  try {
    const raw = localStorage.getItem(LEGACY_CLICKS_KEY)
    if (!raw) return []
    const legacy = JSON.parse(raw) as AffiliateClickEvent[]
    if (!Array.isArray(legacy) || legacy.length === 0) return []
    const migrated: AnalyticsEvent[] = legacy.map((e) => ({
      type: 'outbound_click' as const,
      productId: e.productId,
      category: e.category,
      rank: e.rank,
      at: e.at,
    }))
    writeEvents(migrated)
    localStorage.removeItem(LEGACY_CLICKS_KEY)
    return migrated
  } catch {
    return []
  }
}

function writeEvents(events: AnalyticsEvent[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(events.slice(-MAX_EVENTS)))
  } catch {
    // private mode / quota — ignore
  }
}

function push(event: AnalyticsEvent): void {
  const next = [...readEvents(), event]
  writeEvents(next)
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('vyberai:analytics', { detail: event }))
  }
}

export function trackPageView(path: string): void {
  const clean = path.split('?')[0] || '/'
  push({ type: 'page_view', path: clean, at: new Date().toISOString() })
}

export function trackChatStart(
  source: ChatStartEvent['source'],
): void {
  push({ type: 'chat_start', source, at: new Date().toISOString() })
}

export function trackRecommendationsShown(productIds: string[]): void {
  push({
    type: 'recommendations_shown',
    count: productIds.length,
    productIds: productIds.slice(0, 3),
    at: new Date().toISOString(),
  })
}

export function trackOutboundClick(input: {
  productId: string
  category: string
  rank: number
  source?: OutboundClickSource
}): void {
  push({
    type: 'outbound_click',
    productId: input.productId,
    category: input.category,
    rank: input.rank,
    ...(input.source ? { source: input.source } : {}),
    at: new Date().toISOString(),
  })
}

export function trackShareClick(path: string): void {
  push({
    type: 'share_click',
    path: path.split('?')[0] || '/',
    at: new Date().toISOString(),
  })
}

/** Track whether a chat turn produced tips, asked for clarification, or errored. No message text. */
export function trackChatOutcome(input: {
  tipCount: number
  mode?: 'llm' | 'fallback' | null
  error?: 'rate_limit' | null
}): void {
  if (input.error === 'rate_limit') {
    push({
      type: 'chat_outcome',
      kind: 'error',
      tipCount: 0,
      mode: input.mode === 'llm' || input.mode === 'fallback' ? input.mode : 'unknown',
      error: 'rate_limit',
      at: new Date().toISOString(),
    })
    return
  }
  const tipCount = Math.max(0, Math.min(3, Math.floor(input.tipCount)))
  push({
    type: 'chat_outcome',
    kind: tipCount > 0 ? 'recommend' : 'clarify',
    tipCount,
    mode: input.mode === 'llm' || input.mode === 'fallback' ? input.mode : 'unknown',
    at: new Date().toISOString(),
  })
}

/** Back-compat wrapper used by existing CTA buttons. */
export function trackAffiliateClick(
  event: Omit<AffiliateClickEvent, 'at'> & { source?: OutboundClickSource },
): void {
  trackOutboundClick({
    productId: event.productId,
    category: event.category,
    rank: event.rank,
    source: event.source,
  })
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('vyberai:affiliate-click', {
        detail: { ...event, at: new Date().toISOString() },
      }),
    )
  }
}

export function getAnalyticsEvents(): AnalyticsEvent[] {
  return readEvents()
}

export function getAnalyticsSummary(): AnalyticsSummary {
  const events = readEvents()
  const byPath: Record<string, number> = {}
  const byProductClicks: Record<string, number> = {}
  const byOutboundSource: Record<string, number> = {}
  const byOutboundRank: Record<string, number> = {}
  const byChatMode: Record<string, number> = {}
  let pageViews = 0
  let chatStarts = 0
  let recommendationsShown = 0
  let outboundClicks = 0
  let tipOutboundClicks = 0
  let shareClicks = 0
  let chatReplies = 0
  let chatRecommends = 0
  let chatClarifies = 0
  let chatErrors = 0

  for (const e of events) {
    switch (e.type) {
      case 'page_view':
        pageViews += 1
        byPath[e.path] = (byPath[e.path] || 0) + 1
        break
      case 'chat_start':
        chatStarts += 1
        break
      case 'recommendations_shown':
        recommendationsShown += 1
        break
      case 'outbound_click':
        outboundClicks += 1
        byProductClicks[e.productId] = (byProductClicks[e.productId] || 0) + 1
        {
          const src = e.source || 'unknown'
          byOutboundSource[src] = (byOutboundSource[src] || 0) + 1
        }
        if (isTipOutboundSource(e.source)) {
          tipOutboundClicks += 1
          // Tip rank only — landing samples are not chat tip positions.
          const rankKey = String(e.rank || 0)
          byOutboundRank[rankKey] = (byOutboundRank[rankKey] || 0) + 1
        }
        break
      case 'share_click':
        shareClicks += 1
        break
      case 'chat_outcome':
        chatReplies += 1
        if (e.kind === 'recommend') chatRecommends += 1
        else if (e.kind === 'clarify') chatClarifies += 1
        else chatErrors += 1
        if (e.kind !== 'error') {
          byChatMode[e.mode] = (byChatMode[e.mode] || 0) + 1
        }
        break
    }
  }

  const tipToClickRate =
    recommendationsShown > 0
      ? Math.round((tipOutboundClicks / recommendationsShown) * 1000) / 10
      : null

  const adviseTurns = chatRecommends + chatClarifies
  const clarifyRate =
    adviseTurns > 0
      ? Math.round((chatClarifies / adviseTurns) * 1000) / 10
      : null

  return {
    pageViews,
    chatStarts,
    recommendationsShown,
    outboundClicks,
    shareClicks,
    chatReplies,
    chatRecommends,
    chatClarifies,
    chatErrors,
    clarifyRate,
    tipToClickRate,
    byPath,
    byProductClicks,
    byOutboundSource,
    byOutboundRank,
    byChatMode,
    recent: events.slice(-40).reverse(),
  }
}

export function clearAnalytics(): void {
  try {
    localStorage.removeItem(STORAGE_KEY)
    localStorage.removeItem(LEGACY_CLICKS_KEY)
  } catch {
    // ignore
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('vyberai:analytics-cleared'))
  }
}

export function getAffiliateClickCount(): number {
  return getAnalyticsSummary().outboundClicks
}
