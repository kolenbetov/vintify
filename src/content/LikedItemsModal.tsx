import { useState } from 'react'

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
  price?: {
    amount: string | number
    currency_code: string
  }
  likes: LikedByUser[]
}

type LikedItemsModalProps = {
  isOpen: boolean
  isLoading: boolean
  error: string | null
  items: RecentlyLikedItem[]
  onClose: () => void
  onRetry: () => Promise<RecentlyLikedItem[]>
  onLoadItemLikes: (item: RecentlyLikedItem) => Promise<LikedByUser[]>
}

function formatPrice(amount: string | number, currencyCode: string) {
  const numericAmount = Number(amount)

  return new Intl.NumberFormat('pl-PL', {
    style: 'currency',
    currency: currencyCode || 'PLN',
  }).format(Number.isFinite(numericAmount) ? numericAmount : 0)
}

function formatDate(value?: string) {
  if (!value) return 'Date unavailable'

  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? 'Date unavailable' : date.toLocaleString('pl-PL')
}

function getLatestLikeDate(likes: LikedByUser[]) {
  const timestamps = likes
    .map((like) => new Date(like.liked_at).getTime())
    .filter((timestamp) => Number.isFinite(timestamp))

  return timestamps.length > 0 ? new Date(Math.max(...timestamps)).toISOString() : undefined
}

function ProposalStatus({
  label,
  proposal,
  conversationStatus,
}: {
  label: string
  proposal?: LikePriceProposal | null
  conversationStatus?: LikedByUser['conversation_status']
}) {
  return (
    <div className="like-proposal-status">
      <span>{label}</span>
      <strong>
        {proposal
          ? formatPrice(proposal.amount, proposal.currency_code)
          : conversationStatus === 'checked'
            ? 'No offer'
            : conversationStatus === 'not_found'
              ? 'No conversation'
              : 'Not checked'}
      </strong>
    </div>
  )
}

