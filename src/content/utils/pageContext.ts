export function isOnProfilePage(): boolean {
  return /\/member\/\d+/.test(window.location.pathname)
}

export function isOnNewItemPage(): boolean {
  return /^(?:\/[a-z]{2})?\/items\/new\/?$/i.test(window.location.pathname)
}

export function hasUploadedPhotos(): boolean {
  const fileInputs = Array.from(document.querySelectorAll<HTMLInputElement>('input[type="file"]'))

  if (fileInputs.some((input) => input.files && input.files.length > 0)) {
    return true
  }

  if (fileInputs.some((input) => typeof input.value === 'string' && input.value.trim().length > 0)) {
    return true
  }

  const capturedPhotos = Array.isArray((window as Window & { __vintifyCapturedPhotoFiles?: File[] }).__vintifyCapturedPhotoFiles)
    ? (window as Window & { __vintifyCapturedPhotoFiles?: File[] }).__vintifyCapturedPhotoFiles ?? []
    : []

  if (capturedPhotos.length > 0) {
    return true
  }

  return false
}