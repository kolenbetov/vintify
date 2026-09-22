import { createItem, getItem } from '../../api/itemsActions'
import { uploadAllPhotos } from '../../api/photos'
import { mapItemToDraftPayload } from './mapItemToDraft'

export async function relistItem(itemId: string) {
  const itemResponse = await getItem(itemId)
  const payload = mapItemToDraftPayload(itemResponse.item)

  const assignedPhotos = await uploadAllPhotos(itemResponse.item.photos)
  payload.draft.assigned_photos = assignedPhotos

  const result = await createItem(payload)

  // TODO: verify creation succeeded
  // TODO: delete original listing after successful relist
  return result
}