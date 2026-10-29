import { useState, useEffect } from 'react'
import vInspiredMark from '../assets/v-inspired-mark.svg'
import { menuItems, groupLabels } from './menuOptions'
import { useRouteChange } from './hooks/useRouteChange'
import { isOnProfilePage } from './utils/pageContext'
import { injectCheckboxes } from './relist/injectCheckboxes'
import { RelistModal } from './relist/RelistModal'
import {
  defaultRelistOptions,
  relistItem,
  type RelistBooleanOption,
  type RelistOptions,
} from './features/relist/relistFlow'
import { clampPhotoEditValue, photoEditLimits } from './features/relist/editLimits'

export default function Widget() {
  const [isOpen, setIsOpen] = useState(false)
  const [selectedItemIds, setSelectedItemIds] = useState<Set<string>>(new Set())
  const [isRelisting, setIsRelisting] = useState(false)
  const [isRelistModalOpen, setIsRelistModalOpen] = useState(false)
  const [relistOptions, setRelistOptions] = useState<RelistOptions>(defaultRelistOptions)

  useRouteChange()
  const onProfilePage = isOnProfilePage()

  const groups = Array.from(new Set(menuItems.map((i) => i.group)))
  const relistEnabled = onProfilePage && selectedItemIds.size > 0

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

  async function handleConfirmRelist() {
    const itemId = selectedItemIds.values().next().value

    if (!itemId || !relistEnabled || isRelisting) return

    setIsRelisting(true)
    setIsRelistModalOpen(false)

    try {
      const result = await relistItem(itemId, relistOptions)
      console.log('Relist succeeded:', result)
    } catch (err) {
      console.error('Relist failed:', err)
    } finally {
      setIsRelisting(false)
      setRelistOptions(defaultRelistOptions)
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
            {groups.map((group) => (
              <div key={group} className="menu-group">
                <div className="menu-group-label">{groupLabels[group]}</div>
                <button
                  className="menu-item"
                  onClick={() => setIsRelistModalOpen(true)}
                  disabled={!relistEnabled}
                >
                  {'Relist Item'}
                </button>
                {/* {menuItems
                  .filter((item) => item.group === group)
                  .map((item) => (
                    <button
                      key={item.id}
                      className="menu-item"
                      onClick={() => handleSelect(selectedItemIds)}
                      disabled
                    >
                      {item.label}
                    </button>
                  ))} */}
              </div>
            ))}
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

      {isRelisting && (
        <div className="loading-overlay">
          <div className="spinner" />
        </div>
      )}
    </>
  )
}