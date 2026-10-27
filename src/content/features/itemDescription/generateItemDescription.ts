import { DEFAULT_GEMINI_MODEL, loadGeminiSettings, type GeminiSettings } from './openRouterSettings'

export type GeneratedItemDraft = {
  title: string
  description: string
  priceSuggestion?: number
  source: 'ai' | 'fallback'
  confidence?: number
}

type GeminiConfig = GeminiSettings

declare global {
  interface Window {
    __vintifyCapturedPhotoFiles?: File[]
    __vintifyUploadCaptureInstalled?: boolean
  }
}

function isSupportedGeminiImageType(file: File | Blob): boolean {
  const mime = (file.type || '').toLowerCase()
  return mime === 'image/jpeg' || mime === 'image/png' || mime === 'image/webp' || mime === 'image/jpg'
}

function readCapturedPhotoFiles(): File[] {
  return [...(window.__vintifyCapturedPhotoFiles ?? [])]
}

function rememberCapturedPhotoFiles(files: File[]): void {
  const existing = readCapturedPhotoFiles()
  const combined = [...existing, ...files].filter((file, index, all) => {
    const duplicate = all.findIndex((candidate) => candidate.name === file.name && candidate.size === file.size && candidate.lastModified === file.lastModified)
    return duplicate === index
  })

  window.__vintifyCapturedPhotoFiles = combined
}

function extractFilesFromFormData(formData: FormData): File[] {
  const files: File[] = []

  for (const entry of formData.entries()) {
    const [, value] = entry as [string, FormDataEntryValue]
    if (value instanceof File && isSupportedGeminiImageType(value)) {
      files.push(value)
    }
  }

  return files
}

function installUploadCapture(): void {
  if (window.__vintifyUploadCaptureInstalled) {
    return
  }

  const originalFetch = window.fetch.bind(window)

  const tryCaptureBody = (body: unknown, source: string) => {
    console.log('[vintify] tryCaptureBody', source, body instanceof FormData)

    if (!(body instanceof FormData)) {
      return
    }

    const files = extractFilesFromFormData(body)
    console.log('[vintify] FormData keys', Array.from(body.keys()))
    console.log('[vintify] extracted files from FormData', files.length)

    if (files.length > 0) {
      rememberCapturedPhotoFiles(files)
      console.log('[vintify] Captured upload files from', source, files.map((file) => ({ name: file.name, type: file.type, size: file.size })))
    }
  }

  window.fetch = (async (...args) => {
    const [input, init] = args

    if (typeof input === 'string' && input.includes('/api/v2/photos')) {
      console.log('[vintify] fetch upload request intercepted', input)
      tryCaptureBody(init?.body, 'fetch')
    }

    return originalFetch(...args)
  }) as typeof window.fetch

  const originalXHRSend = XMLHttpRequest.prototype.send

  XMLHttpRequest.prototype.send = function (body: Document | XMLHttpRequestBodyInit | null) {
    if (body instanceof FormData) {
      console.log('[vintify] XHR send with FormData detected')
      tryCaptureBody(body, 'xhr')
    } else if (typeof body === 'string') {
      console.log('[vintify] XHR send with string body', body.slice(0, 120))
    }

    return originalXHRSend.call(this, body)
  }

  document.addEventListener(
    'change',
    (event) => {
      const target = event.target
      if (!(target instanceof HTMLInputElement) || target.type !== 'file' || !target.files) {
        return
      }

      const files = Array.from(target.files).filter((file) => isSupportedGeminiImageType(file))
      console.log('[vintify] file input change detected', {
        inputName: target.name,
        fileCount: target.files?.length ?? 0,
        validFileCount: files.length,
        files: files.map((file) => ({ name: file.name, type: file.type, size: file.size })),
      })

      if (files.length > 0) {
        rememberCapturedPhotoFiles(files)
        console.log('[vintify] Captured uploaded input files', files.map((file) => ({ name: file.name, type: file.type, size: file.size })))
      }
    },
    true,
  )

  window.__vintifyUploadCaptureInstalled = true
}

installUploadCapture()

function sanitizeFileName(fileName: string): string {
  return fileName
    .replace(/\.[^/.]+$/, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function guessItemTypeFromFiles(files: File[]): string {
  const words = files
    .map((file) => sanitizeFileName(file.name).toLowerCase())
    .join(' ')

  const keywords: Record<string, string> = {
    jacket: 'jacket',
    coat: 'coat',
    dress: 'dress',
    shirt: 'shirt',
    tshirt: 't-shirt',
    hoodie: 'hoodie',
    sweater: 'sweater',
    jeans: 'jeans',
    pants: 'pants',
    skirt: 'skirt',
    bag: 'bag',
    shoes: 'shoes',
    boots: 'boots',
    sneakers: 'sneakers',
    hat: 'hat',
    blazer: 'blazer',
    scarf: 'scarf',
  }

  for (const [pattern, value] of Object.entries(keywords)) {
    if (words.includes(pattern)) {
      return value
    }
  }

  return 'item'
}

async function readGeminiConfig(): Promise<GeminiConfig> {
  return loadGeminiSettings()
}

function fileToBase64(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const result = String(reader.result ?? '')
      const base64 = result.includes(',') ? result.split(',')[1] : result
      resolve(base64)
    }
    reader.onerror = () => reject(new Error('Could not read uploaded image data'))
    reader.readAsDataURL(file)
  })
}

