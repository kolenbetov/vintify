import { useState, useEffect } from 'react'
import { menuItems, groupLabels } from './menuOptions'
import { useRouteChange } from './hooks/useRouteChange'
import { hasUploadedPhotos, isOnNewItemPage, isOnProfilePage } from './utils/pageContext'
import { injectCheckboxes } from './relist/injectCheckboxes'
import { relistItem } from './features/relist/relistFlow'
import { applyGeneratedDraftToPage, generateItemDescriptionFromPage } from './features/itemDescription/generateItemDescription'

export default function Widget() {
  const [isOpen, setIsOpen] = useState(false)
  const [selectedItemIds, setSelectedItemIds] = useState<Set<string>>(new Set())
  const [isRelisting, setIsRelisting] = useState(false)
  const [hasPhotos, setHasPhotos] = useState(false)

  useRouteChange()
  const onProfilePage = isOnProfilePage()
  const onNewItemPage = isOnNewItemPage()

  useEffect(() => {
    if (!onNewItemPage) {
      setHasPhotos(false)
      return
    }

    const syncPhotosState = () => setHasPhotos(hasUploadedPhotos())
    syncPhotosState()

    const observer = new MutationObserver(() => {
      syncPhotosState()
    })

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['src', 'value'],
    })

    return () => observer.disconnect()
  }, [onNewItemPage])

  const canGenerateItemDescription = onNewItemPage && hasPhotos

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

  async function handleRelistClick() {
    const itemId = selectedItemIds.values().next().value

    if (itemId) {
      if (!relistEnabled || selectedItemIds.size === 0 || isRelisting) return

      setIsRelisting(true)
      try {
        const result = await relistItem(itemId)
        console.log('Relist succeeded:', result)
      } catch (err) {
        console.error('Relist failed:', err)
      } finally {
        setIsRelisting(false)
      }
    }
  }

  async function handleGenerateItemDescriptionClick() {
    if (!canGenerateItemDescription || isRelisting) return

    setIsRelisting(true)

    try {
      const result = await generateItemDescriptionFromPage()
      applyGeneratedDraftToPage(result)
      console.log('Generated item draft:', result)
    } catch (error) {
      console.error('Failed to generate item description:', error)
    } finally {
      setIsRelisting(false)
    }
  }

  return (
    <>
      <button
        className="toggle-icon"
        onClick={() => setIsOpen((isOpen) => !isOpen)}
        aria-label="Open Vinted Toolkit"
      >
        {isOpen ? '✕' : '🧦'}
      </button>

      {isOpen && (
        <div className="panel">
          <div className="panel-header">Vinted Toolkit</div>
          <div className="panel-body">
            {groups.map((group) => (
              <div key={group} className="menu-group">
                <div className="menu-group-label">{groupLabels[group]}</div>

                {menuItems
                  .filter((item) => item.group === group)
                  .map((item) => {
                    const isRelistItem = item.id === 'create' || item.id === 'edit'
                    const isGenerateDescription = item.id === 'generate-item-description'

                    const disabled =
                      (isRelistItem && !relistEnabled) ||
                      (isGenerateDescription && !canGenerateItemDescription)

                    const onClick = isRelistItem
                      ? handleRelistClick
                      : isGenerateDescription
                        ? handleGenerateItemDescriptionClick
                        : undefined

                    return (
                      <button
                        key={item.id}
                        className="menu-item"
                        onClick={onClick}
                        disabled={disabled || !onClick}
                      >
                        {item.label}
                      </button>
                    )
                  })}
              </div>
            ))}
          </div>
        </div>
      )}

      {isRelisting && (
        <div className="loading-overlay">
          <div className="spinner" />
        </div>
      )}
    </>
  )
}