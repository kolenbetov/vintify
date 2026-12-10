import { useEffect, useRef } from 'react'

type ConversationDeleteModalProps = {
  isOpen: boolean
  conversationCount: number
  onClose: () => void
  onConfirm: () => void
}

export function ConversationDeleteModal({
  isOpen,
  conversationCount,
  onClose,
  onConfirm,
}: ConversationDeleteModalProps) {
  const cancelButtonRef = useRef<HTMLButtonElement>(null)
  const onCloseRef = useRef(onClose)

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    if (!isOpen) return
    const previouslyFocusedElement = document.activeElement
    cancelButtonRef.current?.focus()

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault()
        onCloseRef.current()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      if (previouslyFocusedElement instanceof HTMLElement) {
        previouslyFocusedElement.focus()
      }
    }
  }, [isOpen])

  if (!isOpen) return null

  const isPlural = conversationCount !== 1

  return (
    <div className="conversation-delete-backdrop" onClick={onClose}>
      <div
        className="conversation-delete-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="conversation-delete-title"
        aria-describedby="conversation-delete-description"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="conversation-delete-title">
          Delete {isPlural ? 'conversations' : 'conversation'}?
        </h2>
        <p id="conversation-delete-description">This action cannot be undone.</p>
        <button className="conversation-delete-confirm" onClick={onConfirm}>
          Yes, delete
        </button>
        <button
          ref={cancelButtonRef}
          className="conversation-delete-cancel"
          onClick={onClose}
        >
          No, cancel
        </button>
      </div>
    </div>
  )
}
