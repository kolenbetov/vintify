import { createItem, getItem } from '../../api/itemsActions'
import { uploadAllPhotos } from '../../api/photos'
import { mapItemToDraftPayload } from './mapItemToDraft'

export type RelistBooleanOption = 'rotate' | 'flip' | 'perspective' | 'exposure' | 'border' | 'text'

export type RelistOptions = {
  rotate: boolean
  rotateAngle: number
  flip: boolean
  perspective: boolean
  perspectiveSkew: number
  exposure: boolean
  exposureValue: number
  border: boolean
  borderWidth: number
  borderColor: string
  text: boolean
  textValue: string
  textColor: string
  textSize: number
}

export const defaultRelistOptions: RelistOptions = {
  rotate: false,
  rotateAngle: 3,
  flip: false,
  perspective: false,
  perspectiveSkew: 0.05,
  exposure: false,
  exposureValue: 0.1,
  border: false,
  borderWidth: 4,
  borderColor: '#ffffff',
  text: false,
  textValue: '',
  textColor: '#ffffff',
  textSize: 24,
}

export async function relistItem(
  itemId: string,
  options: RelistOptions = defaultRelistOptions,
) {
  const itemResponse = await getItem(itemId)
  const payload = mapItemToDraftPayload(itemResponse.item)

  console.log('Relist options selected:', options)

  const photoEditOptions = {
    ...(options.rotate ? { rotateAngle: options.rotateAngle } : {}),
    ...(options.flip ? { flip: true } : {}),
    ...(options.perspective ? { perspectiveSkew: options.perspectiveSkew } : {}),
    ...(options.exposure ? { exposure: options.exposureValue } : {}),
    ...(options.border
      ? {
          borderWidth: options.borderWidth,
          borderColor: options.borderColor,
        }
      : {}),
    ...(options.text
      ? {
          textValue: options.textValue,
          textColor: options.textColor,
          textSize: options.textSize,
        }
      : {}),
  }

  const assignedPhotos = await uploadAllPhotos(itemResponse.item.photos, photoEditOptions)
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