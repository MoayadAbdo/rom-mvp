import { useEffect, useState } from 'react'
import { href, parseRoute, type Route } from '../features/navigation/route'

export function go(route: Route) {
  location.hash = href(route)
}

type LinkClick = { button: number; metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; altKey: boolean; preventDefault(): void }

/**
 * Follows a link to another screen of the app on the same page, without loading it again, so only
 * one copy of the app and its models is in memory. Root reads the new address as it does on Back.
 * A click with a modifier key (a new tab or window) is left to the browser.
 */
export function openInPage(e: LinkClick, address: string) {
  if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
  e.preventDefault()
  history.pushState(null, '', address)
  window.dispatchEvent(new PopStateEvent('popstate'))
  // A new page would open at the top.
  window.scrollTo(0, 0)
}

/** The screen named in the address; follows Back and Forward. */
export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseRoute(location.hash))
  useEffect(() => {
    const onChange = () => {
      setRoute(parseRoute(location.hash))
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return route
}
