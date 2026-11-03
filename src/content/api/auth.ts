export function getCookie(name: string): string | null {
  const match = document.cookie.match(new RegExp(`(^| )${name}=([^;]+)`))
  return match ? decodeURIComponent(match[2]) : null
}

export function getCsrfToken(): string | null {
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