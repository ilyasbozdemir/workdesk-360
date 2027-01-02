import { createFileFormatRegistry, type FileFormatDefinition } from '@ibozdemirdev/sqlite-app-kit'

/**
 * TEMİN 360 — Dosya Formatları Standardizasyonu
 * Ortak kayıt ve doğrulama motoru: @ibozdemirdev/sqlite-app-kit
 */
export interface FileFormat extends FileFormatDefinition {
  /** Windows PerceivedType */
  perceivedType?: 'document'
}

export const PRIMARY_EXTENSION = 'temin'
export const LEGACY_EXTENSIONS = ['hkmp', 'tmn360']
export const OPEN_SUPPORTED_EXTENSIONS = [PRIMARY_EXTENSION, ...LEGACY_EXTENSIONS]

export const SUPPORTED_FORMATS: FileFormat[] = [
  {
    ext: PRIMARY_EXTENSION,
    mimeType: 'application/x-temin',
    progId: 'Temin360.Document',
    perceivedType: 'document',
    label: 'TEMİN 360 Proje Dosyası',
    dialogName: 'TEMİN 360 Proje Dosyası (*.temin)',
    isDefault: true
  },
  {
    ext: 'hkmp',
    mimeType: 'application/x-hkmp',
    progId: 'Temin360.Document',
    perceivedType: 'document',
    label: 'TEMİN 360 Eski Sürüm Proje Dosyası (HakimPro)',
    dialogName: 'TEMİN 360 Eski Sürüm Proje Dosyası (*.hkmp)',
    isLegacy: true
  },
  {
    ext: 'tmn360',
    mimeType: 'application/x-temin360',
    progId: 'Temin360.Document',
    perceivedType: 'document',
    label: 'Temin 360 Arşiv Dosyası (Geçiş Sürümü)',
    dialogName: 'Temin 360 Arşiv Dosyası (*.tmn360)',
    isLegacy: true
  }
]

const registry = createFileFormatRegistry({
  primaryExtension: PRIMARY_EXTENSION,
  legacyExtensions: LEGACY_EXTENSIONS,
  rejectedExtensions: ['ihale', 'ihale360', 'ihale2886', 'dihale'],
  formats: SUPPORTED_FORMATS
})

export const allExtensions = SUPPORTED_FORMATS.map((f) => f.ext)
export const defaultFormat = SUPPORTED_FORMATS[0]
export const allFormatsFilter = registry.saveFilter
export const openDialogFilters = [
  {
    name: 'Desteklenen Tüm Formatlar (*.temin, *.hkmp, *.tmn360)',
    extensions: OPEN_SUPPORTED_EXTENSIONS
  },
  {
    name: 'TEMİN 360 Proje Dosyası (*.temin)',
    extensions: [PRIMARY_EXTENSION]
  },
  {
    name: 'TEMİN 360 Eski Sürüm Dosyaları (*.hkmp, *.tmn360)',
    extensions: LEGACY_EXTENSIONS
  },
  {
    name: 'Tüm Dosyalar (*.*)',
    extensions: ['*']
  }
]
export const perFormatFilters = registry.perFormatFilters

export function stripProjectExtension(fileName: string): string {
  return registry.stripExtension(fileName)
}

export function isSupportedFile(filePath: string): boolean {
  return registry.isSupportedFile(filePath)
}
