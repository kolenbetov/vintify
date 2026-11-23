import { getCookie, getCsrfToken } from './auth'

// const CREATE_NEW_ITEM_URL = 'https://www.vinted.pl/api/v2/item_upload/items'
const CREATE_DRAFT_ITEM_URL = 'https://www.vinted.pl/api/v2/item_upload/drafts'
const DELETE_ITEM_URL = 'https://www.vinted.pl/api/v2/items'
const DELETE_DRAFT_URL = 'https://www.vinted.pl/api/v2/item_upload/drafts'
const RETRIEVE_ITEM_URL = 'https://www.vinted.pl/api/v2/item_upload/items'
const SOLD_ITEMS_URL = 'https://api.vinted.pl/escrow-orders/api/v2/current-user/escrow-orders'

export async function createItem(payload: unknown) {
  const csrfToken = getCsrfToken()
  const anonId = getCookie('anon_id')

  if (!csrfToken || !anonId) {
    throw new Error('Missing Vinted auth context for item creation')
  }

  const response = await fetch(CREATE_DRAFT_ITEM_URL, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'x-csrf-token': csrfToken,
      'x-anon-id': anonId,
    },
    body: JSON.stringify(payload),
  })

  if (!response.ok) {
    const errorText = await response.text()
    throw new Error(`Create failed: ${response.status}, ${errorText}`)
  }

  return response.json()
}

export async function deleteItem(itemId: string) {
  const csrfToken = getCsrfToken()
  const anonId = getCookie('anon_id')

  if (!csrfToken || !anonId) {
    throw new Error('Missing Vinted auth context for item deletion')
  }

  const response = await fetch(`${DELETE_ITEM_URL}/${itemId}/delete`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'x-csrf-token': csrfToken,
      'x-anon-id': anonId,
    },
  })

  if (!response.ok) {
    const errorText = await response.text()
    throw new Error(`Delete failed: ${response.status}, ${errorText}`)
  }

  return response.json()
}

export async function deleteDraft(itemId: string) {
  const csrfToken = getCsrfToken()
  const anonId = getCookie('anon_id')

  if (!csrfToken || !anonId) {
    throw new Error('Missing Vinted auth context for draft deletion')
  }

  const response = await fetch(`${DELETE_DRAFT_URL}/${itemId}`, {
    method: 'DELETE',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'x-csrf-token': csrfToken,
      'x-anon-id': anonId,
    },
  })

  if (!response.ok) {
    const errorText = await response.text()
    throw new Error(`Delete draft failed: ${response.status}, ${errorText}`)
  }

  return response.json()
}

export async function getItem(itemId: string) {
  const anonId = getCookie('anon_id')

  if (!anonId) {
    throw new Error('Missing anon_id for item retrieval')
  }

  const response = await fetch(`${RETRIEVE_ITEM_URL}/${itemId}`, {
    method: 'GET',
    credentials: 'include',
    headers: {
      Accept: 'application/json, text/plain, */*',
      'x-anon-id': anonId,
      'x-enable-multiple-size-groups': 'true',
    },
  })

  if (!response.ok) {
    const errorText = await response.text()
    throw new Error(`Retrieve failed: ${response.status}, ${errorText}`)
  }

  return response.json()
}

export async function fetchSoldItems(page = 1, perPage = 20, type: 'sold' | 'bought' = 'sold') {
  const anonId = getCookie('anon_id')

  if (!anonId) {
    throw new Error('Missing anon_id for sold items retrieval')
  }

  const firstPageResponse = await fetch(`${SOLD_ITEMS_URL}?${new URLSearchParams({
    page: String(page),
    per_page: String(perPage),
    type,
  })}`, {
    method: 'GET',
    credentials: 'include',
    headers: {
      Accept: 'application/json, text/plain, */*',
      'x-anon-id': anonId,
    },
  })

  if (!firstPageResponse.ok) {
    const errorText = await firstPageResponse.text()
    throw new Error(`Sold items request failed: ${firstPageResponse.status}, ${errorText}`)
  }

  const firstPageData = await firstPageResponse.json()
  const totalPages = Number(firstPageData?.pagination?.total_pages ?? page)
  const allOrders = Array.isArray(firstPageData?.my_orders) ? [...firstPageData.my_orders] : []

  for (let currentPage = page + 1; currentPage <= totalPages; currentPage += 1) {
    const response = await fetch(`${SOLD_ITEMS_URL}?${new URLSearchParams({
      page: String(currentPage),
      per_page: String(perPage),
      type,
    })}`, {
      method: 'GET',
      credentials: 'include',
      headers: {
        Accept: 'application/json, text/plain, */*',
        'x-anon-id': anonId,
      },
    })

    if (!response.ok) {
      const errorText = await response.text()
      throw new Error(`Sold items request failed: ${response.status}, ${errorText}`)
    }

    const data = await response.json()
    if (Array.isArray(data?.my_orders)) {
      allOrders.push(...data.my_orders)
    }
  }

  return {
    ...firstPageData,
    my_orders: allOrders,
  }
} 