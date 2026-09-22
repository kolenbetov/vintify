export function isOnProfilePage(): boolean {
  return /\/member\/\d+/.test(window.location.pathname)
}