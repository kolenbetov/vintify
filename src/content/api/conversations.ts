import { getCookie, getCsrfToken } from './auth'
import type {
  ConversationDetails,
  InboxResponse,
  InquiryResponse,
  SendFirstMessageToLikedItemInput,
} from '../types/conversations'
import type { LikeNotification } from '../types/likedItems'
import { VINTED_API_ORIGIN, VINTED_NOTIFICATIONS_URL, VINTED_WEB_ORIGIN } from './urls'

const MESSAGING_BASE_URL = `${VINTED_API_ORIGIN}/messaging/main`
const INBOX_URL = `${MESSAGING_BASE_URL}/inbox`
const INQUIRIES_URL = `${MESSAGING_BASE_URL}/inquiries`
const CONVERSATIONS_URL = `${MESSAGING_BASE_URL}/conversations`
const INBOX_CACHE_TTL_MS = 60_000
// const DEFAULT_LIKE_REPLY = 'Cześć! Jeśli masz jakieś pytania dotyczące przedmiotu, chętnie odpowiem. Mogę też szybko nadać paczkę!'

let cachedInbox: InboxResponse | null = null
let cachedInboxAt = 0
let inboxRequest: Promise<InboxResponse> | null = null

function getMessagingHeaders() {
  const csrfToken = getCsrfToken()
  const anonId = getCookie('anon_id')

  if (!csrfToken || !anonId) {
    throw new Error('Missing Vinted auth context for messaging actions')
  }

  return {
    Accept: 'application/json, text/plain, */*',
    'Content-Type': 'application/json',
    'x-anon-id': anonId,
    'x-csrf-token': csrfToken,
  }
}

function getMessagingReadHeaders() {
  const anonId = getCookie('anon_id')

  return {
    Accept: 'application/json, text/plain, */*',
    ...(anonId ? { 'x-anon-id': anonId } : {}),
  }
}

async function fetchInbox(): Promise<InboxResponse> {
  const response = await fetch(INBOX_URL, {
    method: 'GET',
    credentials: 'include',
    headers: getMessagingReadHeaders(),
  })

  if (!response.ok) {
    const errorText = await response.text()
    throw new Error(`Get inbox failed: ${response.status}, ${errorText}`)
  }

  return (await response.json()) as InboxResponse
}

export async function getInbox(): Promise<InboxResponse> {
  const now = Date.now()
  if (cachedInbox && now - cachedInboxAt < INBOX_CACHE_TTL_MS) return cachedInbox
  if (inboxRequest) return inboxRequest

  const request = fetchInbox()
  inboxRequest = request

  try {
    const inbox = await request
    cachedInbox = inbox
    cachedInboxAt = Date.now()
    return inbox
  } finally {
    if (inboxRequest === request) inboxRequest = null
  }
}

export async function createInquiry(itemIds: Array<string | number>, receiverId: string | number) {
  const headers = getMessagingHeaders()

  const response = await fetch(INQUIRIES_URL, {
    method: 'POST',
    credentials: 'include',
    headers,
    body: JSON.stringify({
      item_ids: itemIds.map((itemId) => String(itemId)),
      receiver_id: String(receiverId),
    }),
  })

  if (!response.ok) {
    const errorText = await response.text()
    throw new Error(`Create inquiry failed: ${response.status}, ${errorText}`)
  }

  return (await response.json()) as InquiryResponse
}

export async function getConversation(conversationId: string) {
  const response = await fetch(`${CONVERSATIONS_URL}/${conversationId}`, {
    method: 'GET',
    credentials: 'include',
    headers: getMessagingReadHeaders(),
  })

  if (!response.ok) {
    const errorText = await response.text()
    throw new Error(`Get conversation failed: ${response.status}, ${errorText}`)
  }

  return (await response.json()) as ConversationDetails
}

export async function deleteConversation(conversationId: string): Promise<void> {
  const response = await fetch(`${CONVERSATIONS_URL}/${encodeURIComponent(conversationId)}`, {
    method: 'DELETE',
    credentials: 'include',
    headers: getMessagingHeaders(),
  })

  if (!response.ok) {
    const errorText = await response.text()
    throw new Error(`Delete conversation failed: ${response.status}, ${errorText}`)
  }
}

export async function sendConversationReply(
  conversationId: string,
  payload: Record<string, unknown>,
) {
  const headers = getMessagingHeaders()

  const response = await fetch(`${CONVERSATIONS_URL}/${conversationId}/replies`, {
    method: 'POST',
    credentials: 'include',
    headers,
    body: JSON.stringify(payload),
  })

  if (!response.ok) {
    const errorText = await response.text()
    throw new Error(`Send reply failed: ${response.status}, ${errorText}`)
  }

  return response.json()
}

