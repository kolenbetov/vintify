import { useState, useEffect } from 'react'
import vInspiredMark from '../assets/v-inspired-icon.svg'
import { groupLabels } from './menuOptions'
import { useRouteChange } from './hooks/useRouteChange'
import { isOnProfilePage } from './utils/pageContext'
import { injectCheckboxes } from './relist/injectCheckboxes'
import { DeleteModal } from './relist/DeleteModal'
import { RelistModal } from './relist/RelistModal'
import { SoldItemsModal, type SoldItem } from './SoldItemsModal'
import { LikedItemsModal } from './LikedItemsModal'
import { ConversationDeleteModal } from './ConversationDeleteModal'
import { injectConversationCheckboxes } from './inbox/injectConversationCheckboxes'
import {
  defaultRelistOptions,
  relistItem,
  type RelistBooleanOption,
  type RelistOptions,
} from './features/relist/relistFlow'
import { clampPhotoEditValue, photoEditLimits } from './features/relist/editLimits'
import { deleteDraft, deleteItem, fetchSoldItems } from './api/itemsActions'
import { fetchLikedUserDetails, fetchRecentlyLikedItems } from './api/likedItems'
import { deleteConversation, getInbox } from './api/conversations'
import type { LikedByUser, RecentlyLikedItem } from './types/likedItems'
import { isOnInboxPage } from './utils/pageContext'

