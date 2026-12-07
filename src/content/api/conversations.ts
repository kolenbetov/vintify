import { getCookie, getCsrfToken } from './auth'

const MESSAGING_BASE_URL = 'https://api.vinted.pl/messaging/main'
const DEFAULT_LIKE_REPLY = 'Cześć! Jeśli masz jakieś pytania dotyczące przedmiotu, chętnie odpowiem. Mogę też szybko nadać paczkę!'

type InquiryResponse = {
  conversation_id: string
  inquiry_id?: string
  transaction_id?: string
}

type ConversationDetails = {
  id?: string
  conversation_id?: string
  messages?: unknown[]
  opposite_users?: Array<{
    data?: {
      id?: string | number
      login_name?: string
      location_description?: string
      photo?: {
        url?: string
      }
    }
  }>
  [key: string]: unknown
}

export type InboxConversation = {
  id: string
  conversation_type?: string
  created_at?: string
  data?: {
    inventory_items?: Array<{
      id?: string | number
    }>
  }
  last_message?: {
    created_at?: string
    data?: {
      content?: string
      is_thread_event?: boolean
    }
    sender_id?: string | number
    message_type?: string
  }
  opposite_users?: Array<{
    data?: {
      id?: string | number
      login_name?: string
      location_description?: string
      last_logged_in_at?: string
      photo?: {
        url?: string
      } | null
    }
  }>
}

export type InboxResponse = {
  conversations?: InboxConversation[]
  pagination?: {
    has_next?: boolean
    next_cursor?: string
  }
}

type LikeNotification = {
  id?: string | number
  entry_type?: string | number
  subject_id?: string | number
  user_id?: string | number
  user?: {
    id?: string | number
  }
  link?: string
  body?: string
  [key: string]: unknown
}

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

export async function getInbox(): Promise<InboxResponse> {
  const response = await fetch(`${MESSAGING_BASE_URL}/inbox`, {
    method: 'GET',
    credentials: 'include',
    headers: getMessagingHeaders(),
  })

  if (!response.ok) {
    const errorText = await response.text()
    throw new Error(`Get inbox failed: ${response.status}, ${errorText}`)
  }

  return (await response.json()) as InboxResponse
}

export async function createInquiry(itemIds: Array<string | number>, receiverId: string | number) {
  const headers = getMessagingHeaders()

  const response = await fetch(`${MESSAGING_BASE_URL}/inquiries`, {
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
  const headers = getMessagingHeaders()

  const response = await fetch(`${MESSAGING_BASE_URL}/conversations/${conversationId}`, {
    method: 'GET',
    credentials: 'include',
    headers,
  })

  if (!response.ok) {
    const errorText = await response.text()
    throw new Error(`Get conversation failed: ${response.status}, ${errorText}`)
  }

  return (await response.json()) as ConversationDetails
}

export async function sendConversationReply(
  conversationId: string,
  payload: Record<string, unknown>,
) {
  const headers = getMessagingHeaders()

  const response = await fetch(`${MESSAGING_BASE_URL}/conversations/${conversationId}/replies`, {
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

export async function sendFirstMessageToLikedItem({
  itemId,
  receiverId,
  message,
}: {
  itemId: string | number
  receiverId: string | number
  message: string
}) {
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

  const match = link.match(/\/items\/(\d+)/)
  return match ? match[1] : null
}

function normalizeNotification(notification: LikeNotification) {
  const subjectId = notification.subject_id ?? extractItemIdFromLink(notification.link)
  const receiverId = notification.user_id ?? notification.user?.id

  return {
    subjectId: subjectId ? String(subjectId) : null,
    receiverId: receiverId ? String(receiverId) : null,
    entryType: notification.entry_type,
    body: notification.body ?? '',
    link: notification.link ?? '',
  }
}

export async function fetchRecentLikedNotifications(limit = 20): Promise<LikeNotification[]> {
  const headers = getMessagingHeaders()
  const endpoints = [
    `https://www.vinted.pl/api/v2/notifications?limit=${limit}`,
    `https://www.vinted.pl/api/v2/notifications?per_page=${limit}`,
    `https://www.vinted.pl/api/v2/notifications`,
  ]

  for (const endpoint of endpoints) {
    try {
      const response = await fetch(endpoint, {
        method: 'GET',
        credentials: 'include',
        headers: {
          ...headers,
          Accept: 'application/json, text/plain, */*',
        },
      })

      if (!response.ok) continue

      const payload = await response.json()
      const notifications = Array.isArray(payload)
        ? payload
        : Array.isArray(payload?.notifications)
          ? payload.notifications
          : Array.isArray(payload?.results)
            ? payload.results
            : []

      if (Array.isArray(notifications)) {
        return notifications as LikeNotification[]
      }
    } catch {
      continue
    }
  }

  return []
}

export function getRecentLikeTargets(notifications: LikeNotification[], limit = 5) {
  return notifications
    .filter((notification) => {
      const normalized = normalizeNotification(notification)
      const text = `${normalized.body} ${normalized.link}`.toLowerCase()
      const isLikeEvent =
        normalized.subjectId !== null &&
        (String(notification.entry_type) === '2' ||
          String(notification.entry_type) === '4' ||
          text.includes('liked') ||
          text.includes('want_it') ||
          text.includes('want it'))

      return isLikeEvent && normalized.receiverId !== null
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

export async function sendReplyToLastLikes({
  limit = 5,
  message = DEFAULT_LIKE_REPLY,
}: {
  limit?: number
  message?: string
} = {}) {
  const notifications = await fetchRecentLikedNotifications(limit * 4)
  const targets = getRecentLikeTargets(notifications, limit)

  if (targets.length === 0) {
    throw new Error('No recent likes found to reply to')
  }

  const results: Array<{ itemId: string; receiverId: string; status: 'sent' | 'skipped' | 'error'; error?: string }> = []

  for (const target of targets) {
    try {
      await sendFirstMessageToLikedItem({
        itemId: target.itemId,
        receiverId: target.receiverId,
        message,
      })

      results.push({
        itemId: target.itemId,
        receiverId: target.receiverId,
        status: 'sent',
      })
    } catch (error) {
      results.push({
        itemId: target.itemId,
        receiverId: target.receiverId,
        status: 'error',
        error: error instanceof Error ? error.message : 'Unknown error',
      })
    }
  }

  return results
}

export { DEFAULT_LIKE_REPLY }