export async function sendFirstMessageToLikedItem({ itemId, receiverId, message }: SendFirstMessageToLikedItemInput) {
  const inquiry = await createInquiry([itemId], receiverId)
  const conversationId = inquiry.conversation_id

  if (!conversationId) {
    throw new Error('Inquiry response did not include conversation_id')
  }

  const conversation = await getConversation(conversationId)
  const rawMessages = Array.isArray(conversation.messages) ? conversation.messages : []

  if (rawMessages.length > 0) {
    throw new Error('Conversation already has messages; refusing to send an initial message to an existing thread')
  }

  return sendConversationReply(conversationId, {
    text: message,
  })
}

function extractItemIdFromLink(link: string | undefined): string | null {
  if (!link) return null

  try {
    const url = new URL(link, VINTED_WEB_ORIGIN)
    return url.searchParams.get('item_id') ?? url.pathname.match(/\/items\/(\d+)/)?.[1] ?? null
  } catch {
    return link.match(/\/items\/(\d+)/)?.[1] ?? null
  }
}

function extractLikerIdFromLink(link: string | undefined): string | null {
  if (!link) return null

  try {
    const url = new URL(link, VINTED_WEB_ORIGIN)
    return url.searchParams.get('user_id') ?? url.searchParams.get('offering_id')
  } catch {
    return null
  }
}

function isLikeNotification(notification: LikeNotification) {
  const link = notification.link ?? ''
  const body = (notification.body ?? '').toLowerCase()

  return Boolean(notification.subject_id ?? extractItemIdFromLink(link)) && (
    String(notification.entry_type) === '20' ||
    /\/want_it(?:\/|\?|$)/i.test(link) ||
    body.includes('do swoich ulubionych') ||
    /added .+ to (?:their|his|her) favorites/.test(body)
  )
}

function normalizeNotification(notification: LikeNotification) {
  const subjectId = notification.subject_id ?? extractItemIdFromLink(notification.link)
  const receiverId = extractLikerIdFromLink(notification.link)

  return {
    subjectId: subjectId ? String(subjectId) : null,
    receiverId: receiverId ? String(receiverId) : null,
    entryType: notification.entry_type,
    body: notification.body ?? '',
    link: notification.link ?? '',
  }
}

export async function fetchRecentLikedNotifications(limit = 20): Promise<LikeNotification[]> {
  const anonId = getCookie('anon_id')
  const query = new URLSearchParams({ page: '1', per_page: String(limit) })
  const response = await fetch(
    `${VINTED_NOTIFICATIONS_URL}?${query}`,
    {
      method: 'GET',
      credentials: 'include',
      headers: {
        Accept: 'application/json, text/plain, */*',
        ...(anonId ? { 'x-anon-id': anonId } : {}),
      },
    },
  )

  if (!response.ok) {
    const errorText = await response.text()
    throw new Error(`Notifications request failed: ${response.status}, ${errorText}`)
  }

  const payload = await response.json()
  if (!payload || !Array.isArray(payload.notifications)) {
    throw new Error('Notifications response did not contain a notifications array')
  }

  return payload.notifications as LikeNotification[]
}

export function getRecentLikeTargets(notifications: LikeNotification[], limit = 5) {
  return notifications
    .filter((notification) => {
      const normalized = normalizeNotification(notification)
      return isLikeNotification(notification) && normalized.receiverId !== null
    })
    .slice(0, limit)
    .map((notification) => {
      const normalized = normalizeNotification(notification)
      return {
        itemId: String(normalized.subjectId),
        receiverId: String(normalized.receiverId),
      }
    })
}

// export async function sendReplyToLastLikes({
//   limit = 5,
//   message = DEFAULT_LIKE_REPLY,
// }: {
//   limit?: number
//   message?: string
// } = {}) {
//   const notifications = await fetchRecentLikedNotifications(limit * 4)
//   const targets = getRecentLikeTargets(notifications, limit)

//   if (targets.length === 0) {
//     throw new Error('No recent likes found to reply to')
//   }

//   const results: Array<{ itemId: string; receiverId: string; status: 'sent' | 'skipped' | 'error'; error?: string }> = []

//   for (const target of targets) {
//     try {
//       await sendFirstMessageToLikedItem({
//         itemId: target.itemId,
//         receiverId: target.receiverId,
//         message,
//       })

//       results.push({
//         itemId: target.itemId,
//         receiverId: target.receiverId,
//         status: 'sent',
//       })
//     } catch (error) {
//       results.push({
//         itemId: target.itemId,
//         receiverId: target.receiverId,
//         status: 'error',
//         error: error instanceof Error ? error.message : 'Unknown error',
//       })
//     }
//   }

//   return results
// }

// export { DEFAULT_LIKE_REPLY }