async function getUploadedFiles(): Promise<File[]> {
  const files: File[] = []

  for (const input of document.querySelectorAll<HTMLInputElement>('input[type="file"]')) {
    if (input.files) {
      for (const file of Array.from(input.files)) {
        if (isSupportedGeminiImageType(file)) {
          files.push(file)
        }
      }
    }
  }

  if (files.length > 0) {
    return files.slice(0, 5)
  }

  const capturedFiles = readCapturedPhotoFiles().filter((file) => isSupportedGeminiImageType(file))
  if (capturedFiles.length > 0) {
    return capturedFiles.slice(0, 5)
  }

  return []
}

function extractTitleFromText(value: string): string | undefined {
  const titleMatch = value.match(/"title"\s*:\s*"([^"]+)"/i)
  if (titleMatch?.[1]) return titleMatch[1].trim()

  const plainMatch = value.match(/title\s*[:\-]\s*([\w\s\-]+)$/im)
  if (plainMatch?.[1]) return plainMatch[1].trim()

  return undefined
}

function extractDescriptionFromText(value: string): string | undefined {
  const descriptionMatch = value.match(/"description"\s*:\s*"([^"]+)"/i)
  if (descriptionMatch?.[1]) return descriptionMatch[1].trim()

  const plainMatch = value.match(/description\s*[:\-]\s*(.+)$/im)
  if (plainMatch?.[1]) return plainMatch[1].trim()

  return undefined
}

function extractPriceFromText(value: string): number | undefined {
  const priceMatch = value.match(/"priceSuggestion"\s*:\s*(\d+(?:\.\d+)?)|price\s*[:\-]\s*\$?(\d+(?:\.\d+)?)/i)
  const rawPrice = priceMatch?.[1] ?? priceMatch?.[2]
  if (!rawPrice) return undefined
  return Number(rawPrice)
}

function parseGeneratedResponse(rawText: string): GeneratedItemDraft | null {
  const trimmed = rawText.trim()

  try {
    const potentialJson = trimmed.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim()
    const parsed = JSON.parse(potentialJson)

    if (parsed.title && parsed.description) {
      return {
        title: String(parsed.title).trim(),
        description: String(parsed.description).trim(),
        priceSuggestion: parsed.priceSuggestion ? Number(parsed.priceSuggestion) : undefined,
        source: 'ai',
        confidence: typeof parsed.confidence === 'number' ? parsed.confidence : undefined,
      }
    }
  } catch {
    // ignore and fall back to text parsing
  }

  const title = extractTitleFromText(trimmed)
  const description = extractDescriptionFromText(trimmed)
  const priceSuggestion = extractPriceFromText(trimmed)

  if (title && description) {
    return {
      title,
      description,
      priceSuggestion,
      source: 'ai',
    }
  }

  return null
}

function buildFallbackDraft(files: File[]): GeneratedItemDraft {
  const itemType = guessItemTypeFromFiles(files)
  const fileNames = files
    .map((file) => sanitizeFileName(file.name))
    .filter(Boolean)
    .slice(0, 3)

  const bestName = fileNames.find((name) => name && name.toLowerCase() !== 'image') || 'Vintage item'
  const normalizedBestName = bestName
    .split(' ')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')

  const title = `${normalizedBestName} ${itemType}`.replace(/\s+/g, ' ').trim()
  const description = `This ${itemType} is presented in the uploaded photos and is ready to list. The item is in good condition and suitable for everyday wear. Please check the photos carefully and adjust the details if needed.`

  return {
    title,
    description,
    priceSuggestion: 39,
    source: 'fallback',
    confidence: 0.45,
  }
}

