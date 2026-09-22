export function getCookie(name: string): string | null {
  const match = document.cookie.match(new RegExp(`(^| )${name}=([^;]+)`))
  return match ? decodeURIComponent(match[2]) : null
}

export function getCsrfToken(): string | null {
const html = document.documentElement.innerHTML
const match = html.match(/CSRF_TOKEN\\?":\\?"([a-f0-9-]+)\\?"/)
return match ? match[1] : null
}