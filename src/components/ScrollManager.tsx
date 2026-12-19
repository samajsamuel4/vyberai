import { useEffect, useLayoutEffect, useRef } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'

type Visit = { href: string; y: number }

const visits: Visit[] = []
let cursor = 0
let pendingHashClick = false
let hashClickNavigation = false
let listening = false

function hrefNow() {
  return `${location.pathname}${location.search}${location.hash}`
}

function ensureVisit() {
  if (visits.length === 0) {
    visits.push({ href: hrefNow(), y: window.scrollY })
    cursor = 0
  }
}

function saveVisit() {
  ensureVisit()
  visits[cursor] = { href: hrefNow(), y: window.scrollY }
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

function hashLinkFromEvent(event: Event) {
  const target = event.target
  if (!(target instanceof Element)) return null
  const anchor = target.closest('a')
  if (!anchor) return null
  const url = new URL(anchor.href, location.href)
  if (url.origin !== location.origin) return null
  if (url.pathname !== location.pathname || url.search !== location.search) return null
  if (!url.hash || url.hash === location.hash) return null
  return anchor
}

function onHashLinkPointerDown(event: Event) {
  if (!hashLinkFromEvent(event)) return
  // Capture the offset before the browser focuses or scrolls the hash link.
  saveVisit()
}

function onHashLinkClick(event: MouseEvent) {
  if (!hashLinkFromEvent(event)) return
  pendingHashClick = true
}

function onPopState() {
  ensureVisit()
  if (pendingHashClick) {
    pendingHashClick = false
    hashClickNavigation = true
    visits.splice(cursor + 1)
    cursor += 1
    visits[cursor] = { href: hrefNow(), y: window.scrollY }
    return
  }

  const href = hrefNow()
  if (cursor > 0 && visits[cursor - 1]?.href === href) {
    cursor -= 1
    return
  }
  if (visits[cursor + 1]?.href === href) {
    cursor += 1
    return
  }
  if (cursor > 0) cursor -= 1
}

function listenForHistory() {
  if (listening) return
  listening = true
  window.addEventListener('pointerdown', onHashLinkPointerDown, true)
  window.addEventListener('click', onHashLinkClick, true)
  window.addEventListener('popstate', onPopState)
}

/**
 * SPA navigations keep the previous window scroll, so related-category links
 * land mid-page. Reset on new routes, honor in-page hashes on fresh visits,
 * and restore the prior position on browser back/forward even if the history
 * entry still has a hash. Search-only updates (share ?q=) leave scroll alone.
 */
export function ScrollManager() {
  const { key, pathname, hash } = useLocation()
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
    ensureVisit()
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
    ensureVisit()

    if (skipInitial.current) {
      skipInitial.current = false
      saveVisit()
      if (hash) scrollToHash(hash)
      return
    }

    if (!pathChanged && !hashChanged) return

    if (navigationType === 'PUSH' && keyChanged) {
      visits.splice(cursor + 1)
      cursor += 1
      visits[cursor] = { href: hrefNow(), y: 0 }
    }

    // Native hash clicks also arrive as POP, but they should open the section.
    if (hashClickNavigation) {
      hashClickNavigation = false
      if (hash && scrollToHash(hash)) {
        saveVisit()
        return
      }
    }

    if (navigationType === 'POP') {
      const y = visits[cursor]?.y
      if (typeof y === 'number') {
        pendingRestore.current = y
        scrollToY(y)
        return
      }
      if (hash && scrollToHash(hash)) return
      scrollToY(0)
      return
    }

    if (hash && scrollToHash(hash)) return

    scrollToY(0)
  }, [key, pathname, hash, navigationType])

  useEffect(() => {
    const y = pendingRestore.current
    if (y == null) return
    // Browsers still apply fragment scrolling after POP when the URL has a hash.
    scrollToY(y)
    const frame = requestAnimationFrame(() => {
      scrollToY(y)
      pendingRestore.current = null
    })
    return () => cancelAnimationFrame(frame)
  }, [key, pathname, hash, navigationType])

  useLayoutEffect(() => {
    const save = () => {
      saveVisit()
    }
    save()
    window.addEventListener('scroll', save, { passive: true })
    return () => {
      window.removeEventListener('scroll', save)
    }
  }, [key, pathname, hash])

  return null
}
