import { useState, useEffect } from 'react'
import { menuItems, groupLabels } from './menuOptions'
import { useRouteChange } from './hooks/useRouteChange'
import { isOnProfilePage } from './utils/pageContext'
import { injectCheckboxes } from './relist/injectCheckboxes'
import { relistItem } from './features/relist/relistFlow'

export default function Widget() {
  const [isOpen, setIsOpen] = useState(false)
  const [selectedItemIds, setSelectedItemIds] = useState<Set<string>>(new Set())
  const [isRelisting, setIsRelisting] = useState(false)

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

  async function handleRelistClick() {
    // TODO implement relit for multiple items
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
                <button
                  className="menu-item"
                  onClick={() => handleRelistClick()}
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

      {isRelisting && (
        <div className="loading-overlay">
          <div className="spinner" />
        </div>
      )}
    </>
  )
}