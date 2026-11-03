import ExtPay from 'extpay'

const EXTENSION_ID = (import.meta.env.VITE_EXTPAY_EXTENSION_ID as string | undefined) ?? 'your-extension-id'
const extpay = ExtPay(EXTENSION_ID)

extpay.startBackground()

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === 'EXTPAY_GET_USER') {
    extpay
      .getUser()
      .then((user) => sendResponse({ ok: true, user }))
      .catch((error) => sendResponse({ ok: false, error: String(error) }))

    return true
  }

  if (message?.type === 'EXTPAY_OPEN_PAYMENT_PAGE') {
    extpay
      .openPaymentPage(message.planNickname)
      .then(() => sendResponse({ ok: true }))
      .catch((error) => sendResponse({ ok: false, error: String(error) }))

    return true
  }

  return false
})

export {}
