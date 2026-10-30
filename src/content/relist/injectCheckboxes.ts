// src/content/features/relist/injectCheckboxes.ts

const CHECKBOX_CLASS = 'vtk-checkbox'
const CHECKBOX_WRAPPER_CLASS = 'vtk-checkbox-wrapper'

export type SelectionChangeHandler = (itemId: string, selected: boolean) => void

export function injectCheckboxes(onSelectionChange: SelectionChangeHandler) {
  function processListings() {
    // match ONLY the exact container testid, e.g. "product-item-id-8693472287"
    // (excludes "...--image", "...--overlay-link", etc.)
    const candidates = document.querySelectorAll<HTMLElement>('[data-testid^="product-item-id-"]')

    candidates.forEach((container) => {
      const testId = container.getAttribute('data-testid') ?? ''
      const match = testId.match(/^product-item-id-(\d+)$/)
      if (!match) return // skip nested suffixed elements

      const itemId = match[1]

      // avoid double-injecting
      if (container.querySelector(`.${CHECKBOX_WRAPPER_CLASS}`)) return

      // anchor point: the overlay link's parent, which already has relative positioning
      const overlayLink = container.querySelector(
        `[data-testid="product-item-id-${itemId}--overlay-link"]`
      )
      const anchor = overlayLink?.parentElement
      if (!anchor) return

      const wrapper = document.createElement('label')
      wrapper.className = CHECKBOX_WRAPPER_CLASS

      const checkbox = document.createElement('input')
      checkbox.type = 'checkbox'
      checkbox.className = CHECKBOX_CLASS
      checkbox.dataset.itemId = itemId

      checkbox.addEventListener('click', (e) => {
        e.stopPropagation()
      })

      checkbox.addEventListener('change', (e) => {
        const target = e.target as HTMLInputElement
        onSelectionChange(itemId, target.checked)
      })

      wrapper.appendChild(checkbox)
      anchor.appendChild(wrapper)
    })
  }

  processListings()

  const observer = new MutationObserver(() => {
    processListings()
  })

  observer.observe(document.body, { childList: true, subtree: true })

  return () => {
    observer.disconnect()
    document.querySelectorAll(`.${CHECKBOX_WRAPPER_CLASS}`).forEach((el) => el.remove())
  }
}
