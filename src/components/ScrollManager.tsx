import { useEffect, useLayoutEffect, useRef } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'

const VISIT_STATE = 'vyberScrollVisit'
const positions = new Map<string, number>()

let fallbackId: string | null = null
let lastIdx = 0
let listening = false
let stamping = false
let rawPushState: History['pushState'] | null = null
let rawReplaceState: History['replaceState'] | null = null
let committedKey: string | null = null
let committedHref: string | null = null

type HistoryState = {
  idx?: number
  key?: string
  usr?: unknown
  masked?: unknown
  [VISIT_STATE]?: string
}

function hrefNow() {
  return `${location.pathname}${location.search}${location.hash}`
}

function navigationEntryKey(): string | null {
  const nav = (
    window as Window & {
      navigation?: { currentEntry?: { key?: string } | null }
    }
  ).navigation
  const key = nav?.currentEntry?.key
  return typeof key === 'string' && key ? key : null
}

function historyState(): HistoryState | null {
  const state = history.state
  return state && typeof state === 'object' ? (state as HistoryState) : null
}

function rememberIdx() {
  const idx = historyState()?.idx
  if (typeof idx === 'number') lastIdx = idx
}

function newId() {
  return crypto.randomUUID?.() ?? `v${Math.random().toString(36).slice(2)}`
}

function stampFallback(id: string) {
  const replace = rawReplaceState ?? history.replaceState.bind(history)
  const state = historyState()
  stamping = true
  try {
    if (state?.[VISIT_STATE] === id) return
    if (state) {
      replace({ ...state, [VISIT_STATE]: id }, '')
      return
    }
    // Native hash entries arrive with null state. Keep React Router's idx so the
    // next push does not compute NaN, and leave key unset so the location key
    // stays "default" like an unstamped hash entry.
    replace({ idx: lastIdx, [VISIT_STATE]: id }, '')
  } finally {
    stamping = false
  }
}

function assignFreshFallback() {
  const id = newId()
  fallbackId = id
  stampFallback(id)
  return id
}

function entryKey(mode: 'reuse' | 'fresh' | 'replace' = 'reuse'): string {
  const navKey = navigationEntryKey()
  if (navKey) return navKey

  rememberIdx()
  if (mode === 'fresh') return assignFreshFallback()

  const stamped = historyState()?.[VISIT_STATE]
  if (typeof stamped === 'string' && stamped) {
    fallbackId = stamped
    return stamped
  }

  if (mode === 'replace' && fallbackId) {
    stampFallback(fallbackId)
    return fallbackId
  }

  return assignFreshFallback()
}

function liveEntryKey(): string | null {
  const navKey = navigationEntryKey()
  if (navKey) return navKey
  const stamped = historyState()?.[VISIT_STATE]
  if (typeof stamped === 'string' && stamped) return stamped
  return fallbackId
}

function commitEntry(key = entryKey()) {
  committedKey = key
  committedHref = hrefNow()
}

function savePosition() {
  // Traversal updates the URL and history entry before React restores the
  // destination page. Ignore scrolls until that entry is the committed view.
  const key = liveEntryKey()
  if (!key || key !== committedKey || hrefNow() !== committedHref) return
  positions.set(key, window.scrollY)
}

function scrollToY(y: number) {
  // `instant` ignores html { scroll-behavior: smooth }, which otherwise
  // animates route changes and leaves the next page mid-viewport.
  window.scrollTo({ top: y, left: 0, behavior: 'instant' })
}

function scrollToHash(hash: string): boolean {
  if (!hash || hash === '#') return false
  let id = hash.slice(1)
  try {
    id = decodeURIComponent(id)
  } catch {
    /* keep the raw hash if it is not valid encoding */
  }
  const el = document.getElementById(id)
  if (!el) return false
  el.scrollIntoView({ block: 'start', behavior: 'instant' })
  return true
}

function patchHistory() {
  if (rawPushState) return
  rawPushState = history.pushState.bind(history)
  rawReplaceState = history.replaceState.bind(history)

  history.pushState = (state, title, url) => {
    rawPushState!(state, title, url)
    if (!navigationEntryKey()) assignFreshFallback()
  }

  history.replaceState = (state, title, url) => {
    rawReplaceState!(state, title, url)
    if (stamping || navigationEntryKey()) return
    if (fallbackId) stampFallback(fallbackId)
  }
}

function listenForHistory() {
  if (listening) return
  listening = true
  rememberIdx()
  patchHistory()
}

/**
 * SPA navigations keep the previous window scroll, so related-category links
 * land mid-page. Reset on new routes, honor in-page hashes on fresh visits,
 * and restore the prior position on browser back/forward even if the history
 * entry still has a hash. Search-only updates (share ?q=) leave scroll alone.
 */
export function ScrollManager() {
  const { key, pathname, hash, search } = useLocation()
  const navigationType = useNavigationType()
  const prevPath = useRef(pathname)
  const prevHash = useRef(hash)
  const prevKey = useRef(key)
  const pendingRestore = useRef<number | null>(null)
  const skipInitial = useRef(true)

  useEffect(() => {
    const previous = history.scrollRestoration
    history.scrollRestoration = 'manual'
    listenForHistory()
    commitEntry()
    savePosition()
    return () => {
      history.scrollRestoration = previous
    }
  }, [])

  useLayoutEffect(() => {
    const keyChanged = prevKey.current !== key
    const pathChanged = prevPath.current !== pathname
    const hashChanged = prevHash.current !== hash
    prevPath.current = pathname
    prevHash.current = hash
    prevKey.current = key
    pendingRestore.current = null

    if (skipInitial.current) {
      skipInitial.current = false
      listenForHistory()
      commitEntry()
      savePosition()
      if (hash) scrollToHash(hash)
      savePosition()
      return
    }

    if (!pathChanged && !hashChanged) {
      // Search-only REPLACE keeps the same history entry.
      commitEntry(entryKey('replace'))
      savePosition()
      return
    }

    if (navigationType === 'PUSH' && keyChanged) {
      // Fallback pushState already stamps a fresh id. Reuse it so this new
      // entry does not inherit the previous visit's saved offset.
      if (!navigationEntryKey() && typeof historyState()?.[VISIT_STATE] !== 'string') {
        entryKey('fresh')
      }
      positions.set(entryKey(), 0)
    } else if (navigationType === 'REPLACE') {
      entryKey('replace')
    } else {
      entryKey()
    }

    if (navigationType === 'POP') {
      const y = positions.get(entryKey())
      if (typeof y === 'number') {
        pendingRestore.current = y
        scrollToY(y)
        commitEntry()
        return
      }
      if (hash && scrollToHash(hash)) {
        commitEntry()
        savePosition()
        return
      }
      scrollToY(0)
      commitEntry()
      savePosition()
      return
    }

    if (hash && scrollToHash(hash)) {
      commitEntry()
      savePosition()
      return
    }

    scrollToY(0)
    commitEntry()
    savePosition()
  }, [key, pathname, hash, search, navigationType])

  useEffect(() => {
    const y = pendingRestore.current
    if (y == null) return
    // Browsers still apply fragment scrolling after POP when the URL has a hash.
    scrollToY(y)
    const frame = requestAnimationFrame(() => {
      scrollToY(y)
      pendingRestore.current = null
      savePosition()
    })
    return () => cancelAnimationFrame(frame)
  }, [key, pathname, hash, navigationType])

  useLayoutEffect(() => {
    const save = () => {
      savePosition()
    }
    save()
    window.addEventListener('scroll', save, { passive: true })
    return () => {
      window.removeEventListener('scroll', save)
    }
  }, [key, pathname, hash, search])

  return null
}
