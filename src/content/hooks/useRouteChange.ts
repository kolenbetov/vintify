import { useEffect, useState } from 'react'
import { patchHistoryForRouteChange } from '../utils/routeChange'

export function useRouteChange() {
  const [pathname, setPathname] = useState(location.pathname)

  useEffect(() => {
    patchHistoryForRouteChange()
    const handler = () => setPathname(location.pathname)
    window.addEventListener('locationchange', handler)

    return () => window.removeEventListener('locationchange', handler)
  }, [])

  return pathname
}