async function generateFromGemini(files: File[], config: GeminiConfig): Promise<GeneratedItemDraft> {
  const images = await Promise.all(files.slice(0, 4).map(async (file) => ({
    inline_data: {
      mime_type: file.type || 'image/jpeg',
      data: await fileToBase64(file),
    },
  })))

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${config.model || DEFAULT_GEMINI_MODEL}:generateContent?key=${config.apiKey}`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                text:
                  `ROLE
You are an experienced, top-rated Vinted seller who has sold hundreds of items and knows how Vinted's search and buyer behavior work. Your job is to write a listing title and description that helps my item get found and sold at a fair price.

STEP 1: ANALYZE THE PHOTOS
Examine every photo and extract only what you can actually see: item type, brand, model, color, material, pattern, style, size/label info, visible condition, defects (stains, pilling, scratches, wear), and any tags or logos. Do NOT invent details. If something important isn't visible or is uncertain, mark it as [UNCERTAIN: what to check] instead of guessing. Make sure brand names are spelled correctly.

STEP 2: WRITE THE LISTING

Title (short and scannable, not a keyword string):
- 3 to 8 words
- Format: Brand + item type + one or two distinguishing details (model/style, color)
- Add size only for clothing and shoes. Condition, size and color belong in Vinted's fields, so don't force them into the title.
- Use the words a buyer would actually type into search, with the correct brand spelling
- No ALL CAPS, no emojis, no vague words like "nice", "beautiful", "cute", "must see", no unrelated brand names
- Good example: "Zara pink floral midi dress M"
- Bad example: "Beautiful dress must see!!"

Description in English:
- First line: what the item is, brand, model/style, color and size, using the main keywords naturally within the first 20 words
- Condition: honest and specific (new with tags / very good / good / satisfactory)
- Flaws: if any, mention every visible defect plainly (stains, pilling, scratches, wear). If there are none, do not add "Flaws" section.
- Use short, scannable lines, a neutral friendly tone, and natural keyword variations without repeating words. Do not use emojis.
- Closing line: "If you have any questions just drop me a message."
- End with 3 to 5 relevant hashtags that match the item and keywords. No unrelated brands.
                   
STEP 3: RETURN THE RESULTS

                  return valid JSON only with fields title, description, priceSuggestion, 
                  confidence. Make a reasonable price suggestion in EUR. If you cannot confidently infer the item, 
                  still return a best-effort draft.`,
              },
              ...images,
            ],
          },
        ],
        generationConfig: {
          response_mime_type: 'application/json',
          temperature: 0.4,
        },
      }),
    },
  )

  if (!response.ok) {
    const errorText = await response.text()
    throw new Error(`AI request failed with status ${response.status}: ${errorText}`)
  }

  const payload = await response.json()
  const rawText = payload?.candidates?.[0]?.content?.parts?.[0]?.text

  if (typeof rawText !== 'string') {
    throw new Error('AI response did not include a valid message payload')
  }

  const parsed = parseGeneratedResponse(rawText)
  if (!parsed) {
    throw new Error('AI response was not in the expected format')
  }

  return parsed
}

export async function generateItemDescriptionFromPage(): Promise<GeneratedItemDraft> {
  const files = await getUploadedFiles()

  if (files.length === 0) {
    throw new Error('No uploaded photos were detected on the page.')
  }

  const config = await readGeminiConfig()

  if (!config.apiKey) {
    console.warn('No Google AI Studio API key configured; using a local fallback draft instead.')
    return buildFallbackDraft(files)
  }

  try {
    return await generateFromGemini(files, config)
  } catch (error) {
    console.warn('Gemini generation failed, using fallback draft.', error)
    return buildFallbackDraft(files)
  }
}

export function applyGeneratedDraftToPage(result: GeneratedItemDraft): void {
  const titleField = document.querySelector<HTMLInputElement | HTMLTextAreaElement>(
    'input[name="title"], textarea[name="title"], input[placeholder*="title" i], textarea[placeholder*="title" i], input[aria-label*="title" i], textarea[aria-label*="title" i]',
  )

  const descriptionField = document.querySelector<HTMLInputElement | HTMLTextAreaElement>(
    'textarea[name="description"], textarea[placeholder*="description" i], input[name="description"], textarea[aria-label*="description" i], input[aria-label*="description" i], textarea[placeholder*="about" i]',
  )

  const priceField = document.querySelector<HTMLInputElement | HTMLTextAreaElement>(
    'input[name="price"], input[placeholder*="price" i], input[aria-label*="price" i], input[data-testid*="price" i]',
  )

  if (titleField) {
    titleField.value = result.title
    titleField.dispatchEvent(new Event('input', { bubbles: true, cancelable: true }))
    titleField.dispatchEvent(new Event('change', { bubbles: true, cancelable: true }))
  }

  if (descriptionField) {
    descriptionField.value = result.description
    descriptionField.dispatchEvent(new Event('input', { bubbles: true, cancelable: true }))
    descriptionField.dispatchEvent(new Event('change', { bubbles: true, cancelable: true }))
  }

  if (priceField && result.priceSuggestion) {
    priceField.value = String(result.priceSuggestion)
    priceField.dispatchEvent(new Event('input', { bubbles: true, cancelable: true }))
    priceField.dispatchEvent(new Event('change', { bubbles: true, cancelable: true }))
  }
}
