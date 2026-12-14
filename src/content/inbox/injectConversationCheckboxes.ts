const CONVERSATION_CHECKBOX_WRAPPER_CLASS = 'vtk-conversation-checkbox-wrapper'
const CONVERSATION_CONTAINER_CLASS = 'vtk-inbox-conversation'
const CONVERSATION_CONTAINER_SELECTOR =
  '[data-testid^="inbox-list-item-"][data-testid$="-container"]'

export type ConversationSelectionChangeHandler = (conversationId: string, selected: boolean) => void

export function injectConversationCheckboxes(onSelectionChange: ConversationSelectionChangeHandler) {
  function processConversations() {
    const containers = document.querySelectorAll<HTMLElement>(CONVERSATION_CONTAINER_SELECTOR)

    containers.forEach((container) => {
      const testId = container.getAttribute('data-testid') ?? ''
      const match = testId.match(/^inbox-list-item-([0-9a-f-]+)-container$/i)
      if (!match) return

      const conversationId = match[1]
      container.classList.add(CONVERSATION_CONTAINER_CLASS)
      if (container.querySelector(`.${CONVERSATION_CHECKBOX_WRAPPER_CLASS}`)) return

      const wrapper = document.createElement('label')
      wrapper.className = CONVERSATION_CHECKBOX_WRAPPER_CLASS

      const checkbox = document.createElement('input')
      checkbox.type = 'checkbox'
      checkbox.className = 'vtk-checkbox'
      checkbox.dataset.conversationId = conversationId
      checkbox.setAttribute('aria-label', 'Select conversation')

      checkbox.addEventListener('click', (event) => {
        event.stopPropagation()
      })

      checkbox.addEventListener('change', (event) => {
        const target = event.target as HTMLInputElement
        onSelectionChange(conversationId, target.checked)
      })

      wrapper.appendChild(checkbox)
      container.appendChild(wrapper)
    })
  }

  processConversations()

  const observer = new MutationObserver(processConversations)
  observer.observe(document.body, { childList: true, subtree: true })

  return () => {
    observer.disconnect()
    document.querySelectorAll(`.${CONVERSATION_CHECKBOX_WRAPPER_CLASS}`).forEach((element) => element.remove())
    document.querySelectorAll(`.${CONVERSATION_CONTAINER_CLASS}`).forEach((element) => {
      element.classList.remove(CONVERSATION_CONTAINER_CLASS)
    })
  }
}
