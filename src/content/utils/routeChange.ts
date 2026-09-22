let patched = false

export function patchHistoryForRouteChange() {
  if (patched) return // avoid double-patching if this runs more than once
  patched = true

  const originalPushState = history.pushState
  const originalReplaceState = history.replaceState

  history.pushState = function (...args) {
    originalPushState.apply(this, args)
    window.dispatchEvent(new Event('locationchange'))
  }

  history.replaceState = function (...args) {
    originalReplaceState.apply(this, args)
    window.dispatchEvent(new Event('locationchange'))
  }

  window.addEventListener('popstate', () => {
    window.dispatchEvent(new Event('locationchange'))
  })
}