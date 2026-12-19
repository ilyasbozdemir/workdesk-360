/** Tek satırla V3 / V3 Sandbox / V4 önizleme bileşeni seçimi */
export enum DocumentPreviewVersion {
  V3 = 'v3',
  V3_SANDBOX = 'v3-sandbox',
  V4 = 'v4'
}

export const DOCUMENT_PREVIEW_VERSION: DocumentPreviewVersion =
  DocumentPreviewVersion.V4

export const PREVIEW_VERSION_STORAGE_KEY = 'temin360_preview_modal_version'
export const PREVIEW_VERSION_EVENT = 'temin360:preview-version-change'

export function parseDocumentPreviewVersion(
  raw: string | null | undefined
): DocumentPreviewVersion | null {
  if (raw === DocumentPreviewVersion.V3 || raw === '3') {
    return DocumentPreviewVersion.V3
  }
  if (raw === DocumentPreviewVersion.V3_SANDBOX || raw === 'sandbox') {
    return DocumentPreviewVersion.V3_SANDBOX
  }
  if (raw === DocumentPreviewVersion.V4 || raw === '4') {
    return DocumentPreviewVersion.V4
  }
  return null
}

export function getStoredDocumentPreviewVersion(): DocumentPreviewVersion {
  try {
    const saved = localStorage.getItem(PREVIEW_VERSION_STORAGE_KEY)
    const parsed = parseDocumentPreviewVersion(saved)
    if (parsed) return parsed
  } catch {
    // ignore
  }
  return DOCUMENT_PREVIEW_VERSION
}

export function setStoredDocumentPreviewVersion(
  next: DocumentPreviewVersion
): void {
  try {
    localStorage.setItem(PREVIEW_VERSION_STORAGE_KEY, next)
  } catch {
    // ignore
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(PREVIEW_VERSION_EVENT, { detail: next }))
  }
}
