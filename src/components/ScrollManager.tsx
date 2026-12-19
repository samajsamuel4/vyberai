import { useEffect, useLayoutEffect, useRef } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'

const positions = new Map<string, number>()
const leftKeys = new Set<string>()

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
    return () => {
      history.scrollRestoration = previous
    }
  }, [])

  useLayoutEffect(() => {
    const keyChanged = prevKey.current !== key
    if (keyChanged) {
      positions.set(prevKey.current, positions.get(prevKey.current) ?? window.scrollY)
      leftKeys.add(prevKey.current)
    }

    const pathChanged = prevPath.current !== pathname
    const hashChanged = prevHash.current !== hash
    prevPath.current = pathname
    prevHash.current = hash
    prevKey.current = key
    pendingRestore.current = null

    if (skipInitial.current) {
      skipInitial.current = false
      if (hash) scrollToHash(hash)
      return
    }

    if (!pathChanged && !hashChanged) return

    // Native <a href="#..."> updates arrive as POP on the current key.
    // Restore only when back/forward actually moved to another history entry.
    if (navigationType === 'POP' && keyChanged) {
      const y = positions.get(key)
      // Only restore entries we actually left. A first hash visit can also
      // arrive as POP, and that should still jump to the section.
      if (leftKeys.has(key) && typeof y === 'number') {
        pendingRestore.current = y
        scrollToY(y)
        return
      }
      if (hash && scrollToHash(hash)) return
      scrollToY(0)
      return
    }

    // Same-key POP is an in-page hash change, including native header links.
    if (navigationType === 'POP' && !keyChanged) {
      if (hash) scrollToHash(hash)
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
      positions.set(key, window.scrollY)
    }
    save()
    window.addEventListener('scroll', save, { passive: true })
    return () => {
      window.removeEventListener('scroll', save)
    }
  }, [key])

  return null
}
