import { getCookie, getCsrfToken } from './auth'

// const CREATE_NEW_ITEM_URL = 'https://www.vinted.pl/api/v2/item_upload/items'
const CREATE_DRAFT_ITEM_URL = 'https://www.vinted.pl/api/v2/item_upload/drafts'
const DELETE_ITEM_URL = 'https://www.vinted.pl/api/v2/items'
const DELETE_DRAFT_URL = 'https://www.vinted.pl/api/v2/item_upload/drafts'
const RETRIEVE_ITEM_URL = 'https://www.vinted.pl/api/v2/item_upload/items'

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

export async function getItemStats(itemId: string) {
  console.log('Content script: calling background for item stats', itemId)

  const response = await chrome.runtime.sendMessage({
    type: 'ITEM_STATS_FETCH',
    itemId,
  })

  console.log('Content script: background response', response)

  if (!response?.ok) {
    throw new Error(response?.error ?? 'Unknown error while fetching item stats')
  }

  return response.result
} 