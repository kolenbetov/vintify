import { getCookie } from './auth'
import { getItem } from './itemsActions'
import { getConversation } from './conversations'
import { VINTED_NOTIFICATIONS_URL, VINTED_WEB_ORIGIN } from './urls'
import type { InboxConversation } from '../types/conversations'
import type {
  FeedbackSummaryResponse,
  ItemDetails,
  LikeConversationResponse,
  LikeNotification,
  LikePriceProposal,
  LikedByUser,
  NotificationsResponse,
  RecentlyLikedItem,
} from '../types/likedItems'

const MAX_RECENT_LIKE_NOTIFICATIONS = 10
const FEEDBACK_SUMMARY_URL = 'https://core.vinted.pl/api/v2/user_feedbacks/summary'

function getLikerName(body?: string) {
  if (!body) return 'Vinted user'

  const separator = /\s+dodał(?:\(a\)|a)?\s+/i
  const name = body.split(separator)[0]?.trim()
  return name || 'Vinted user'
}

function getLikerId(link?: string) {
  if (!link) return null

  const queryStart = link.indexOf('?')
  if (queryStart < 0) return null

  const query = link.slice(queryStart + 1).split('#', 1)[0]
  const params = new URLSearchParams(query)
  return params.get('user_id') ?? params.get('offering_id')
}

function getNotificationItemId(notification: LikeNotification) {
  if (notification.subject_id != null) return String(notification.subject_id)
  if (!notification.link) return null

  try {
    const url = new URL(notification.link, VINTED_WEB_ORIGIN)
    return url.searchParams.get('item_id') ?? url.pathname.match(/\/items\/(\d+)/)?.[1] ?? null
  } catch {
    return notification.link.match(/\/items\/(\d+)/)?.[1] ?? null
  }
}

function isLikeNotification(notification: LikeNotification) {
  const link = notification.link ?? ''
  const body = (notification.body ?? '').toLowerCase()

  return Boolean(getNotificationItemId(notification)) && (
    String(notification.entry_type) === '20' ||
    /\/want_it(?:\/|\?|$)/i.test(link) ||
    body.includes('do swoich ulubionych') ||
    /added .+ to (?:their|his|her) favorites/.test(body)
  )
}

function getItemFromResponse(response: unknown): ItemDetails {
  if (!response || typeof response !== 'object') return {}

  const result = response as { item?: ItemDetails }
  return result.item ?? (response as ItemDetails)
}

function parseLastMessageOffer(conversation?: InboxConversation) {
  const lastMessage = conversation?.last_message
  const content = lastMessage?.data?.content?.trim()

  if (
    !lastMessage ||
    !content ||
    lastMessage.message_type !== 'legacy_last_message'
  ) {
    return { sellerProposal: null, buyerProposal: null }
  }

  // TODO: Add localized offer-phrase detection; buyer-offer classification currently recognizes Polish wording only.
  const isSellerOffer = /^([\d\s.,]+)\s*(?:zł|PLN)$/i.test(content)
  const isBuyerOffer = /zgodzisz się na sprzedaż za/i.test(content)
  if (!isSellerOffer && !isBuyerOffer) {
    return { sellerProposal: null, buyerProposal: null }
  }

  const match = content.match(/(\d[\d\s.,]*)\s*(?:zł|PLN)/i)
  if (!match) return { sellerProposal: null, buyerProposal: null }

  const amountText = match[1].replace(/\s/g, '')
  const normalizedAmount = amountText.includes(',')
    ? amountText.replace(/\./g, '').replace(',', '.')
    : amountText
  const amount = Number(normalizedAmount)

  if (!Number.isFinite(amount)) return { sellerProposal: null, buyerProposal: null }

  const proposal: LikePriceProposal = {
    amount,
    currency_code: 'PLN',
    date: lastMessage.created_at,
  }

  return {
    sellerProposal: isSellerOffer ? proposal : null,
    buyerProposal: isBuyerOffer ? proposal : null,
  }
}

export async function buildRecentlyLikedItems(
  notifications: LikeNotification[],
): Promise<RecentlyLikedItem[]> {
  const itemNotifications = notifications
    .filter(isLikeNotification)
    .slice(0, MAX_RECENT_LIKE_NOTIFICATIONS)
  const notificationsByItem = new Map<string, LikeNotification[]>()

  for (const notification of itemNotifications) {
    const itemId = getNotificationItemId(notification)
    if (!itemId) continue
    const itemLikes = notificationsByItem.get(itemId) ?? []
    itemLikes.push(notification)
    notificationsByItem.set(itemId, itemLikes)
  }

  const results = await Promise.all(
    Array.from(notificationsByItem.entries()).map(async ([itemId, likes]) => {
      const { itemDetails, itemDetailsUnavailable } = await getItem(itemId)
        .then((response) => ({
          itemDetails: getItemFromResponse(response),
          itemDetailsUnavailable: false,
        }))
        .catch(() => ({
          itemDetails: {} as ItemDetails,
          itemDetailsUnavailable: true,
        }))

      const sortedLikes = [...likes].sort((a, b) =>
        new Date(b.updated_at ?? 0).getTime() - new Date(a.updated_at ?? 0).getTime(),
      )
      const primaryPhoto = itemDetails.photos?.find((photo) => photo.is_main)?.url
        ?? itemDetails.photos?.[0]?.url
        ?? sortedLikes[0]?.photo?.url
        ?? sortedLikes[0]?.small_photo_url

      return {
        id: itemId,
        title: itemDetails.title ?? `Item ${itemId}`,
        photo_url: primaryPhoto,
        item_details_unavailable: itemDetailsUnavailable,
        price: itemDetails.price?.amount != null
          ? {
              amount: itemDetails.price.amount,
              currency_code: itemDetails.price.currency_code ?? 'PLN',
            }
          : undefined,
        likes: sortedLikes.map((notification) => ({
          id: notification.id ?? `${itemId}-${notification.updated_at ?? 'like'}`,
          name: getLikerName(notification.body),
          vinted_user_id: getLikerId(notification.link),
          notification_link: notification.link ?? null,
          rating: null,
          location: null,
          liked_at: notification.updated_at ?? '',
          conversation_status: 'not_checked' as const,
          seller_proposal: null,
          buyer_proposal: null,
        })),
      }
    }),
  )

  return results.sort((a, b) => {
    const latestA = new Date(a.likes[0]?.liked_at ?? 0).getTime()
    const latestB = new Date(b.likes[0]?.liked_at ?? 0).getTime()
    return latestB - latestA
  })
}

