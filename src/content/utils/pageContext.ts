const VINTED_HOSTS = new Set([
  'www.vinted.com',
  'www.vinted.co.uk',
  'www.vinted.de',
  'www.vinted.pl',
  'www.vinted.fr',
])

export function isOnProfilePage(): boolean {
  return /\/member\/\d+/.test(window.location.pathname)
}

export function isOnInboxPage(): boolean {
  return VINTED_HOSTS.has(window.location.hostname) && /^\/inbox(?:\/|$)/.test(window.location.pathname)
}