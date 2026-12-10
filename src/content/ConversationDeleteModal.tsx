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
  if (!isOpen) return null

  const isPlural = conversationCount !== 1

  return (
    <div className="conversation-delete-backdrop" onClick={onClose}>
      <div
        className="conversation-delete-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="conversation-delete-title"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="conversation-delete-title">
          Delete {isPlural ? 'conversations' : 'conversation'}?
        </h2>
        <p>This action cannot be undone.</p>
        <button className="conversation-delete-confirm" onClick={onConfirm}>
          Yes, delete
        </button>
        <button className="conversation-delete-cancel" onClick={onClose}>
          No, cancel
        </button>
      </div>
    </div>
  )
}
