export const DEFAULT_GEMINI_MODEL = 'gemini-3.8-flash'

export type GeminiSettings = {
  apiKey?: string
  model: string
}

export async function saveGeminiSettings(apiKey: string, model = DEFAULT_GEMINI_MODEL): Promise<void> {
  if (!apiKey || !apiKey.trim()) {
    throw new Error('Google AI Studio API key is required.')
  }

  await chrome.storage.local.set({
    vintifyGoogleAiApiKey: apiKey.trim(),
    vintifyGoogleAiModel: model.trim() || DEFAULT_GEMINI_MODEL,
  })
}

export async function loadGeminiSettings(): Promise<GeminiSettings> {
  const config = (await chrome.storage.local.get([
    'vintifyGoogleAiApiKey',
    'vintifyGoogleAiModel',
  ])) as Record<string, unknown>

  const apiKey = typeof config.vintifyGoogleAiApiKey === 'string' ? config.vintifyGoogleAiApiKey : undefined
  const model =
    typeof config.vintifyGoogleAiModel === 'string' && config.vintifyGoogleAiModel.trim()
      ? config.vintifyGoogleAiModel.trim()
      : DEFAULT_GEMINI_MODEL

  return {
    apiKey,
    model,
  }
}

export async function clearGeminiSettings(): Promise<void> {
  await chrome.storage.local.remove(['vintifyGoogleAiApiKey', 'vintifyGoogleAiModel'])
}
