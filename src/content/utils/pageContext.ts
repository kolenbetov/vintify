export function isOnProfilePage(): boolean {
  return /\/member\/\d+/.test(window.location.pathname)
}

export function isOnInboxPage(): boolean {
  return window.location.origin === 'https://www.vinted.pl' && /^\/inbox(?:\/|$)/.test(window.location.pathname)
}