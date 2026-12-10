import {
  normalizeDocumentForStorage,
  normalizeKurumUst
} from '@worksuite-360/document-engine'

const SENSITIVE_DEBUG_KEYS = new Set([
  'tc_kimlik',
  'tckimlik',
  'tc_no',
  'tcno',
  'vergi_no',
  'vergino',
  'vkn',
  'iban',
  'telefon',
  'tel',
  'eposta',
  'e_posta',
  'email',
  'adres'
])

function redactSensitiveDebugFields(value: unknown, depth = 0): unknown {
  if (depth > 8 || value === null || value === undefined) return value
  if (Array.isArray(value)) {
    return value.map((item) => redactSensitiveDebugFields(item, depth + 1))
  }
  if (typeof value === 'object') {
    const result: Record<string, unknown> = {}
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (val === undefined || val === '[undefined]' || typeof val === 'function') continue
      if (SENSITIVE_DEBUG_KEYS.has(key.toLowerCase())) {
        if (val !== null && val !== '') {
          result[key] = '[ANONİM]'
        }
        continue
      }
      result[key] = redactSensitiveDebugFields(val, depth + 1)
    }
    return result
  }
  return value
}

export interface DebugPreviewInput {
  isLoading: boolean
  previewScale: number
  orientation: string
  selectedDocId?: string
  isEditingMode: boolean
  localShowLogoLeft: boolean
  localShowLogoRight: boolean
  formData: Record<string, unknown>
}

export function buildSanitizedDebugPayload(input: DebugPreviewInput): Record<string, unknown> {
  const normalizedDoc = normalizeDocumentForStorage(input.formData || {})
  normalizedDoc.kurumUst = normalizeKurumUst(normalizedDoc.kurumUst)

  return {
    selectedDocId: input.selectedDocId ?? null,
    orientation: input.orientation,
    previewScale: input.previewScale,
    isEditingMode: input.isEditingMode,
    isLoading: input.isLoading,
    localShowLogoLeft: input.localShowLogoLeft,
    localShowLogoRight: input.localShowLogoRight,
    documentData: redactSensitiveDebugFields(normalizedDoc)
  }
}

export function buildSanitizedDebugJson(input: DebugPreviewInput): string {
  const payload = buildSanitizedDebugPayload(input)
  return JSON.stringify(
    payload,
    (_key, value) => {
      if (value === undefined) return undefined
      if (typeof value === 'bigint') return value.toString()
      return value
    },
    2
  )
}
