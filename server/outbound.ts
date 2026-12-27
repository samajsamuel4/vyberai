/**
 * Server-only outbound affiliate redirect resolver.
 * Catalog allowlist only — never open-redirect to arbitrary hosts.
 */

import { CATALOG } from '../src/data/catalog.js'
import { buildAffiliateUrl, isAffiliateConfigured } from './affiliate.js'

export type OutboundOk = {
  ok: true
  productId: string
  category: string
  destination: string
  affiliateConfigured: boolean
}

export type OutboundErr = {
  ok: false
  error: string
  status: number
}

const ID_RE = /^[a-z0-9][a-z0-9-]{1,63}$/i

/** Same-origin path used in chat / compare CTAs. */
export function outboundPath(productId: string): string {
  return `/api/out?id=${encodeURIComponent(productId.trim())}`
}

/**
 * Resolve a catalog product id to an Alza affiliate URL.
 * Unknown / malformed ids return 404 — no open redirect.
 */
export function resolveOutbound(productIdRaw: string | null): OutboundOk | OutboundErr {
  const productId = (productIdRaw || '').trim()
  if (!productId || !ID_RE.test(productId)) {
    return { ok: false, error: 'Chýba alebo neplatné id produktu.', status: 400 }
  }

  const product = CATALOG.find((p) => p.id === productId)
  if (!product) {
    return { ok: false, error: 'Produkt sa nenašiel.', status: 404 }
  }

  return {
    ok: true,
    productId: product.id,
    category: product.category,
    destination: buildAffiliateUrl(product.alzaPath),
    affiliateConfigured: isAffiliateConfigured(),
  }
}
