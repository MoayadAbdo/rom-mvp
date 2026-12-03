import { useEffect, useState } from 'react'
import { href, parseRoute, type Route } from '../features/navigation/route'

export function go(route: Route) {
  location.hash = href(route)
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
