import { isAffiliateConfigured } from './affiliate.js'
import { hasOpenAiKey } from './llm.js'

/** Public booleans only — never return secret values. */
export function getPublicStatus() {
  return {
    affiliateConfigured: isAffiliateConfigured(),
    openaiConfigured: hasOpenAiKey(),
  }
}
