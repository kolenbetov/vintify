const VINTED_DOMAIN = window.location.hostname.replace(/^www\./, '')

export const VINTED_API_ORIGIN = `https://api.${VINTED_DOMAIN}`
export const VINTED_NOTIFICATIONS_URL =
  `${VINTED_API_ORIGIN}/inbox-notifications/v1/notifications`
export const VINTED_WEB_ORIGIN = window.location.origin