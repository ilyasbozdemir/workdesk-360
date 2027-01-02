/**
 * Generic proje dosyası format tanımları ve doğrulama yardımcıları.
 * Örn: .appdb, .temin, .ihale gibi SQLite tabanlı proje dosyaları için tek merkez.
 */

export interface FileFormatDefinition {
  /** Nokta olmadan uzantı (örn: 'temin') */
  ext: string
  /** Standart MIME türü (örn: 'application/x-temin') */
  mimeType: string
  /** İşletim sistemi ProgID (örn: 'MyApp.Document') */
  progId: string
  /** Kullanıcıya gösterilecek uzun etiket */
  label: string
  /** Dosya seçme penceresi filtresi adı */
  dialogName: string
  isDefault?: boolean
  isLegacy?: boolean
}

export interface FileRegistryConfig {
  primaryExtension: string
  legacyExtensions?: string[]
  /** Bu uygulamaya ait olmayan ve kesinlikle reddedilmesi gereken uzantılar */
  rejectedExtensions?: string[]
  formats: FileFormatDefinition[]
}

export interface DialogFilter {
  name: string
  extensions: string[]
}

export interface FileFormatRegistry {
  primaryExtension: string
  legacyExtensions: string[]
  openSupportedExtensions: string[]
  defaultFormat: FileFormatDefinition
  saveFilter: DialogFilter
  openDialogFilters: DialogFilter[]
  perFormatFilters: DialogFilter[]
  stripExtension(fileName: string): string
  isSupportedFile(filePath: string): boolean
  ensureExtension(filePath: string): string
}

function normalizeExt(ext: string): string {
  return ext.trim().replace(/^\./, '').toLowerCase()
}

export function createFileFormatRegistry(config: FileRegistryConfig): FileFormatRegistry {
  const primaryExtension = normalizeExt(config.primaryExtension)
  const legacyExtensions = (config.legacyExtensions ?? []).map(normalizeExt)
  const rejectedExtensions = (config.rejectedExtensions ?? []).map(normalizeExt)
  const openSupportedExtensions = Array.from(new Set([primaryExtension, ...legacyExtensions]))

  const defaultFormat =
    config.formats.find((f) => f.isDefault) ||
    config.formats.find((f) => normalizeExt(f.ext) === primaryExtension) ||
    config.formats[0]

  if (!defaultFormat) {
    throw new Error('FileFormatRegistry: en az bir format tanımı gereklidir.')
  }

  const escaped = openSupportedExtensions.map((e) => e.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  const stripRegex = new RegExp(`\\.(${escaped.join('|')})$`, 'i')

  const saveFilter: DialogFilter = {
    name: defaultFormat.dialogName,
    extensions: [primaryExtension]
  }

  const openDialogFilters: DialogFilter[] = [
    {
      name: `Desteklenen Tüm Formatlar (${openSupportedExtensions.map((e) => `*.${e}`).join(', ')})`,
      extensions: openSupportedExtensions
    },
    {
      name: defaultFormat.dialogName,
      extensions: [primaryExtension]
    }
  ]

  if (legacyExtensions.length > 0) {
    openDialogFilters.push({
      name: `Eski Sürüm Dosyaları (${legacyExtensions.map((e) => `*.${e}`).join(', ')})`,
      extensions: legacyExtensions
    })
  }

  openDialogFilters.push({
    name: 'Tüm Dosyalar (*.*)',
    extensions: ['*']
  })

  const perFormatFilters: DialogFilter[] = config.formats.map((f) => ({
    name: f.dialogName,
    extensions: [normalizeExt(f.ext)]
  }))

  return {
    primaryExtension,
    legacyExtensions,
    openSupportedExtensions,
    defaultFormat,
    saveFilter,
    openDialogFilters,
    perFormatFilters,

    stripExtension(fileName: string): string {
      if (!fileName) return ''
      return fileName.replace(stripRegex, '')
    },

    isSupportedFile(filePath: string): boolean {
      if (!filePath || typeof filePath !== 'string') return false
      const cleanPath = filePath.trim().replace(/^"+|"+$/g, '').trim()
      if (!cleanPath || cleanPath.startsWith('-')) return false
      const lower = cleanPath.toLowerCase()

      if (rejectedExtensions.some((ext) => lower.endsWith(`.${ext}`))) {
        return false
      }
      return openSupportedExtensions.some((ext) => lower.endsWith(`.${ext}`))
    },

    ensureExtension(filePath: string): string {
      const clean = filePath.trim()
      const lower = clean.toLowerCase()
      if (openSupportedExtensions.some((ext) => lower.endsWith(`.${ext}`))) {
        return clean
      }
      return `${clean}.${primaryExtension}`
    }
  }
}
