import { clampPhotoEditValue } from '../features/relist/editLimits'
import type { VintedPhoto } from './../types'
import { getCookie, getCsrfToken } from './auth'

const PHOTO_UPLOAD_URL = 'https://www.vinted.pl/api/v2/photos'

/**
 * Downloads the original photo's image bytes from Vinted's CDN.
 */
async function downloadPhotoBlob(photo: VintedPhoto): Promise<Blob> {
  const response = await fetch(photo.full_size_url)
  if (!response.ok) {
    throw new Error(`Failed to download photo ${photo.id}: ${response.status}`)
  }
  return response.blob()
}

/**
 * Uploads a single photo blob to Vinted, returning the new photo's id + orientation
 * to be used in a create-item payload's assigned_photos array.
 */
async function uploadPhoto(
  blob: Blob,
  filename: string
){
  const csrfToken = getCsrfToken()
  const anonId = getCookie('anon_id')
  const formData = new FormData()
  formData.append('photo[type]', 'item')
  formData.append('photo[file]', blob, filename)
  formData.append('photo[temp_uuid]', crypto.randomUUID())

  if (csrfToken && anonId) {
  const response = await fetch(PHOTO_UPLOAD_URL, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'x-csrf-token': csrfToken,
      'x-anon-id': anonId,
    },
    body: formData,
  })
  
  if (!response.ok) {
    throw new Error(`Photo upload failed: ${response.status} ${await response.text()}`)
  }

  const json = await response.json()
  return { id: json.id, orientation: json.orientation ?? 0 }}
}

/**
 * Rotates a photo blob by an angle using the browser canvas API.
 */
async function rotatePhotoBlob(blob: Blob, angle: number): Promise<Blob> {
  const url = URL.createObjectURL(blob)

  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = () => reject(new Error('Failed to load photo for rotation'))
      img.src = url
    })

    const radians = (angle * Math.PI) / 180
    const sin = Math.abs(Math.sin(radians))
    const cos = Math.abs(Math.cos(radians))
    const rotatedWidth = Math.ceil(image.width * cos + image.height * sin)
    const rotatedHeight = Math.ceil(image.width * sin + image.height * cos)

    const canvas = document.createElement('canvas')
    canvas.width = rotatedWidth
    canvas.height = rotatedHeight

    const context = canvas.getContext('2d')
    if (!context) {
      throw new Error('Canvas 2D context is unavailable')
    }

    context.translate(canvas.width / 2, canvas.height / 2)
    context.rotate(radians)
    context.drawImage(image, -image.width / 2, -image.height / 2)

    const rotatedBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((result) => {
        if (!result) {
          reject(new Error('Failed to export rotated photo'))
          return
        }
        resolve(result)
      }, 'image/jpeg', 0.92)
    })

    return rotatedBlob
  } finally {
    URL.revokeObjectURL(url)
  }
}

export type PhotoEditOptions = {
  rotateAngle?: number
  flip?: boolean
  perspectiveSkew?: number
  exposure?: number
  borderWidth?: number
  borderColor?: string
  textValue?: string
  textColor?: string
  textSize?: number
}

async function addBorderToPhotoBlob(blob: Blob, borderWidth: number, borderColor: string): Promise<Blob> {
  const url = URL.createObjectURL(blob)

  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = () => reject(new Error('Failed to load photo for border'))
      img.src = url
    })

    const canvas = document.createElement('canvas')
    canvas.width = image.width + borderWidth * 2
    canvas.height = image.height + borderWidth * 2

    const context = canvas.getContext('2d')
    if (!context) {
      throw new Error('Canvas 2D context is unavailable')
    }

    context.fillStyle = borderColor
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(image, borderWidth, borderWidth)

    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((result) => {
        if (!result) {
          reject(new Error('Failed to export bordered photo'))
          return
        }
        resolve(result)
      }, 'image/jpeg', 0.92)
    })
  } finally {
    URL.revokeObjectURL(url)
  }
}

async function addTextToPhotoBlob(
  blob: Blob,
  text: string,
  color: string,
  size: number,
): Promise<Blob> {
  if (!text.trim()) {
    return blob
  }

  const url = URL.createObjectURL(blob)

  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = () => reject(new Error('Failed to load photo for text overlay'))
      img.src = url
    })

    const canvas = document.createElement('canvas')
    canvas.width = image.width
    canvas.height = image.height

    const context = canvas.getContext('2d')
    if (!context) {
      throw new Error('Canvas 2D context is unavailable')
    }

    context.drawImage(image, 0, 0)

    context.font = `${Math.max(12, size)}px sans-serif`
    context.fillStyle = color
    context.textBaseline = 'bottom'
    context.textAlign = 'right'

    const padding = 18
    context.fillText(text, canvas.width - padding, canvas.height - padding)

    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((result) => {
        if (!result) {
          reject(new Error('Failed to export text overlay photo'))
          return
        }
        resolve(result)
      }, 'image/jpeg', 0.92)
    })
  } finally {
    URL.revokeObjectURL(url)
  }
}

