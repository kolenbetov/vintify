export const photoEditLimits = {
  rotateAngle: { min: -6, max: 6 },
  perspectiveSkew: { min: -0.12, max: 0.12 },
  exposureValue: { min: -0.3, max: 0.3 },
  borderWidth: { min: 1, max: 20 },
  textSize: { min: 10, max: 64 },
  textValue: { maxLength: 16 },
} as const

export function clampPhotoEditValue(key: keyof typeof photoEditLimits, value: number): number {
  if (key === 'textValue') {
    return value
  }

  const { min, max } = photoEditLimits[key]
  return Math.min(Math.max(value, min), max)
}
