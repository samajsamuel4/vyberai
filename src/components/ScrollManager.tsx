import { useLayoutEffect, useRef } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'

const positions = new Map<string, number>()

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
 * land mid-page. Reset on new routes, honor in-page hashes, and restore the
 * prior position on browser back/forward. Search-only updates (share ?q=)
 * leave the current scroll alone.
 */
export function ScrollManager() {
  const { key, pathname, hash } = useLocation()
  const navigationType = useNavigationType()
  const prevPath = useRef(pathname)
  const prevHash = useRef(hash)
  const prevKey = useRef(key)

  useLayoutEffect(() => {
    if (prevKey.current !== key) {
      positions.set(prevKey.current, positions.get(prevKey.current) ?? window.scrollY)
    }

    const pathChanged = prevPath.current !== pathname
    const hashChanged = prevHash.current !== hash
    prevPath.current = pathname
    prevHash.current = hash
    prevKey.current = key

    if (!pathChanged && !hashChanged) return

    if (hash && scrollToHash(hash)) return

    if (navigationType === 'POP') {
      const y = positions.get(key)
      scrollToY(typeof y === 'number' ? y : 0)
      return
    }

    scrollToY(0)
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