async function flipPhotoBlob(blob: Blob): Promise<Blob> {
  const url = URL.createObjectURL(blob)

  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = () => reject(new Error('Failed to load photo for flip'))
      img.src = url
    })

    const canvas = document.createElement('canvas')
    canvas.width = image.width
    canvas.height = image.height

    const context = canvas.getContext('2d')
    if (!context) {
      throw new Error('Canvas 2D context is unavailable')
    }

    context.translate(canvas.width, 0)
    context.scale(-1, 1)
    context.drawImage(image, 0, 0)

    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((result) => {
        if (!result) {
          reject(new Error('Failed to export flipped photo'))
          return
        }
        resolve(result)
      }, 'image/jpeg', 0.92)
    })
  } finally {
    URL.revokeObjectURL(url)
  }
}

async function skewPerspectivePhotoBlob(blob: Blob, skew: number): Promise<Blob> {
  const url = URL.createObjectURL(blob)

  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = () => reject(new Error('Failed to load photo for perspective tweak'))
      img.src = url
    })

    const amount = clampPhotoEditValue('perspectiveSkew', skew)
    const canvas = document.createElement('canvas')
    canvas.width = image.width
    canvas.height = image.height

    const context = canvas.getContext('2d')
    if (!context) {
      throw new Error('Canvas 2D context is unavailable')
    }

    context.clearRect(0, 0, canvas.width, canvas.height)
    context.transform(1, 0, amount, 1, 0, 0)
    context.drawImage(image, 0, 0)

    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((result) => {
        if (!result) {
          reject(new Error('Failed to export skewed photo'))
          return
        }
        resolve(result)
      }, 'image/jpeg', 0.92)
    })
  } finally {
    URL.revokeObjectURL(url)
  }
}

async function applyExposure(blob: Blob, exposure: number): Promise<Blob> {
  const url = URL.createObjectURL(blob)

  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = () => reject(new Error('Failed to load photo for exposure adjustment'))
      img.src = url
    })

    const canvas = document.createElement('canvas')
    canvas.width = image.width
    canvas.height = image.height

    const context = canvas.getContext('2d')
    if (!context) {
      throw new Error('Canvas 2D context is unavailable')
    }

    context.drawImage(image, 0, 0)
    const imageData = context.getImageData(0, 0, canvas.width, canvas.height)
    const data = imageData.data
    const factor = Math.max(0.7, Math.min(1.4, 1 + exposure))

    for (let i = 0; i < data.length; i += 4) {
      data[i] = Math.min(255, Math.max(0, data[i] * factor))
      data[i + 1] = Math.min(255, Math.max(0, data[i + 1] * factor))
      data[i + 2] = Math.min(255, Math.max(0, data[i + 2] * factor))
    }

    context.putImageData(imageData, 0, 0)

    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((result) => {
        if (!result) {
          reject(new Error('Failed to export exposed photo'))
          return
        }
        resolve(result)
      }, 'image/jpeg', 0.92)
    })
  } finally {
    URL.revokeObjectURL(url)
  }
}

/**
 * Downloads and re-uploads every photo from an original item, in order,
 * returning the array ready to drop into a create-item payload's assigned_photos.
 */
export async function uploadAllPhotos(
  photos: VintedPhoto[],
  options: PhotoEditOptions = {},
) {
  const sorted = [...photos].sort((a, b) => a.image_no - b.image_no)

  const results: Array<{ id: number; orientation: number }> = []
  for (const [index, photo] of sorted.entries()) {
    let blob = await downloadPhotoBlob(photo)

    if (options.rotateAngle && Number.isFinite(options.rotateAngle)) {
      blob = await rotatePhotoBlob(blob, options.rotateAngle)
    }

    if (options.flip) {
      blob = await flipPhotoBlob(blob)
    }

    if (typeof options.perspectiveSkew === 'number' && Number.isFinite(options.perspectiveSkew)) {
      blob = await skewPerspectivePhotoBlob(blob, options.perspectiveSkew)
    }

    if (typeof options.exposure === 'number' && Number.isFinite(options.exposure)) {
      blob = await applyExposure(blob, options.exposure)
    }

    if (options.borderWidth && Number.isFinite(options.borderWidth) && options.borderColor) {
      blob = await addBorderToPhotoBlob(blob, Number(options.borderWidth), options.borderColor)
    }

    const isMainPhoto = index === 0
    if (isMainPhoto && options.textValue && options.textColor && Number.isFinite(options.textSize ?? 0)) {
      blob = await addTextToPhotoBlob(
        blob,
        options.textValue,
        options.textColor,
        Number(options.textSize ?? 24),
      )
    }

    const filename = `photo_${photo.id}.jpg`
    const uploaded = await uploadPhoto(blob, filename)

    if (uploaded) {
      results.push(uploaded)
    }
  }

  return results
}