async function fetchUserFeedbackSummary(userId: string): Promise<FeedbackSummaryResponse> {
  const anonId = getCookie('anon_id')
  const response = await fetch(
    `${FEEDBACK_SUMMARY_URL}?user_id=${encodeURIComponent(userId)}`,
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
    throw new Error(`Feedback summary request failed: ${response.status}, ${errorText}`)
  }

  return (await response.json()) as FeedbackSummaryResponse
}

export async function fetchLikedUserDetails(
  itemId: string | number,
  like: LikedByUser,
  inboxConversations: InboxConversation[],
): Promise<LikedByUser> {
  if (!like.vinted_user_id) {
    throw new Error(`No offering_id found in notification link for liker ${like.name}`)
  }

  const matchingConversations = inboxConversations
    .filter((conversation) =>
      conversation.data?.inventory_items?.some((item) => String(item.id) === String(itemId)) &&
      conversation.opposite_users?.some((user) => String(user.data?.id) === like.vinted_user_id),
    )
    .sort((a, b) => new Date(b.created_at ?? 0).getTime() - new Date(a.created_at ?? 0).getTime())
  const matchingConversation = matchingConversations[0]
  const oppositeUser = matchingConversation?.opposite_users
    ?.map((user) => user.data)
    .find((user) => String(user?.id) === like.vinted_user_id)

  const [conversationResult, feedbackResult] = await Promise.allSettled([
    matchingConversation
      ? getConversation(matchingConversation.id) as Promise<LikeConversationResponse>
      : Promise.resolve(null),
    fetchUserFeedbackSummary(like.vinted_user_id),
  ])

  const enrichedLike: LikedByUser = { ...like }
  enrichedLike.name = oppositeUser?.login_name ?? like.name
  enrichedLike.location = oppositeUser?.location_description ?? null
  enrichedLike.photo_url = oppositeUser?.photo?.url ?? null
  enrichedLike.last_online_at = oppositeUser?.last_logged_in_at ?? null

  if (conversationResult.status === 'fulfilled') {
    const conversation = conversationResult.value
    const messages = Array.isArray(conversation?.messages) ? conversation.messages : []
    const offers = parseLastMessageOffer(matchingConversation)
    const conversationUser = conversation?.opposite_users
      ?.map((user) => user.data)
      .find((user) => String(user?.id) === like.vinted_user_id)
      ?? conversation?.opposite_users?.[0]?.data

    enrichedLike.name = oppositeUser?.login_name ?? conversationUser?.login_name ?? like.name
    enrichedLike.location = oppositeUser?.location_description ?? conversationUser?.location_description ?? null
    enrichedLike.photo_url = oppositeUser?.photo?.url ?? conversationUser?.photo?.url ?? null
    enrichedLike.last_online_at = oppositeUser?.last_logged_in_at ?? conversationUser?.last_logged_in_at ?? null
    enrichedLike.seller_proposal = offers.sellerProposal
    enrichedLike.buyer_proposal = offers.buyerProposal
    enrichedLike.conversation_status = matchingConversation
      ? messages.length === 0 ? 'checked' : 'not_checked'
      : 'not_found'
  } else {
    enrichedLike.profile_lookup_error = conversationResult.reason instanceof Error
      ? conversationResult.reason.message
      : 'Conversation lookup failed'
  }

  if (feedbackResult.status === 'fulfilled') {
    const summary = feedbackResult.value.user_feedback_summary
    enrichedLike.has_reviews = summary === null ? false : summary ? true : null
    const rawRating = summary?.feedback_rating
    const rating = rawRating == null ? Number.NaN : Number(rawRating)
    const feedbackCount = summary?.feedback_count
    enrichedLike.rating = Number.isFinite(rating) ? rating : null
    enrichedLike.feedback_count = typeof feedbackCount === 'number' && Number.isFinite(feedbackCount)
      ? feedbackCount
      : null
  } else {
    const feedbackError = feedbackResult.reason instanceof Error
      ? feedbackResult.reason.message
      : 'Feedback summary lookup failed'
    enrichedLike.profile_lookup_error = [enrichedLike.profile_lookup_error, feedbackError]
      .filter(Boolean)
      .join('; ')
  }

  return enrichedLike
}

async function fetchNotificationsPage(page: number, perPage: number) {
  const anonId = getCookie('anon_id')

  const query = new URLSearchParams({
    page: String(page),
    per_page: String(perPage),
  })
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

  return payload as NotificationsResponse
}

export async function fetchRecentlyLikedItems() {
  const response = await fetchNotificationsPage(1, MAX_RECENT_LIKE_NOTIFICATIONS)
  return buildRecentlyLikedItems(response.notifications ?? [])
}