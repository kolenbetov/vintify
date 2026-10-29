type DeleteModalProps = {
  isOpen: boolean
  target: 'listing' | 'draft'
  onClose: () => void
  onConfirm: () => void
}

export function DeleteModal({ isOpen, target, onClose, onConfirm }: DeleteModalProps) {
  if (!isOpen) return null

  const targetLabel = target === 'draft' ? 'draft' : 'listing'

  return (
    <div className="relist-modal-backdrop" onClick={onClose}>
      <div className="relist-modal" onClick={(event) => event.stopPropagation()}>
        <div className="relist-modal-header">Delete {targetLabel}</div>

        <div className="relist-modal-body">

          <p className="confirmation-text">Deleting this {targetLabel} is final — the {targetLabel} and its 
photos will be permanently removed and cannot be restored.
            Are you sure you want to delete this {targetLabel}?</p>
        </div>

        <div className="relist-modal-actions">
          <button className="secondary-button" onClick={onClose}>
            Cancel
          </button>
          <button className="primary-button danger-button" onClick={onConfirm}>
            Delete
          </button>
        </div>
      </div>
    </div>
  )
}
