import { photoEditLimits } from '../features/relist/editLimits'
import type { RelistBooleanOption, RelistOptions } from '../features/relist/relistFlow'

type RelistModalProps = {
  isOpen: boolean
  relistOptions: RelistOptions
  onClose: () => void
  onConfirm: () => void
  onToggleOption: (option: RelistBooleanOption) => void
  onNumberChange: <K extends 'rotateAngle' | 'borderWidth' | 'textSize' | 'perspectiveSkew' | 'exposureValue'>(
    option: K,
    value: RelistOptions[K],
  ) => void
  onTextChange: <K extends 'borderColor' | 'textColor' | 'textValue'>(
    option: K,
    value: RelistOptions[K],
  ) => void
}

export function RelistModal({
  isOpen,
  relistOptions,
  onClose,
  onConfirm,
  onToggleOption,
  onNumberChange,
  onTextChange,
}: RelistModalProps) {
  if (!isOpen) return null

  return (
    <div className="relist-modal-backdrop" onClick={onClose}>
      <div className="relist-modal" onClick={(event) => event.stopPropagation()}>
        <div className="relist-modal-header">Relist item</div>

        <div className="relist-modal-body">
          <div className="photo-edit-section">
            <div className="photo-edit-title">Edit photo options</div>
            <p className="photo-edit-help">
              If an item is uploaded with the exact same photos, it can be treated as a duplicate,
              and in some cases the account may be restricted or banned. We strongly recommend
              making at least a small edit before relisting.
            </p>
          </div>

          <div className="option-group">
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={relistOptions.rotate}
                onChange={() => onToggleOption('rotate')}
              />
              <span>Add Rotation</span>
            </label>

            {relistOptions.rotate && (
              <div className="option-input-row">
                <label htmlFor="rotation-angle">Rotation angle</label>
                <input
                  id="rotation-angle"
                  type="number"
                  min={photoEditLimits.rotateAngle.min}
                  max={photoEditLimits.rotateAngle.max}
                  step={1}
                  value={relistOptions.rotateAngle}
                  onChange={(event) => onNumberChange('rotateAngle', Number(event.target.value))}
                />
              </div>
            )}
          </div>

          <div className="option-group">
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={relistOptions.flip}
                onChange={() => onToggleOption('flip')}
              />
              <span>Add Flip</span>
            </label>
          </div>

          <div className="option-group">
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={relistOptions.perspective}
                onChange={() => onToggleOption('perspective')}
              />
              <span>Add Perspective</span>
            </label>

            {relistOptions.perspective && (
              <div className="option-input-row">
                <label htmlFor="perspective-skew">Perspective skew</label>
                <input
                  id="perspective-skew"
                  type="number"
                  min={photoEditLimits.perspectiveSkew.min}
                  max={photoEditLimits.perspectiveSkew.max}
                  step={0.01}
                  value={relistOptions.perspectiveSkew}
                  onChange={(event) => onNumberChange('perspectiveSkew', Number(event.target.value))}
                />
              </div>
            )}
          </div>

          <div className="option-group">
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={relistOptions.exposure}
                onChange={() => onToggleOption('exposure')}
              />
              <span>Add Exposure</span>
            </label>

            {relistOptions.exposure && (
              <div className="option-input-row">
                <label htmlFor="exposure-level">Exposure level</label>
                <input
                  id="exposure-level"
                  type="number"
                  min={photoEditLimits.exposureValue.min}
                  max={photoEditLimits.exposureValue.max}
                  step={0.05}
                  value={relistOptions.exposureValue}
                  onChange={(event) => onNumberChange('exposureValue', Number(event.target.value))}
                />
              </div>
            )}
          </div>

          <div className="option-group">
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={relistOptions.border}
                onChange={() => onToggleOption('border')}
              />
              <span>Add Border</span>
            </label>

            {relistOptions.border && (
              <div className="option-input-stack">
                <div className="option-input-row">
                  <label htmlFor="border-width">Border width</label>
                  <input
                    id="border-width"
                    type="number"
                    min={photoEditLimits.borderWidth.min}
                    max={photoEditLimits.borderWidth.max}
                    step={1}
                    value={relistOptions.borderWidth}
                    onChange={(event) => onNumberChange('borderWidth', Number(event.target.value))}
                  />
                </div>

                <div className="option-input-row color-row">
                  <label htmlFor="border-color">Border color</label>
                  <input
                    id="border-color"
                    type="color"
                    value={relistOptions.borderColor}
                    onChange={(event) => onTextChange('borderColor', event.target.value)}
                  />
                </div>
              </div>
            )}
          </div>

          <div className="option-group">
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={relistOptions.text}
                onChange={() => onToggleOption('text')}
              />
              <span>Add Text</span>
            </label>

            {relistOptions.text && (
              <div className="option-input-stack">
                <div className="option-input-row">
                  <label htmlFor="photo-text">Text</label>
                  <input
                    id="photo-text"
                    type="text"
                    maxLength={photoEditLimits.textValue.maxLength}
                    value={relistOptions.textValue}
                    onChange={(event) => onTextChange('textValue', event.target.value)}
                    placeholder={`Max ${photoEditLimits.textValue.maxLength} chars`}
                  />
                </div>

                <div className="option-input-row color-row">
                  <label htmlFor="text-color">Text color</label>
                  <input
                    id="text-color"
                    type="color"
                    value={relistOptions.textColor}
                    onChange={(event) => onTextChange('textColor', event.target.value)}
                  />
                </div>

                <div className="option-input-row">
                  <label htmlFor="text-size">Text size</label>
                  <input
                    id="text-size"
                    type="number"
                    min={photoEditLimits.textSize.min}
                    max={photoEditLimits.textSize.max}
                    step={1}
                    value={relistOptions.textSize}
                    onChange={(event) => onNumberChange('textSize', Number(event.target.value))}
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="relist-modal-actions">
          <button className="secondary-button" onClick={onClose}>
            Cancel
          </button>
          <button className="primary-button" onClick={onConfirm}>
            Relist
          </button>
        </div>
      </div>
    </div>
  )
}
