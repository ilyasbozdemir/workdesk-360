import { toCanonicalDocId } from '@temin360/direct-procurement-core'
import {
  getTemplateMapping,
  resolveTemplateKey,
  type ProcessMapping,
  type TableColumnMapping
} from '@temin360/document-templates'

export type { ProcessMapping, TableColumnMapping }

/**
 * Electron ekran rotası ile belge şablon kimliği arasındaki eşleme tablosu.
 * Yalnızca arayüz rotalarının hangi belge şablonunu açacağını tanımlar.
 * Belge alanlarının SQL kaynakları ve kolon tanımları packages/document-templates paketindedir.
 */
export const screenTemplateMap: Record<string, string> = {
  // İhtiyaç Listesi & Maliyet & Onay
  '/dosya/hazirlik-ve-ihtiyac': 'ihtiyac-listesi',
  '/dosya/malzemeler/liste': 'ihtiyac-listesi',
  '/dosya/luzum/talep-formu': 'ihtiyac-talep-formu',
  '/dosya/luzum/belge': 'luzum-muzekkeresi',
  '/dosya/luzum/onay-eki': 'luzum-muzekkeresi-onay-eki',
  '/dosya/luzum/teslim-tesellum': 'luzum-muzekkeresi-teslim-tesellum',
  '/dosya/malzemeler/son-alim': 'son-alim-fiyat-cetveli',

  // Komisyon & Harcama
  '/dosya/komisyon/fiyat-arastirma': 'komisyon-gorevlendirme-onayi',
  '/dosya/komisyon/onay-eki': 'komisyon-gorevlendirme-onayi-eki',
  '/dosya/komisyon/muayene-kabul': 'muayene-kabul-komisyonu',
  '/dosya/harcama/talimat': 'harcama-talimati',
  '/dosya/firmalar-maliyet/yaklasik': 'yaklasik-maliyet-cetveli',

  // Diğer süreç ve onay sayfaları
  '/dosya/firmalar-maliyet/tutanak': 'piyasa-fiyat-arastirma-tutanagi',
  '/dosya/onay/dt-onay': 'dogrudan-temin-onay-belgesi',
  '/dosya/onay/ihale-onay': 'idare-onay-belgesi',
  '/dosya/onay/butce-sorgu': 'butce-sorgusu',
  '/dosya/harcama/pusula': 'harcama-pusulasi',

  // Wizard subscreen fallbacks
  '/dosya/piyasa-fiyat-arastirmasi': 'piyasa-fiyat-arastirma-tutanagi',
  '/dosya/siparis-ve-sozlesme': 'dogrudan-temin-sozlesmesi',
  '/dosya/kabul-ve-odeme': 'muayene-kabul-tutanagi',
  '/dosya/fatura-ve-irsaliye': 'hakedis-raporu',
  '/dosya/klasor-ve-kapaklar': 'ihale-kapagi',
  '/dosya/imzali-belgeler': 'dogrudan-temin-sonuc-onay-belgesi'
}

/**
 * Süreç yolunu (URL / ekran rotası) veya alias'ını şablon kimliğine (templateId) çözümler.
 */
export function resolveTemplateIdFromPath(processPath: string | null | undefined): string {
  if (!processPath) return ''
  const trimmed = processPath.trim()

  if (screenTemplateMap[trimmed]) {
    return screenTemplateMap[trimmed]
  }

  const parts = trimmed.replace(/\.html$/, '').split('/')
  let cleanPath = parts.pop() || ''
  if (cleanPath === 'index' && parts.length > 0) {
    cleanPath = parts.pop() || ''
  }

  if (screenTemplateMap[cleanPath]) {
    return screenTemplateMap[cleanPath]
  }

  const canonical = toCanonicalDocId(cleanPath)
  if (canonical) {
    return canonical
  }

  const byRegistry = resolveTemplateKey(cleanPath)
  if (byRegistry) {
    return byRegistry
  }

  return cleanPath
}

/**
 * Süreç yolundan veya şablon kimliğinden merkezi templateRegistry üzerinden
 * ilgili şablonun veri eşlemesini (ProcessMapping) döner.
 */
export function getDefaultMappingForProcess(processPath: string): ProcessMapping {
  const templateId = resolveTemplateIdFromPath(processPath)
  if (!templateId) return {}
  return getTemplateMapping(templateId)
}

/**
 * Geriye dönük uyumluluk için processMappingRegistry nesnesi.
 * Doğrudan sözlük okumalarını tek şablon kayıt sistemine yönlendirir.
 */
export const processMappingRegistry: Record<string, ProcessMapping> = new Proxy(
  {},
  {
    get: (_target, prop: string) => {
      return getDefaultMappingForProcess(prop)
    },
    has: (_target, prop: string) => {
      return Boolean(resolveTemplateIdFromPath(prop))
    }
  }
)