export function LikedItemsModal({
  isOpen,
  isLoading,
  error,
  items,
  onClose,
  onRetry,
  onLoadItemLikes,
}: LikedItemsModalProps) {
  const [selectedItemId, setSelectedItemId] = useState<string | number | null>(null)
  const [loadedLikes, setLoadedLikes] = useState<Record<string, LikedByUser[]>>({})
  const [isLoadingLikes, setIsLoadingLikes] = useState(false)
  const [likesError, setLikesError] = useState<string | null>(null)

  if (!isOpen) return null

  const selectedItem = items.find((item) => item.id === selectedItemId)
  const sortedItems = [...items].sort((a, b) => {
    const latestA = new Date(getLatestLikeDate(a.likes) ?? 0).getTime()
    const latestB = new Date(getLatestLikeDate(b.likes) ?? 0).getTime()
    return latestB - latestA
  })

  function closeModal() {
    setSelectedItemId(null)
    setLikesError(null)
    onClose()
  }

  async function handleSelectItem(item: RecentlyLikedItem) {
    setSelectedItemId(item.id)
    setLikesError(null)

    if (loadedLikes[String(item.id)]) return

    setIsLoadingLikes(true)
    try {
      const details = await onLoadItemLikes(item)
      setLoadedLikes((previous) => ({
        ...previous,
        [String(item.id)]: details,
      }))
    } catch (loadError) {
      setLikesError(loadError instanceof Error ? loadError.message : 'Failed to load liker details')
    } finally {
      setIsLoadingLikes(false)
    }
  }

  async function handleRetryItem(item: RecentlyLikedItem) {
    setLikesError(null)
    setIsLoadingLikes(true)

    try {
      const refreshedItems = await onRetry()
      const refreshedItem = refreshedItems.find((candidate) => candidate.id === item.id)
      if (!refreshedItem) {
        throw new Error('Could not refresh this item from recent notifications.')
      }

      const details = await onLoadItemLikes(refreshedItem)
      setLoadedLikes((previous) => ({
        ...previous,
        [String(item.id)]: details,
      }))
    } catch (loadError) {
      setLikesError(loadError instanceof Error ? loadError.message : 'Failed to load liker details')
    } finally {
      setIsLoadingLikes(false)
    }
  }

  return (
    <div className="relist-modal-backdrop" onClick={closeModal}>
      <div className="relist-modal orders-modal likes-modal" onClick={(event) => event.stopPropagation()}>
        <div className="relist-modal-header likes-modal-header">
          {selectedItem && (
            <button
              className="likes-back-button"
              type="button"
              onClick={() => setSelectedItemId(null)}
              aria-label="Back to recently liked items"
            >
              &#8592;
            </button>
          )}
          <span>{selectedItem ? 'Likes for item' : 'Recently liked items'}</span>
        </div>

        <div className="relist-modal-body orders-modal-body likes-modal-body">
          {isLoading ? (
            <div className="orders-loading-state">
              <div className="spinner" />
              <span>Loading recent likes...</span>
            </div>
          ) : error ? (
            <div className="likes-error-state">
              <p className="confirmation-text">{error}</p>
              <button className="secondary-button" type="button" onClick={() => void onRetry()}>
                Retry
              </button>
            </div>
          ) : selectedItem ? (
            <>
              <div className="liked-item-detail-summary">
                {selectedItem.photo_url ? (
                  <img className="liked-item-detail-image" src={selectedItem.photo_url} alt="" />
                ) : (
                  <div className="liked-item-detail-image liked-item-photo-placeholder" />
                )}
                <div className="liked-item-detail-copy">
                  <strong>{selectedItem.title}</strong>
                  <span>
                    {selectedItem.price
                      ? formatPrice(selectedItem.price.amount, selectedItem.price.currency_code)
                      : 'Price unavailable'}
                  </span>
                </div>
              </div>

              {likesError && (
                <div className="likes-error-state">
                  <p className="confirmation-text">{likesError}</p>
                  <button
                    className="secondary-button"
                    type="button"
                    onClick={() => void handleRetryItem(selectedItem)}
                  >
                    Retry
                  </button>
                </div>
              )}

              {isLoadingLikes ? (
                <div className="orders-loading-state">
                  <div className="spinner" />
                  <span>Loading liker details...</span>
                </div>
              ) : (loadedLikes[String(selectedItem.id)] ?? selectedItem.likes).length === 0 ? (
                <p className="confirmation-text">No likes found for this item.</p>
              ) : (
                <div className="liked-user-list">
                  {[...(loadedLikes[String(selectedItem.id)] ?? selectedItem.likes)]
                    .sort((a, b) => new Date(b.liked_at).getTime() - new Date(a.liked_at).getTime())
                    .map((like) => (
                      <article className="liked-user-row" key={like.id}>
                        {like.photo_url ? (
                          <img className="liked-user-avatar" src={like.photo_url} alt="" />
                        ) : (
                          <div className="liked-user-avatar liked-user-avatar-placeholder" aria-hidden="true">
                            {like.name.slice(0, 1).toUpperCase()}
                          </div>
                        )}

                        <div className="liked-user-main">
                          <div className="liked-user-heading">
                            <strong>{like.name}</strong>
                            <div className="liked-user-dates">
                              <time>
                                {like.last_online_at
                                  ? `Last online ${formatDate(like.last_online_at)}`
                                  : 'Last online unavailable'}
                              </time>
                              <time>Liked {formatDate(like.liked_at)}</time>
                            </div>
                          </div>
                          <div className="liked-user-meta">
                            {like.has_reviews === false ? (
                              <span>No reviews yet</span>
                            ) : (
                              <>
                                <span>{like.rating == null ? 'No rating' : `★ ${like.rating.toFixed(1)}`}</span>
                                <span>
                                  {like.feedback_count == null
                                    ? 'Feedback count unavailable'
                                    : `${like.feedback_count} ${like.feedback_count === 1 ? 'review' : 'reviews'}`}
                                </span>
                              </>
                            )}
                            <span>{like.location || 'Location unavailable'}</span>
                            {like.profile_lookup_error && (
                              <span className="like-lookup-error">{like.profile_lookup_error}</span>
                            )}
                          </div>
                          <div className="like-proposals">
                            <ProposalStatus
                              label="You offered"
                              proposal={like.seller_proposal}
                              conversationStatus={like.conversation_status}
                            />
                            <ProposalStatus
                              label="Buyer offered"
                              proposal={like.buyer_proposal}
                              conversationStatus={like.conversation_status}
                            />
                          </div>
                        </div>
                      </article>
                    ))}
                </div>
              )}
              {!isLoadingLikes && (loadedLikes[String(selectedItem.id)] ?? selectedItem.likes)
                .some((like) => like.profile_lookup_error) && (
                  <div className="likes-error-state">
                    <p className="confirmation-text">Some profile details could not be loaded.</p>
                    <button
                      className="secondary-button"
                      type="button"
                      onClick={() => void handleRetryItem(selectedItem)}
                    >
                      Retry user lookup
                    </button>
                  </div>
                )}
            </>
          ) : items.length === 0 ? (
            <p className="confirmation-text">No recently liked items to show.</p>
          ) : (
            <>
              <div className="summary-cards likes-summary-cards">
                <div className="earnings-summary">
                  <span>Items liked</span>
                  <strong>{items.length}</strong>
                </div>
                <div className="earnings-summary">
                  <span>Total likes</span>
                  <strong>{items.reduce((count, item) => count + item.likes.length, 0)}</strong>
                </div>
              </div>

              <div className="orders-list">
                {sortedItems.map((item) => {
                  const latestLikeDate = getLatestLikeDate(item.likes)

                  return (
                    <article className="order-item liked-item-row" key={item.id}>
                      <button
                        className="liked-item-photo-button"
                        type="button"
                        onClick={() => void handleSelectItem(item)}
                        aria-label={`View likes for ${item.title}`}
                      >
                        {item.photo_url ? (
                          <img className="order-image" src={item.photo_url} alt={item.title} />
                        ) : (
                          <span className="order-image-placeholder" aria-hidden="true">No photo</span>
                        )}
                      </button>
                      <div className="order-content">
                        <div className="order-title">{item.title}</div>
                        <div className="order-price">
                          {item.price
                            ? formatPrice(item.price.amount, item.price.currency_code)
                            : 'Price unavailable'}
                        </div>
                        <div className="liked-item-activity">
                          <span>{item.likes.length} {item.likes.length === 1 ? 'like' : 'likes'}</span>
                          <span>Latest: {formatDate(latestLikeDate)}</span>
                        </div>
                      </div>
                    </article>
                  )
                })}
              </div>
            </>
          )}
        </div>

        <div className="relist-modal-actions">
          <button className="secondary-button" onClick={closeModal}>
            Close
          </button>
        </div>
      </div>
    </div>
  )
}