chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === 'ITEM_STATS_FETCH') {
    ;(async () => {
      try {
        console.log('Background: received ITEM_STATS_FETCH', message)

        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
        console.log('Background: active tab', tab)

        if (!tab?.id) {
          sendResponse({ ok: false, error: 'Missing active tab for item stats retrieval' })
          return
        }

        const [{ result }] = await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          world: 'MAIN',
          func: async (itemId: string, timezone: string, statsUrl: string) => {
            const getCookie = (name: string) => {
              const match = document.cookie.match(new RegExp(`(^| )${name}=([^;]+)`))
              return match ? decodeURIComponent(match[2]) : null
            }

            const getCsrfToken = () => {
              const metaToken = document.querySelector('meta[name="csrf-token"], meta[name="csrfToken"]')
              const metaContent = metaToken?.getAttribute('content')
              if (metaContent) return metaContent

              const html = document.documentElement.innerHTML
              const candidates = [
                /CSRF_TOKEN["']?\s*:\s*["']?([a-f0-9-]+)["']?/i,
                /"csrf-token"[^>]*content=["']([^"']+)["']/i,
                /CSRF_TOKEN\\?":\\?"([a-f0-9-]+)\\?"/i,
              ]

              for (const pattern of candidates) {
                const match = html.match(pattern)
                if (match?.[1]) return match[1]
              }

              return null
            }

            const anonId = getCookie('anon_id')
            const csrfToken = getCsrfToken()

            console.log('Background script: page auth values', { anonId, csrfToken })

            if (!anonId || !csrfToken) {
              throw new Error(`Missing page auth values: anonId=${Boolean(anonId)}, csrfToken=${Boolean(csrfToken)}`)
            }

            const url = `${statsUrl}/${itemId}/bumps/stats?timezone=${encodeURIComponent(timezone)}`
            const requestSnapshot = {
              url,
              origin: location.origin,
              href: location.href,
              referrer: document.referrer || 'none',
              cookieLength: document.cookie.length,
              cookiePreview: document.cookie.slice(0, 120),
              anonId,
              csrfTokenPreview: csrfToken.slice(0, 12),
              language: navigator.language || 'en-US,en;q=0.9',
            }

            console.log('Background script: request snapshot', requestSnapshot)
            console.log('Background script: fetching item stats from page context', url)

            const response = await fetch(url, {
              method: 'GET',
              credentials: 'include',
              headers: {
                Accept: 'application/json, text/plain, */*',
                'Accept-Language': navigator.language || 'en-US,en;q=0.9',
                'x-anon-id': anonId,
                'x-csrf-token': csrfToken,
              },
            })

            if (!response.ok) {
              const errorText = await response.text()
              throw new Error(`Item stats failed: ${response.status}, ${errorText}`)
            }

            return response.json()
          },
          args: [message.itemId, 'Europe/Warsaw', 'https://api.vinted.pl/vas/items'],
        })

        console.log('Background: item stats result', result)
        sendResponse({ ok: true, result })
      } catch (error) {
        console.error('Background: item stats fetch failed', error)
        sendResponse({ ok: false, error: String(error) })
      }
    })()

    return true
  }

  return false
})

export {}
