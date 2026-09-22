export interface VintedItemResponse {
  id: number
  title: string
  color1_id: number | null
  color2_id: number | null
  size_id: number | null
  catalog_id: number
  is_unisex: boolean
  package_size_id: number
  brand_id: number
  description: string
  currency: string
  price: { amount: string; currency_code: string }
  isbn: string | null
  measurement_width: number | null
  measurement_length: number | null
  item_attributes: Array<{ code: string; ids: number[] }>
  brand_dto: { id: number; title: string } | null
  manufacturer: string | null
  manufacturer_labelling: string | null
  photos: Array<{ id: number; image_no: number }>
}

export interface CreateItemPayload {
  draft: {
    id: null
    currency: string
    temp_uuid: string
    title: string
    description: string
    brand_id: number | null
    brand: string | null
    catalog_id: number
    isbn: string | null
    is_unisex: boolean
    ai_photo: boolean
    price: number
    package_size_id: number
    shipment_prices: { domestic: null; international: null }
    color_ids: number[]
    assigned_photos: Array<{ id: number; orientation: number }>
    measurement_length: number | null
    measurement_width: number | null
    item_attributes: Array<{ code: string; ids: number[] }>
    manufacturer: string | null
    manufacturer_labelling: string | null
  }
  push_up: boolean
  parcel: null
  upload_session_id: string
}

export interface VintedPhoto {
  id: number
  image_no: number
  full_size_url: string
}