import { useState, useEffect } from 'react'
import vInspiredMark from '../assets/v-inspired-mark.svg'
import { groupLabels } from './menuOptions'
import { useRouteChange } from './hooks/useRouteChange'
import { isOnProfilePage } from './utils/pageContext'
import { injectCheckboxes } from './relist/injectCheckboxes'
import { DeleteModal } from './relist/DeleteModal'
import { RelistModal } from './relist/RelistModal'
import {
  defaultRelistOptions,
  relistItem,
  type RelistBooleanOption,
  type RelistOptions,
} from './features/relist/relistFlow'
import { clampPhotoEditValue, photoEditLimits } from './features/relist/editLimits'
import { deleteDraft, deleteItem } from './api/itemsActions'
import { getAccessState, getExtPayUser, openExtPayCheckout, type PaidAccessState } from './premium'

export default function Widget() {
  const [isOpen, setIsOpen] = useState(false)
  const [selectedItemIds, setSelectedItemIds] = useState<Set<string>>(new Set())
  const [deleteTarget, setDeleteTarget] = useState<'listing' | 'draft'>('listing')
  const [isRelisting, setIsRelisting] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [isRelistModalOpen, setIsRelistModalOpen] = useState(false)
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false)
  const [relistOptions, setRelistOptions] = useState<RelistOptions>(defaultRelistOptions)
  const [accessState, setAccessState] = useState<PaidAccessState | null>(null)

  useRouteChange()
  const onProfilePage = isOnProfilePage()

  const relistEnabled = onProfilePage && selectedItemIds.size > 0
  const deleteEnabled = onProfilePage && selectedItemIds.size > 0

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

  if (!accessState) {
    return (
      <div className="panel">
        <div className="panel-header">Vinted Toolkit</div>
        <div className="panel-body">
          <div className="menu-group">
            <div className="menu-group-label">Checking access…</div>
          </div>
        </div>
      </div>
    )
  }

  if (!accessState.canUse) {
    return (
      <div className="panel">
        <div className="panel-header">Vinted Toolkit</div>
        <div className="panel-body">
          <div className="menu-group">
            <div className="menu-group-label">Subscription required</div>
            <div className="menu-item" style={{ pointerEvents: 'none', opacity: 0.9 }}>
              {accessState.reason}
            </div>
            <button className="menu-item" onClick={() => void openExtPayCheckout()}>
              {accessState.status === 'trial' ? 'Manage subscription' : 'Upgrade access'}
            </button>
          </div>
        </div>
      </div>
    )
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

  async function handleCheckItemStats() {
    const itemId = selectedItemIds.values().next().value

    if (!itemId || !relistEnabled) return

    try {
      const stats = await getItemStats(itemId)
      console.log('Item stats response:', stats)
    } catch (error) {
      console.error('Failed to fetch item stats:', error)
    }
  }

  return (
    <>
      <button
        className={`toggle-icon ${isOpen ? 'is-open' : ''}`}
        onClick={() => setIsOpen((isOpen) => !isOpen)}
        aria-label="Open Vinted Toolkit"
      >
        {isOpen ? (
          <span className="toggle-icon-mark" aria-hidden="true">✕</span>
        ) : (
          <img
            className="toggle-v-logo"
            src={vInspiredMark}
            alt=""
            aria-hidden="true"
          />
        )}
      </button>

      {isOpen && (
        <div className="panel">
          <div className="panel-header">Vinted Toolkit</div>
          <div className="panel-body">
            <div className="menu-group">
              <div className="menu-group-label">{groupLabels.listings}</div>
              <button
                className="menu-item"
                onClick={handleCheckItemStats}
                disabled={!relistEnabled}
              >
                {'Check Item Stats'}
              </button>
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
              <div className="menu-group-label">{groupLabels.reports}</div>
            </div>
            <div className="menu-group">
              <div className="menu-group-label">{groupLabels.alerts}</div>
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

      {(isRelisting || isDeleting) && (
        <div className="loading-overlay">
          <div className="spinner" />
        </div>
      )}
    </>
  )
}