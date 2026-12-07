export type InquiryResponse = {
  conversation_id: string
  inquiry_id?: string
  transaction_id?: string
}

export type ConversationUserDetails = {
  id?: string | number
  login_name?: string
  location_description?: string
  last_logged_in_at?: string
  photo?: {
    url?: string
  } | null
}

export type ConversationDetails = {
  id?: string
  conversation_id?: string
  messages?: unknown[]
  opposite_users?: Array<{
    data?: ConversationUserDetails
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
    data?: ConversationUserDetails
  }>
}

export type InboxResponse = {
  conversations?: InboxConversation[]
  pagination?: {
    has_next?: boolean
    next_cursor?: string
  }
}

export type SendFirstMessageToLikedItemInput = {
  itemId: string | number
  receiverId: string | number
  message: string
}