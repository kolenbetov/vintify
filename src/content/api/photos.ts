import type { VintedPhoto } from './../types'
import { getCookie, getCsrfToken } from './auth'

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
  const response = await fetch('https://www.vinted.pl/api/v2/photos', {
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
 * Downloads and re-uploads every photo from an original item, in order,
 * returning the array ready to drop into a create-item payload's assigned_photos.
 */
export async function uploadAllPhotos(
  photos: VintedPhoto[]
) {
  const sorted = [...photos].sort((a, b) => a.image_no - b.image_no)

  const results: Array<{ id: number; orientation: number }> = []
  for (const photo of sorted) {
    const blob = await downloadPhotoBlob(photo)
    const filename = `photo_${photo.id}.jpg`
    const uploaded = await uploadPhoto(blob, filename)

    if (uploaded) {
      results.push(uploaded)
    }
  }

  return results
}