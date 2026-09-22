import type { VintedItemResponse, CreateItemPayload } from '../../types'

export function mapItemToDraftPayload(item: VintedItemResponse): CreateItemPayload {
    const uploadSessionId = crypto.randomUUID()

    console.log('Item data: ', item)
    console.log('Item price: ', item.price)
    console.log('Item currency: ', item.currency)

    return {
        draft: {
            id: null,
            currency: item.currency,
            temp_uuid: uploadSessionId,
            title: item.title,
            description: item.description,
            brand_id: item.brand_id ?? null,
            brand: item.brand_dto?.title ?? null,
            catalog_id: item.catalog_id,
            isbn: item.isbn ?? null,
            is_unisex: item.is_unisex,
            ai_photo: false,
            price: convertPriceToInteger(item.price),
            package_size_id: item.package_size_id,
            shipment_prices: { domestic: null, international: null },
            color_ids: buildColorIds(item),
            assigned_photos: [], // TODO: wire up once photo upload flow is built
            measurement_length: item.measurement_length ?? null,
            measurement_width: item.measurement_width ?? null,
            item_attributes: item.item_attributes ?? [],
            manufacturer: item.manufacturer ?? null,
            manufacturer_labelling: item.manufacturer_labelling ?? null,
        },
        push_up: false,
        parcel: null,
        upload_session_id: uploadSessionId,
    }
}

function buildColorIds(item: VintedItemResponse): number[] {
    return [item.color1_id, item.color2_id].filter((id): id is number => id != null)
}

function convertPriceToInteger(price: { amount: string }): number {
    console.log('Price: ', price)
    return Math.round(parseFloat(price.amount) * 100)
}