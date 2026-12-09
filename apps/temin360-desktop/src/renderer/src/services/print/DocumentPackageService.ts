export type DocQuantityMode = 'single' | 'per_firm' | 'per_recipient'

export interface PackageDocumentItemConfig {
  templateCode: string
  included: boolean
  docQuantityMode: DocQuantityMode
  docQuantity: number
  distributionCount: number
  printCopies: number
  recipientTarget: string
  outputProfileId: string
  printerProfileId: string
}

export interface DocumentPresetV2 {
  id: string
  name: string
  description?: string
  starredDocs: string[]
  items: Record<string, PackageDocumentItemConfig>
}

const PRESETS_V1_KEY = 'dta_document_presets'
const PRESETS_V2_KEY = 'dta_document_presets_v2'

export const DEFAULT_PACKAGE_ITEM: Omit<PackageDocumentItemConfig, 'templateCode'> = {
  included: true,
  docQuantityMode: 'single',
  docQuantity: 1,
  distributionCount: 1,
  printCopies: 1,
  recipientTarget: 'Dosya Arşivi',
  outputProfileId: 'kurum-ici',
  printerProfileId: 'normal-a4-sb'
}

export const SAMPLE_MAL_PIYASA_PAKETI: DocumentPresetV2 = {
  id: 'mal-piyasa-arastirmasi-paketi',
  name: 'Mal Alımı – Piyasa Araştırması Paketi',
  description: 'İstekli firmalara mektup ve cetvellerin hazırlanması, dağıtımı ve tutanak paketi',
  starredDocs: [
    'fiyat-arastirma-mektubu',
    'birim-fiyat-teklif-mektubu',
    'piyasa-fiyat-arastirma-tutanagi',
    'yaklasik-maliyet-cetveli'
  ],
  items: {
    'fiyat-arastirma-mektubu': {
      templateCode: 'fiyat-arastirma-mektubu',
      included: true,
      docQuantityMode: 'per_firm',
      docQuantity: 1,
      distributionCount: 1,
      printCopies: 1,
      recipientTarget: 'İstekli Firmalar',
      outputProfileId: 'firma-yazismasi',
      printerProfileId: 'normal-a4-sb'
    },
    'birim-fiyat-teklif-mektubu': {
      templateCode: 'birim-fiyat-teklif-mektubu',
      included: true,
      docQuantityMode: 'per_firm',
      docQuantity: 1,
      distributionCount: 1,
      printCopies: 1,
      recipientTarget: 'İstekli Firmalar',
      outputProfileId: 'firma-yazismasi',
      printerProfileId: 'normal-a4-sb'
    },
    'piyasa-fiyat-arastirma-tutanagi': {
      templateCode: 'piyasa-fiyat-arastirma-tutanagi',
      included: true,
      docQuantityMode: 'single',
      docQuantity: 1,
      distributionCount: 1,
      printCopies: 1,
      recipientTarget: 'Komisyon & Dosya',
      outputProfileId: 'kurum-ici',
      printerProfileId: 'a3-yatay-cetvel'
    },
    'yaklasik-maliyet-cetveli': {
      templateCode: 'yaklasik-maliyet-cetveli',
      included: true,
      docQuantityMode: 'single',
      docQuantity: 1,
      distributionCount: 1,
      printCopies: 1,
      recipientTarget: 'Dosya & Onay Makamı',
      outputProfileId: 'kurum-ici',
      printerProfileId: 'a3-yatay-cetvel'
    }
  }
}

/**
 * Hızlı erişim (yıldız), paket üyeliği, belge üretim adedi, dağıtım adedi ve
 * fiziksel yazdırma nüsha sayısını birbirinden ayrı yönetir.
 * Mevcut `dta_document_presets` ile tam geriye dönük uyumludur.
 */
export class DocumentPackageService {
  loadPackages(): DocumentPresetV2[] {
    try {
      const rawV2 = typeof localStorage !== 'undefined' ? localStorage.getItem(PRESETS_V2_KEY) : null
      const v2Map: Record<string, DocumentPresetV2> = {}
      if (rawV2) {
        const parsedV2 = JSON.parse(rawV2)
        if (Array.isArray(parsedV2)) {
          for (const p of parsedV2) {
            if (p?.id) v2Map[p.id] = p
          }
        }
      }

      const rawV1 = typeof localStorage !== 'undefined' ? localStorage.getItem(PRESETS_V1_KEY) : null
      const v1List: Array<{ id: string; name: string; docs: string[] }> = rawV1
        ? JSON.parse(rawV1)
        : []

      const merged: DocumentPresetV2[] = []
      const seen = new Set<string>()

      for (const v1 of Array.isArray(v1List) ? v1List : []) {
        seen.add(v1.id)
        const existingV2 = v2Map[v1.id]
        const items: Record<string, PackageDocumentItemConfig> = { ...(existingV2?.items || {}) }
        for (const docCode of v1.docs || []) {
          if (!items[docCode]) {
            items[docCode] = { ...DEFAULT_PACKAGE_ITEM, templateCode: docCode, included: true }
          }
        }
        merged.push({
          id: v1.id,
          name: v1.name,
          description: existingV2?.description,
          starredDocs: existingV2?.starredDocs || [...(v1.docs || [])],
          items
        })
      }

      for (const p of Object.values(v2Map)) {
        if (!seen.has(p.id)) merged.push(p)
      }

      if (merged.length === 0) {
        return [SAMPLE_MAL_PIYASA_PAKETI]
      }
      return merged
    } catch {
      return [SAMPLE_MAL_PIYASA_PAKETI]
    }
  }

  savePackage(pkg: DocumentPresetV2): DocumentPresetV2[] {
    const all = this.loadPackages()
    const idx = all.findIndex((p) => p.id === pkg.id)
    if (idx >= 0) all[idx] = pkg
    else all.push(pkg)

    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(PRESETS_V2_KEY, JSON.stringify(all))
        // Eski tüketiciler (ActiveFileSidebar, PrintDropdownButton) için v1 senkronizasyonu
        const v1 = all.map((p) => ({
          id: p.id,
          name: p.name,
          docs: Object.values(p.items)
            .filter((it) => it.included)
            .map((it) => it.templateCode)
        }))
        localStorage.setItem(PRESETS_V1_KEY, JSON.stringify(v1))
        window.dispatchEvent(new CustomEvent('dta_presets_changed'))
      }
    } catch {
      // ignore
    }
    return all
  }

  /**
   * Dinamik belge üretim adedini hesaplar (örn. 5 istekli firma seçiliyse 5 ayrı mektup).
   */
  computeEffectiveDocumentCount(
    config: PackageDocumentItemConfig,
    firmCount: number,
    recipientCount = 1
  ): number {
    if (!config.included) return 0
    if (config.docQuantityMode === 'per_firm') {
      return Math.max(1, firmCount || 1)
    }
    if (config.docQuantityMode === 'per_recipient') {
      return Math.max(1, recipientCount || 1)
    }
    return Math.max(1, config.docQuantity || 1)
  }
}

export const documentPackageService = new DocumentPackageService()
