import {
  adviseUser,
  greetingReply,
  type Recommendation,
} from './recommend'

export type ChatRole = 'user' | 'assistant'

export type ChatMessage = {
  id: string
  role: ChatRole
  text: string
  recommendations?: Recommendation[]
  /** User query that produced these recommendations (for share links) */
  shareQuery?: string
  /** Shown when using sample/rule-based engine */
  sampleNote?: string
  mode?: 'llm' | 'fallback'
}

export function createGreeting(): ChatMessage {
  return {
    id: 'greet',
    role: 'assistant',
    text: greetingReply(),
  }
}

function priorUserTexts(history: ChatMessage[]): string[] {
  return history
    .filter((m) => m.role === 'user')
    .map((m) => m.text)
    .slice(-6)
}

/** Give up on a hung `/api/chat` and answer from the local catalog. */
export const CHAT_TIMEOUT_MS = 12_000

function localFallback(
  userText: string,
  history: ChatMessage[] = [],
  sampleNote?: string,
): ChatMessage {
  const advice = adviseUser(userText, priorUserTexts(history))
  return {
    id: `a-${Date.now()}`,
    role: 'assistant',
    text: advice.text,
    recommendations: advice.recommendations,
    sampleNote:
      sampleNote ??
      (advice.kind === 'recommend'
        ? 'Odporúčania z ukážkového katalógu (nie živý Alza feed).'
        : undefined),
    mode: 'fallback',
  }
}

function isAbortError(err: unknown): boolean {
  return (
    (err instanceof DOMException && err.name === 'AbortError') ||
    (err instanceof Error && err.name === 'AbortError')
  )
}

/**
 * Prefer server `/api/chat` (LLM when OPENAI_API_KEY + identity).
 * Falls back to in-browser rule-based catalog if the API is unreachable,
 * returns invalid JSON, or does not answer before `CHAT_TIMEOUT_MS`.
 */
export async function respondToUser(
  userText: string,
  history: ChatMessage[] = [],
): Promise<ChatMessage> {
  const turns = [
    ...history
      .filter((m) => m.role === 'user' || m.role === 'assistant')
      .map((m) => ({ role: m.role, text: m.text })),
    { role: 'user' as const, text: userText },
  ]

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), CHAT_TIMEOUT_MS)

  try {
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ messages: turns }),
      signal: controller.signal,
    })

    if (res.status === 429) {
      let rateError: string | undefined
      try {
        const data = (await res.json()) as { error?: string }
        rateError = data?.error?.trim()
      } catch (err) {
        if (isAbortError(err)) throw err
      }
      return {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: rateError || 'Príliš veľa požiadaviek. Skús to znova o chvíľu.',
        mode: 'fallback',
      }
    }

    if (!res.ok) {
      return localFallback(userText, history)
    }

    let data: {
      text?: string
      recommendations?: Recommendation[]
      sampleNote?: string
      mode?: 'llm' | 'fallback'
    }
    try {
      data = (await res.json()) as typeof data
    } catch (err) {
      // Body read can abort after headers; keep the timeout note, not invalid JSON.
      if (isAbortError(err)) throw err
      return localFallback(
        userText,
        history,
        'Server vrátil neplatnú odpoveď — tipy sú z ukážkového katalógu.',
      )
    }

    return {
      id: `a-${Date.now()}`,
      role: 'assistant',
      text: data.text?.trim() || 'Tu sú tipy z nášho katalógu.',
      recommendations: data.recommendations ?? [],
      sampleNote: data.sampleNote,
      mode: data.mode,
    }
  } catch (err) {
    if (isAbortError(err)) {
      return localFallback(
        userText,
        history,
        'Server neodpovedal včas — tipy sú z ukážkového katalógu.',
      )
    }
    return localFallback(userText, history)
  } finally {
    clearTimeout(timer)
  }
}

export const SUGGESTIONS = [
  'Notebook do 800 € na školu',
  'Slúchadlá s ANC do 150 €',
  'Telefón s dobrým foťákom',
  'Monitor na home office',
  'Tablet na poznámky do 450 €',
]
