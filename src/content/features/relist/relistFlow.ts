import { createItem, getItem, deleteItem } from '../../api/itemsActions'
import { uploadAllPhotos } from '../../api/photos'
import { mapItemToDraftPayload } from './mapItemToDraft'

export async function relistItem(itemId: string) {
  const itemResponse = await getItem(itemId)
  const payload = mapItemToDraftPayload(itemResponse.item)

  const assignedPhotos = await uploadAllPhotos(itemResponse.item.photos)
  payload.draft.assigned_photos = assignedPhotos

  const result = await createItem(payload)

  if (result.draft?.id) {
    console.log(`Draft created with ID: ${result.draft.id}`)
    // TODO for now do not delete existing item automatically
    // deleteItem(itemId)
  } else {
    console.error('Failed to create draft')
  }
  
  return result
}