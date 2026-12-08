import type { ConversationUserDetails } from './conversations'

export type LikePriceProposal = {
  amount: string | number
  currency_code: string
  date?: string
}

export type LikedByUser = {
  id: string | number
  name: string
  vinted_user_id?: string | null
  notification_link?: string | null
  rating?: number | null
  feedback_count?: number | null
  has_reviews?: boolean | null
  location?: string | null
  photo_url?: string | null
  last_online_at?: string | null
  liked_at: string
  conversation_status?: 'not_checked' | 'not_found' | 'checked'
  profile_lookup_error?: string | null
  seller_proposal?: LikePriceProposal | null
  buyer_proposal?: LikePriceProposal | null
}

export type RecentlyLikedItem = {
  id: string | number
  title: string
  photo_url?: string | null
  item_details_unavailable?: boolean
  price?: {
    amount: string | number
    currency_code: string
  }
  likes: LikedByUser[]
}

export type LikeNotification = {
  id?: string | number
  entry_type?: string | number
  subject_id?: string | number
  user_id?: string | number
  updated_at?: string
  link?: string
  body?: string
  small_photo_url?: string
  photo?: {
    url?: string
  }
  user?: {
    id?: string | number
  }
  [key: string]: unknown
}

export type NotificationsResponse = {
  notifications?: LikeNotification[]
  pagination?: {
    total_pages?: number
  }
}

export type ItemDetails = {
  title?: string
  price?: {
    amount?: string | number
    currency_code?: string
  }
  photos?: Array<{
    url?: string
    is_main?: boolean
  }>
}

export type LikeConversationResponse = {
  messages?: unknown[]
  opposite_users?: Array<{
    data?: ConversationUserDetails
  }>
}

export type FeedbackSummaryResponse = {
  user_feedback_summary?: {
    feedback_rating?: string | number | null
    feedback_count?: number
  } | null
}

export type LikedItemsModalProps = {
  isOpen: boolean
  isLoading: boolean
  error: string | null
  items: RecentlyLikedItem[]
  onClose: () => void
  onRetry: () => Promise<RecentlyLikedItem[]>
  onLoadItemLikes: (item: RecentlyLikedItem) => Promise<LikedByUser[]>
}