export default function Widget() {
  const [isOpen, setIsOpen] = useState(false)
  const [selectedItemIds, setSelectedItemIds] = useState<Set<string>>(new Set())
  const [selectedConversationIds, setSelectedConversationIds] = useState<Set<string>>(new Set())
  const [deleteTarget, setDeleteTarget] = useState<'listing' | 'draft'>('listing')
  const [isRelisting, setIsRelisting] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [isDeletingConversations, setIsDeletingConversations] = useState(false)
  const [isFetchingSoldItems, setIsFetchingSoldItems] = useState(false)
  const [isSoldItemsModalOpen, setIsSoldItemsModalOpen] = useState(false)
  const [isLikedItemsModalOpen, setIsLikedItemsModalOpen] = useState(false)
  const [isFetchingLikedItems, setIsFetchingLikedItems] = useState(false)
  const [likedItemsError, setLikedItemsError] = useState<string | null>(null)
  const [soldItems, setSoldItems] = useState<SoldItem[]>([])
  const [likedItems, setLikedItems] = useState<RecentlyLikedItem[]>([])
  const [isRelistModalOpen, setIsRelistModalOpen] = useState(false)
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false)
  const [isConversationDeleteModalOpen, setIsConversationDeleteModalOpen] = useState(false)
  const [relistOptions, setRelistOptions] = useState<RelistOptions>(defaultRelistOptions)

  useRouteChange()
  const onProfilePage = isOnProfilePage()
  const onInboxPage = isOnInboxPage()

  const relistEnabled = onProfilePage && selectedItemIds.size > 0
  const deleteEnabled = onProfilePage && selectedItemIds.size > 0
  const deleteConversationsEnabled = onInboxPage && selectedConversationIds.size > 0

  useEffect(() => {
    const clearSelection = () => {
      setSelectedConversationIds(new Set())
      document
        .querySelectorAll<HTMLInputElement>('.vtk-checkbox[data-conversation-id]')
        .forEach((checkbox) => {
          checkbox.checked = false
        })
    }
    window.addEventListener('locationchange', clearSelection)

    return () => window.removeEventListener('locationchange', clearSelection)
  }, [])

  useEffect(() => {
    if (!onProfilePage) {
      setSelectedItemIds(new Set())
      return
    }

    const cleanup = injectCheckboxes((itemId, selected) => {
      setSelectedItemIds((prev) => {
        const next = new Set(prev)
        selected ? next.add(itemId) : next.delete(itemId)
        return next
      })
    })

    return cleanup
  }, [onProfilePage])

  useEffect(() => {
    if (!onInboxPage) return

    const cleanup = injectConversationCheckboxes((conversationId, selected) => {
      setSelectedConversationIds((previous) => {
        const next = new Set(previous)
        if (selected) {
          next.add(conversationId)
        } else {
          next.delete(conversationId)
        }
        return next
      })
    })

    return cleanup
  }, [onInboxPage])

  function handleRelistOptionToggle(option: RelistBooleanOption) {
    setRelistOptions((prev) => ({
      ...prev,
      [option]: !prev[option],
    }))
  }

  function updateRelistOptionValue<K extends 'rotateAngle' | 'borderWidth' | 'borderColor' | 'textValue' | 'textColor' | 'textSize' | 'perspectiveSkew' | 'exposureValue'>(
    option: K,
    value: RelistOptions[K],
  ) {
    if (
      option === 'rotateAngle' ||
      option === 'perspectiveSkew' ||
      option === 'exposureValue' ||
      option === 'borderWidth' ||
      option === 'textSize'
    ) {
      const numericOption = option as
        | 'rotateAngle'
        | 'perspectiveSkew'
        | 'exposureValue'
        | 'borderWidth'
        | 'textSize'
      const nextValue = Number(value)
      const clampedValue = Number.isFinite(nextValue)
        ? clampPhotoEditValue(numericOption, nextValue)
        : photoEditLimits[numericOption].min

      setRelistOptions((prev) => ({
        ...prev,
        [option]: clampedValue as RelistOptions[K],
      }))
      return
    }

    setRelistOptions((prev) => ({
      ...prev,
      [option]: value,
    }))
  }

  function closeRelistModal() {
    setIsRelistModalOpen(false)
    setRelistOptions(defaultRelistOptions)
  }

  async function handleConfirmRelist() {
    const itemId = selectedItemIds.values().next().value

    if (!itemId || !relistEnabled) return

    setIsRelisting(true)
    setIsRelistModalOpen(false)

    try {
      await relistItem(itemId, relistOptions)
      window.location.reload()
    } finally {
      setIsRelisting(false)
      setRelistOptions(defaultRelistOptions)
    }
  }

  async function handleConfirmDelete() {
    const itemId = selectedItemIds.values().next().value

    if (!itemId || !deleteEnabled) return

    setIsDeleting(true)
    setIsDeleteModalOpen(false)

    try {
      if (deleteTarget === 'draft') {
        await deleteDraft(itemId)
      } else {
        await deleteItem(itemId)
      }
      setSelectedItemIds(new Set())
      window.location.reload()
    } finally {
      setIsDeleting(false)
    }
  }

  async function handleConfirmDeleteConversations() {
    if (!deleteConversationsEnabled) return

    setIsDeletingConversations(true)
    setIsConversationDeleteModalOpen(false)

    try {
      const conversationIds = Array.from(selectedConversationIds)
      const failures: Array<{ conversationId: string; error: unknown }> = []
      const concurrencyLimit = 3

      for (let index = 0; index < conversationIds.length; index += concurrencyLimit) {
        const batch = conversationIds.slice(index, index + concurrencyLimit)
        const results = await Promise.allSettled(
          batch.map((conversationId) => deleteConversation(conversationId)),
        )

        results.forEach((result, batchIndex) => {
          if (result.status === 'rejected') {
            failures.push({
              conversationId: batch[batchIndex],
              error: result.reason,
            })
          }
        })
      }

      setSelectedConversationIds(new Set())
      if (failures.length > 0) {
        console.error('Some conversations could not be deleted:', failures)
        const failedIds = failures.map(({ conversationId }) => conversationId).join('\n')
        window.alert(`Could not delete these conversations:\n${failedIds}\n\nThe inbox will refresh.`)
      }

      window.location.reload()
    } finally {
      setIsDeletingConversations(false)
    }
  }

  async function handleFetchSoldItems() {
    setIsSoldItemsModalOpen(true)
    setIsFetchingSoldItems(true)
    setSoldItems([])

    try {
      const response = await fetchSoldItems()
      const orders = Array.isArray(response?.my_orders)
        ? (response.my_orders as SoldItem[])
        : []

      setSoldItems(orders)
    } catch (error) {
      console.error('Sold items request failed:', error)
      setSoldItems([])
      window.alert(error instanceof Error ? error.message : 'Sold items request failed')
    } finally {
      setIsFetchingSoldItems(false)
    }
  }

  async function handleFetchLikedItems(): Promise<RecentlyLikedItem[]> {
    setIsLikedItemsModalOpen(true)
    setIsFetchingLikedItems(true)
    setLikedItemsError(null)

    try {
      const items = await fetchRecentlyLikedItems()
      setLikedItems(items)
      return items
    } catch (error) {
      setLikedItems([])
      setLikedItemsError(error instanceof Error ? error.message : 'Failed to load recent likes')
      return []
    } finally {
      setIsFetchingLikedItems(false)
    }
  }

  async function handleLoadItemLikes(item: RecentlyLikedItem): Promise<LikedByUser[]> {
    const inbox = await getInbox()
    const inboxConversations = inbox.conversations ?? []
    const distinctUsers = new Map<string, LikedByUser>()
    item.likes.forEach((like) => {
      if (like.vinted_user_id) distinctUsers.set(like.vinted_user_id, like)
    })

    const loadedUsers = new Map<string, LikedByUser>()
    const users = Array.from(distinctUsers.entries())
    for (let index = 0; index < users.length; index += 3) {
      const batch = users.slice(index, index + 3)
      const results = await Promise.all(batch.map(async ([userId, like]) => {
        try {
          return [userId, await fetchLikedUserDetails(item.id, like, inboxConversations)] as const
        } catch (error) {
          return [userId, {
            ...like,
            profile_lookup_error: error instanceof Error ? error.message : 'Profile lookup failed',
          }] as const
        }
      }))
      results.forEach(([userId, like]) => loadedUsers.set(userId, like))
    }

    return item.likes.map((like) => {
      if (!like.vinted_user_id) {
        return {
          ...like,
          profile_lookup_error: 'No user_id or offering_id in notification link',
        }
      }

      return loadedUsers.get(like.vinted_user_id) ?? like
    })
  }

  return (
    <>
      <button
        className={`toggle-icon ${isOpen ? 'is-open' : ''}`}
        onClick={() => setIsOpen((isOpen) => !isOpen)}
        aria-label="Open Vintify Toolkit"
      >
        {isOpen ? (
          <span className="toggle-icon-mark" aria-hidden="true">✕</span>
        ) : (
          <img
            className="toggle-v-logo"
            src={chrome.runtime.getURL(vInspiredMark.replace(/^\//, ''))}
            alt=""
            aria-hidden="true"
          />
        )}
      </button>

      {isOpen && (
        <div className="panel">
          <div className="panel-header">Vintify Toolkit</div>
          <div className="panel-body">
            <div className="menu-group">
              <div className="menu-group-label">{groupLabels.listings}</div>
              <button
                className="menu-item"
                onClick={() => setIsRelistModalOpen(true)}
                disabled={!relistEnabled}
              >
                {'Relist Item'}
              </button>
              <button
                className="menu-item"
                onClick={() => {
                  setDeleteTarget('listing')
                  setIsDeleteModalOpen(true)
                }}
                disabled={!deleteEnabled}
              >
                {'Delete Listing'}
              </button>
            </div>
            <div className="menu-group">
              <div className="menu-group-label">{groupLabels.drafts}</div>
              <button
                className="menu-item"
                onClick={() => {
                  setDeleteTarget('draft')
                  setIsDeleteModalOpen(true)
                }}
                disabled={!deleteEnabled}
              >
                {'Delete Draft'}
              </button>
            </div>
            <div className="menu-group">
              <div className="menu-group-label">Inbox</div>
              <button
                className="menu-item"
                onClick={() => setIsConversationDeleteModalOpen(true)}
                disabled={!deleteConversationsEnabled || isDeletingConversations}
              >
                Delete conversations
              </button>
            </div>
            <div className="menu-group">
              <div className="menu-group-label">{groupLabels.reports}</div>
              <button
                className="menu-item"
                onClick={handleFetchSoldItems}
                disabled={isFetchingSoldItems}
              >
                {isFetchingSoldItems ? 'Loading sold items...' : 'See sold items'}
              </button>
            </div>
            <div className="menu-group">
              <div className="menu-group-label">{groupLabels.alerts}</div>
              <button
                className="menu-item"
                onClick={handleFetchLikedItems}
                disabled={isFetchingLikedItems}
              >
                {isFetchingLikedItems ? 'Loading recent likes...' : 'Recently liked items'}
              </button>
            </div>
          </div>
        </div>
      )}

      <RelistModal
        isOpen={isRelistModalOpen}
        relistOptions={relistOptions}
        onClose={closeRelistModal}
        onConfirm={handleConfirmRelist}
        onToggleOption={handleRelistOptionToggle}
        onNumberChange={updateRelistOptionValue}
        onTextChange={updateRelistOptionValue}
      />

      <DeleteModal
        isOpen={isDeleteModalOpen}
        target={deleteTarget}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={handleConfirmDelete}
      />

      <ConversationDeleteModal
        isOpen={isConversationDeleteModalOpen}
        conversationCount={selectedConversationIds.size}
        onClose={() => setIsConversationDeleteModalOpen(false)}
        onConfirm={handleConfirmDeleteConversations}
      />

      <SoldItemsModal
        isOpen={isSoldItemsModalOpen}
        isLoading={isFetchingSoldItems}
        orders={soldItems}
        onClose={() => setIsSoldItemsModalOpen(false)}
      />

      <LikedItemsModal
        isOpen={isLikedItemsModalOpen}
        isLoading={isFetchingLikedItems}
        error={likedItemsError}
        items={likedItems}
        onClose={() => setIsLikedItemsModalOpen(false)}
        onRetry={handleFetchLikedItems}
        onLoadItemLikes={handleLoadItemLikes}
      />

      {(isRelisting || isDeleting || isDeletingConversations) && (
        <div className="loading-overlay">
          <div className="spinner" />
        </div>
      )}
    </>
  )
}