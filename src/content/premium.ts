export type ExtPaySubscriptionStatus = 'active' | 'past_due' | 'canceled'

export type ExtPayUser = {
  paid: boolean
  paidAt?: Date | string | null
  email?: string | null
  installedAt?: Date | string | null
  trialStartedAt?: Date | string | null
  plan?: {
    unitAmountCents?: number
    currency?: string
    nickname?: string | String | null
    intervalCount?: number | null
    interval?: string | null
  } | null
  subscriptionStatus?: ExtPaySubscriptionStatus | null
  subscriptionCancelAt?: Date | string | null
}

export type PaidAccessState = {
  status: 'active' | 'trial' | 'past_due' | 'canceled' | 'inactive' | 'unknown'
  canUse: boolean
  reason: string
}

async function askBackground<T>(type: string, payload?: Record<string, unknown>): Promise<T | null> {
  try {
    const response = await chrome.runtime.sendMessage({ type, ...payload })

    if (!response?.ok) {
      return null
    }

    return response as T
  } catch {
    return null
  }
}

export async function getExtPayUser(): Promise<ExtPayUser | null> {
  const response = await askBackground<{ user?: ExtPayUser }>('EXTPAY_GET_USER')
  return response?.user ?? null
}

export function getAccessState(user: ExtPayUser | null): PaidAccessState {
  if (!user) {
    return {
      status: 'inactive',
      canUse: false,
      reason: 'No paid user record found',
    }
  }

  if (user.trialStartedAt) {
    return {
      status: 'trial',
      canUse: true,
      reason: 'Free trial is active',
    }
  }

  if (user.subscriptionStatus === 'active' || user.paid === true) {
    return {
      status: 'active',
      canUse: true,
      reason: 'Subscription is active',
    }
  }

  if (user.subscriptionStatus === 'past_due') {
    return {
      status: 'past_due',
      canUse: false,
      reason: 'Payment is past due',
    }
  }

  if (user.subscriptionStatus === 'canceled') {
    return {
      status: 'canceled',
      canUse: false,
      reason: 'Subscription has ended',
    }
  }

  if (user.paid === false) {
    return {
      status: 'inactive',
      canUse: false,
      reason: 'Paid access is required',
    }
  }

  return {
    status: 'unknown',
    canUse: false,
    reason: 'Subscription state is unknown',
  }
}

export async function openExtPayCheckout(): Promise<void> {
  await askBackground('EXTPAY_OPEN_PAYMENT_PAGE')
}
