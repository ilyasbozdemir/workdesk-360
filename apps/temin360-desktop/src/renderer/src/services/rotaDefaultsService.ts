import {
  resolveTemplateKey,
  getTemplateRouteDefinition,
  isMuayeneOrKabulTemplate
} from '@temin360/document-templates'
import type {
  ResolvedDocumentRoute,
  RouteAssignee,
  RouteOverride,
  RouteValues
} from '@temin360/direct-procurement-core/contracts'
import {
  resolveRoute,
  extractDocumentRouteValues,
  applyResolvedRouteToDocumentData
} from '@worksuite-360/document-engine'
import type {
  BelgeModuType,
  RotaAdimItem
} from '../screens/dosya/components/DocumentPreviewModalV3/components/DocumentPreviewRotaSection'

export interface TemplateRotaConfig {
  belgeModu?: BelgeModuType
  rota?: RotaAdimItem[]
  /** Şablon bazlı slot atamaları (hazirlayan, onaylayan, komisyon, muayeneKomisyonu, sunulacakMakam vb.) */
  slots?: RouteValues
  /** Seçili harcama/işlem birimi (TANIM_Birim.id) */
  birimId?: number | string | null
  birimAdi?: string
  antetEkSatir?: string
  kurumAdi?: string
  /** Kurum + Birim resmi antet satırları */
  antetSatirlari?: string[]
  hazirlayanPersonelAdi?: string
  hazirlayanPersonelUnvan?: string
  gerceklestirmeGorevlisiAdi?: string
  gerceklestirmeGorevlisiUnvani?: string
  onaylayanPersonelAdi?: string
  onaylayanPersonelUnvan?: string
  sunulacakMakamAdi?: string
  komisyonUyeleri?: Array<{
    id?: string | number
    adSoyad: string
    unvan?: string
    gorevi?: string
    imzaTuru?: 'Paraf' | 'Koordinasyon' | 'İmza' | string
    asilMi?: number | boolean
    birimId?: number | string | null
    birim?: string
  }>
  olurYazisi?: boolean
  /** Şablon antetinde birim satırının gösterilip gösterilmeyeceği (false ise sadece kurum üst anteti gösterilir) */
  antetBirimGosterilsin?: boolean
  updatedAt?: string
}

const STORAGE_KEY = 'temin360_template_rota_defaults_v1'
export const GLOBAL_ROTA_KEY = '__global__'

function normalizeKey(templateId?: string | null): string {
  if (!templateId || templateId === GLOBAL_ROTA_KEY) return GLOBAL_ROTA_KEY
  return (resolveTemplateKey(templateId) as string) || templateId.replace(/-/g, '_').toLowerCase()
}

function makeScopedKey(templateId?: string | null, dosyaId?: number | string | null): string {
  const norm = normalizeKey(templateId)
  if (dosyaId !== undefined && dosyaId !== null && String(dosyaId).trim() !== '') {
    return `dosya_${dosyaId}__${norm}`
  }
  return norm
}

export function getAllSavedRotaConfigs(): Record<string, TemplateRotaConfig> {
  if (typeof window === 'undefined' || !window.localStorage) return {}
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

function persistAllRotaConfigs(map: Record<string, TemplateRotaConfig>): void {
  if (typeof window === 'undefined' || !window.localStorage) return
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(map))
    window.dispatchEvent(new CustomEvent('temin360:rota-defaults-updated'))
  } catch (err) {
    console.error('Rota varsayılanları kaydedilemedi:', err)
  }
}

/**
 * Belirli bir şablon (ve varsa aktif dosya) için varsayılan rota ayarını döndürür.
 * Öncelik sırası:
 * 1. Aktif dosyaya özel şablon rotası (dosya_12__ihtiyac_listesi)
 * 2. Aktif dosyaya özel genel rota (dosya_12____global__)
 * 3. Genel şablon rotası (ihtiyac_listesi)
 * 4. Genel varsayılan rota (__global__)
 */
export function getRotaConfigForTemplate(
  templateId?: string | null,
  dosyaId?: number | string | null
): TemplateRotaConfig | null {
  const all = getAllSavedRotaConfigs()
  const norm = normalizeKey(templateId)

  if (dosyaId !== undefined && dosyaId !== null && String(dosyaId).trim() !== '') {
    const dosyaTemplateKey = makeScopedKey(norm, dosyaId)
    if (all[dosyaTemplateKey]) return all[dosyaTemplateKey]

    const dosyaGlobalKey = makeScopedKey(GLOBAL_ROTA_KEY, dosyaId)
    if (all[dosyaGlobalKey]) return all[dosyaGlobalKey]
  }

  if (all[norm]) return all[norm]
  if (all[GLOBAL_ROTA_KEY]) return all[GLOBAL_ROTA_KEY]

  return null
}

/**
 * Doğrudan belirli bir anahtarın (override olmadan) kaydını kontrol eder.
 */
export function getDirectRotaConfig(
  templateId: string,
  dosyaId?: number | string | null
): TemplateRotaConfig | null {
  const all = getAllSavedRotaConfigs()
  const key = makeScopedKey(templateId, dosyaId)
  return all[key] || null
}

export function saveRotaConfigForTemplate(
  templateId: string,
  config: TemplateRotaConfig,
  dosyaId?: number | string | null
): void {
  const all = getAllSavedRotaConfigs()
  const norm = normalizeKey(templateId)
  const key = makeScopedKey(templateId, dosyaId)

  let sanitizedConfig = config
  if (norm === GLOBAL_ROTA_KEY) {
    const nextSlots = config.slots ? { ...config.slots } : undefined
    if (nextSlots) {
      delete nextSlots.komisyon
      delete nextSlots.fiyatArastirmaGorevlileri
      delete nextSlots.muayeneKomisyonu
    }
    sanitizedConfig = {
      ...config,
      komisyonUyeleri: undefined,
      slots: nextSlots
    }
  }

  all[key] = {
    belgeModu: sanitizedConfig.belgeModu || 'standart',
    rota: sanitizedConfig.rota || [],
    ...sanitizedConfig,
    updatedAt: new Date().toISOString()
  }
  persistAllRotaConfigs(all)
}

export function removeRotaConfigForTemplate(
  templateId: string,
  dosyaId?: number | string | null
): void {
  const all = getAllSavedRotaConfigs()
  const key = makeScopedKey(templateId, dosyaId)
  delete all[key]
  persistAllRotaConfigs(all)
}

export function applyRotaConfigToAllTemplates(
  templateIds: string[],
  config: TemplateRotaConfig,
  dosyaId?: number | string | null,
  sourceTemplateId?: string | null
): void {
  const all = getAllSavedRotaConfigs()
  const now = new Date().toISOString()

  const stripCommission = (cfg: TemplateRotaConfig): TemplateRotaConfig => {
    const nextSlots = cfg.slots ? { ...cfg.slots } : undefined
    if (nextSlots) {
      delete nextSlots.komisyon
      delete nextSlots.fiyatArastirmaGorevlileri
      delete nextSlots.muayeneKomisyonu
    }
    return {
      ...cfg,
      komisyonUyeleri: undefined,
      slots: nextSlots
    }
  }

  const baseConfigWithoutCommission = stripCommission({
    belgeModu: config.belgeModu || 'standart',
    rota: config.rota || [],
    ...config,
    updatedAt: now
  })

  // Genel (__global__) kayda hiçbir zaman tek tip komisyon listesi gömülmez;
  // aksi halde Piyasa görevlileri Muayene belgelerine (veya tersi) sızar.
  const globalKey = makeScopedKey(GLOBAL_ROTA_KEY, dosyaId)
  all[globalKey] = baseConfigWithoutCommission

  const hasSourceCommission =
    sourceTemplateId &&
    sourceTemplateId !== GLOBAL_ROTA_KEY &&
    Array.isArray(config.komisyonUyeleri) &&
    config.komisyonUyeleri.length > 0
  const sourceIsMuayene = isMuayeneOrKabulTemplate(sourceTemplateId)

  for (const tplId of templateIds) {
    const key = makeScopedKey(tplId, dosyaId)
    const tplIsMuayene = isMuayeneOrKabulTemplate(tplId)
    if (hasSourceCommission && tplIsMuayene === sourceIsMuayene) {
      all[key] = {
        belgeModu: config.belgeModu || 'standart',
        rota: config.rota || [],
        ...config,
        updatedAt: now
      }
    } else {
      all[key] = baseConfigWithoutCommission
    }
  }
  persistAllRotaConfigs(all)
}

/**
 * Dosya kadrosu (`DATA_TeminKomisyon`) güncellendiğinde localStorage içindeki bayat
 * `komisyonUyeleri` önbelleğini temizler; antet, birim ve onaylayan ayarlarına dokunmaz.
 */
export function clearStaleRotaCommissionForDossier(
  dosyaId?: number | string | null
): void {
  const all = getAllSavedRotaConfigs()
  let changed = false
  const targetPrefix =
    dosyaId !== undefined && dosyaId !== null && String(dosyaId).trim() !== ''
      ? `dosya_${dosyaId}__`
      : null

  for (const [key, conf] of Object.entries(all)) {
    if (!conf || typeof conf !== 'object') continue
    const matchesKey = targetPrefix ? key.startsWith(targetPrefix) : key.startsWith('dosya_')
    if (!matchesKey) continue

    const hasCommission =
      (Array.isArray(conf.komisyonUyeleri) && conf.komisyonUyeleri.length > 0) ||
      Boolean(
        conf.slots &&
          (conf.slots.komisyon ||
            conf.slots.fiyatArastirmaGorevlileri ||
            conf.slots.muayeneKomisyonu)
      )

    if (hasCommission) {
      const nextSlots = conf.slots ? { ...conf.slots } : undefined
      if (nextSlots) {
        delete nextSlots.komisyon
        delete nextSlots.fiyatArastirmaGorevlileri
        delete nextSlots.muayeneKomisyonu
      }
      all[key] = {
        ...conf,
        komisyonUyeleri: undefined,
        slots: nextSlots,
        updatedAt: new Date().toISOString()
      }
      changed = true
    }
  }

  if (changed) {
    persistAllRotaConfigs(all)
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('commissions:changed', (e: Event) => {
    const targetId = (e as CustomEvent<{ dosyaId?: number | null }>)?.detail?.dosyaId
    clearStaleRotaCommissionForDossier(targetId ?? null)
  })
}

function configToRouteValues(
  conf: TemplateRotaConfig | null,
  targetTemplateId?: string | null,
  isDirectTemplateConf: boolean = false
): RouteValues {
  if (!conf) return {}
  const targetIsMuayene = isMuayeneOrKabulTemplate(targetTemplateId)
  const values: RouteValues = {}

  if (conf.slots) {
    for (const [slotKey, slotVal] of Object.entries(conf.slots)) {
      if (
        slotKey === 'komisyon' ||
        slotKey === 'fiyatArastirmaGorevlileri' ||
        slotKey === 'muayeneKomisyonu'
      ) {
        // Komisyon slotları yalnızca şablona doğrudan kaydedilmişse ve aynı kategorideyse aktarılır
        if (!isDirectTemplateConf) continue
        if (slotKey === 'muayeneKomisyonu' && !targetIsMuayene) continue
        if (slotKey === 'fiyatArastirmaGorevlileri' && targetIsMuayene) continue
      }
      values[slotKey] = slotVal
    }
  }

  if (!values.hazirlayan && conf.hazirlayanPersonelAdi?.trim()) {
    values.hazirlayan = {
      id: `settings_hazirlayan_${conf.hazirlayanPersonelAdi.trim()}`,
      name: conf.hazirlayanPersonelAdi.trim(),
      title: conf.hazirlayanPersonelUnvan?.trim() || undefined
    }
  }

  if (!values.gerceklestirmeGorevlisi && conf.gerceklestirmeGorevlisiAdi?.trim()) {
    values.gerceklestirmeGorevlisi = {
      id: `settings_gerceklestirme_${conf.gerceklestirmeGorevlisiAdi.trim()}`,
      name: conf.gerceklestirmeGorevlisiAdi.trim(),
      title: conf.gerceklestirmeGorevlisiUnvani?.trim() || undefined
    }
  } else if (!values.gerceklestirmeGorevlisi && values.hazirlayan && !Array.isArray(values.hazirlayan)) {
    values.gerceklestirmeGorevlisi = values.hazirlayan
  }

  if (!values.onaylayan && conf.onaylayanPersonelAdi?.trim()) {
    values.onaylayan = {
      id: `settings_onaylayan_${conf.onaylayanPersonelAdi.trim()}`,
      name: conf.onaylayanPersonelAdi.trim(),
      title: conf.onaylayanPersonelUnvan?.trim() || undefined
    }
  }

  if (!values.sunulacakMakam && conf.sunulacakMakamAdi?.trim()) {
    values.sunulacakMakam = {
      id: `settings_unit_${conf.sunulacakMakamAdi.trim()}`,
      name: conf.sunulacakMakamAdi.trim()
    }
  }

  if (
    isDirectTemplateConf &&
    Array.isArray(conf.komisyonUyeleri) &&
    conf.komisyonUyeleri.length > 0
  ) {
    const list: RouteAssignee[] = conf.komisyonUyeleri
      .filter((u) => u && u.adSoyad && u.adSoyad.trim() !== '')
      .map((u) => ({
        id: String(u.id || `settings_member_${u.adSoyad.trim()}`),
        name: u.adSoyad.trim(),
        title: u.unvan?.trim() || undefined,
        role: u.gorevi?.trim() || undefined
      }))
    if (list.length > 0) {
      if (!values.komisyon) values.komisyon = list
      if (targetIsMuayene) {
        if (!values.muayeneKomisyonu) values.muayeneKomisyonu = list
      } else {
        if (!values.fiyatArastirmaGorevlileri) values.fiyatArastirmaGorevlileri = list
      }
    }
  }

  return values
}

/**
 * Seçili şablon ve aktif dosya için "settings" (varsayılan ayarlar) kaynaklı RouteValues sözlüğünü oluşturur.
 * Önce genel ayarları alır, üstüne şablona/dosyaya özel ayarları birleştirir.
 */
export function buildSettingsRouteValues(
  templateId?: string | null,
  dosyaId?: number | string | null
): RouteValues {
  const globalConf = getRotaConfigForTemplate(GLOBAL_ROTA_KEY, dosyaId)
  const directTemplateConf =
    templateId && templateId !== GLOBAL_ROTA_KEY
      ? getDirectRotaConfig(templateId, dosyaId) || getDirectRotaConfig(templateId, null)
      : null
  return {
    ...configToRouteValues(globalConf, templateId, false),
    ...configToRouteValues(directTemplateConf, templateId, true)
  }
}

/**
 * temin360-route-example mimarisine uygun olarak:
 * 1) Şablonun TemplateRouteDefinition şemasını Registry'den alır.
 * 2) settings (varsayılan rota ayarları) + document (aktif dosya verisi) + overrides (manuel seçimler)
 *    kaynaklarını resolveRoute ile çözer.
 * 3) Çözülen adımları (steps) belge verisine (formData) standart alan isimleriyle yazar.
 */
export function resolveTemplateRouteForDocument<T extends Record<string, any>>(
  templateId: string,
  documentData: T,
  dosyaId?: number | string | null,
  overrides?: readonly RouteOverride[]
): {
  resolvedRoute: ResolvedDocumentRoute
  enrichedData: T
} {
  const definition = getTemplateRouteDefinition(templateId)
  const documentValues = extractDocumentRouteValues(documentData, definition)
  const settingsValues = buildSettingsRouteValues(templateId, dosyaId)
  const effectiveConf = getRotaConfigForTemplate(templateId, dosyaId)

  const activeOverrides: readonly RouteOverride[] = [
    ...(overrides || []),
    ...(Array.isArray(documentData?.routeOverrides) ? documentData.routeOverrides : [])
  ]

  // Şablonda tanımlı olmayan eski override slotlarını filtrele
  const allowedSlots = new Set(definition.slots.map((s) => s.id))
  const validOverrides = activeOverrides.filter((o) => o && allowedSlots.has(o.slotId))

  const resolvedRoute = resolveRoute({
    definition,
    settings: settingsValues,
    document: documentValues,
    overrides: validOverrides,
    strict: false
  })

  const enrichedData = applyResolvedRouteToDocumentData(documentData, resolvedRoute)

  if (effectiveConf) {
    const hasManualBirim =
      documentData?.birimId !== undefined &&
      documentData?.birimId !== null &&
      String(documentData.birimId).trim() !== '' &&
      !documentData?._isBaseDefaultAntet

    const hasManualAntet =
      Array.isArray(documentData?.antetSatirlari) &&
      documentData.antetSatirlari.length > 0 &&
      !documentData?._isBaseDefaultAntet

    // 1. Antet ve Birim Senkronizasyonu (Manuel snapshot verisi yoksa veya varsayılan antetse uygulanır)
    if (!hasManualBirim) {
      if (effectiveConf.birimAdi?.trim()) {
        const bAdi = effectiveConf.birimAdi.trim()
        ;(enrichedData as any).birimAdi = bAdi
        ;(enrichedData as any).birim_adi = bAdi
        ;(enrichedData as any).birim = bAdi
        ;(enrichedData as any).harcamaBirimi = bAdi
        ;(enrichedData as any).harcama_birimi = bAdi
        ;(enrichedData as any).ihalesiYapilacakBirim = bAdi
        ;(enrichedData as any).mudurluk = bAdi
      }
      if (
        effectiveConf.birimId !== undefined &&
        effectiveConf.birimId !== null &&
        String(effectiveConf.birimId).trim() !== ''
      ) {
        ;(enrichedData as any).birimId = effectiveConf.birimId
        ;(enrichedData as any).birim_id = effectiveConf.birimId
      }
      if (effectiveConf.antetEkSatir) {
        ;(enrichedData as any).antetEkSatir = effectiveConf.antetEkSatir
        ;(enrichedData as any).antet_ek_satir = effectiveConf.antetEkSatir
      }
      if (effectiveConf.antetBirimGosterilsin !== undefined) {
        ;(enrichedData as any).antetBirimGosterilsin = effectiveConf.antetBirimGosterilsin
      }
    }

    if (!hasManualAntet) {
      if (
        Array.isArray(effectiveConf.antetSatirlari) &&
        effectiveConf.antetSatirlari.length > 0
      ) {
        ;(enrichedData as any).antetSatirlari = [...effectiveConf.antetSatirlari]
      }
    }

    const hasSlotOverride = (slotId: string) =>
      validOverrides.some((o) => o.slotId === slotId)

    const directDosyaTplConf =
      dosyaId !== undefined &&
      dosyaId !== null &&
      String(dosyaId).trim() !== '' &&
      templateId !== GLOBAL_ROTA_KEY
        ? getDirectRotaConfig(templateId, dosyaId)
        : null

    const hasResolvedStepFromDocument = (slotId: string) =>
      resolvedRoute.steps.some((s) => s.id === slotId && s.origin === 'document' && s.value !== null)

    // 2. Hazırlayan, Onaylayan ve Olur Yazısı Senkronizasyonu
    // Dosyadan (document) gelen yetkili verisini __global__ ayarıyla ezme;
    // yalnızca alan boşsa veya bu dosya+şablon için açıkça özel rota kaydedilmişse uygula.
    if (
      !hasSlotOverride('hazirlayan') &&
      effectiveConf.hazirlayanPersonelAdi?.trim() &&
      (Boolean(directDosyaTplConf?.hazirlayanPersonelAdi?.trim()) ||
        !hasResolvedStepFromDocument('hazirlayan'))
    ) {
      const hAd = effectiveConf.hazirlayanPersonelAdi.trim()
      const hUnvan = effectiveConf.hazirlayanPersonelUnvan?.trim() || ''
      ;(enrichedData as any).hazirlayanPersonelAdi = hAd
      ;(enrichedData as any).hazirlayanPersonelUnvan = hUnvan
      ;(enrichedData as any).hazirlayan = hAd
      ;(enrichedData as any).hazirlayanPersonel = hAd
    }
    if (
      !hasSlotOverride('gerceklestirmeGorevlisi') &&
      effectiveConf.gerceklestirmeGorevlisiAdi?.trim() &&
      (Boolean(directDosyaTplConf?.gerceklestirmeGorevlisiAdi?.trim()) ||
        !String((enrichedData as any).gerceklestirmeGorevlisiAdi || '').trim())
    ) {
      const gAd = effectiveConf.gerceklestirmeGorevlisiAdi.trim()
      const gUnvan = effectiveConf.gerceklestirmeGorevlisiUnvani?.trim() || ''
      ;(enrichedData as any).gerceklestirmeGorevlisiAdi = gAd
      ;(enrichedData as any).gerceklestirmeGorevlisiUnvan = gUnvan
    }
    if (
      !hasSlotOverride('onaylayan') &&
      !hasSlotOverride('harcamaYetkilisi') &&
      effectiveConf.onaylayanPersonelAdi?.trim()
    ) {
      const oAd = effectiveConf.onaylayanPersonelAdi.trim()
      const oUnvan = effectiveConf.onaylayanPersonelUnvan?.trim() || ''
      ;(enrichedData as any).onaylayanPersonelAdi = oAd
      ;(enrichedData as any).onaylayanPersonelUnvan = oUnvan
      ;(enrichedData as any).harcamaYetkilisiAdi = oAd
      ;(enrichedData as any).harcamaYetkilisiUnvan = oUnvan
      ;(enrichedData as any).baskanAdi = oAd
      ;(enrichedData as any).onaylayan = oAd
    }
    if (
      !hasSlotOverride('makam') &&
      !hasSlotOverride('sunulacakMakam') &&
      effectiveConf.sunulacakMakamAdi?.trim() &&
      (Boolean(directDosyaTplConf?.sunulacakMakamAdi?.trim()) ||
        !hasResolvedStepFromDocument('sunulacakMakam'))
    ) {
      ;(enrichedData as any).sunulacakMakamAdi = effectiveConf.sunulacakMakamAdi.trim()
      ;(enrichedData as any).sunulacakMakam = effectiveConf.sunulacakMakamAdi.trim()
    }
    if (effectiveConf.olurYazisi !== undefined) {
      ;(enrichedData as any).olurYazisi = effectiveConf.olurYazisi
    }

    // 3. Komisyon Üyeleri & Görevlendirilenler Senkronizasyonu:
    // - Dosyanın kendi canlı DATA_TeminKomisyon kadrosu (_hasLiveDossierCommission) varsa,
    //   yalnızca bu dosya ve bu şablon için açıkça kaydedilmiş (directDosyaTplConf) komisyon listesi onu geçersiz kılabilir.
    // - Piyasa komisyonu ile Muayene komisyonu ASLA birbirinin üzerine kopyalanmaz.
    const candidateCommissionSource = documentData?._hasLiveDossierCommission
      ? directDosyaTplConf?.komisyonUyeleri
      : directDosyaTplConf?.komisyonUyeleri ||
        getDirectRotaConfig(templateId, null)?.komisyonUyeleri

    if (
      !hasSlotOverride('komisyon') &&
      !hasSlotOverride('fiyatArastirmaGorevlileri') &&
      !hasSlotOverride('muayeneKomisyonu') &&
      Array.isArray(candidateCommissionSource) &&
      candidateCommissionSource.length > 0
    ) {
      const validMembers = candidateCommissionSource.filter(
        (u) => u && u.adSoyad && u.adSoyad.trim() !== ''
      )
      if (validMembers.length > 0) {
        const isMuayene = isMuayeneOrKabulTemplate(templateId)
        ;(enrichedData as any).komisyonUyeleri = validMembers
        if (isMuayene) {
          ;(enrichedData as any).muayeneKomisyonu = validMembers
        } else {
          ;(enrichedData as any).fiyatKomisyonu = validMembers
        }
        ;(enrichedData as any).gorevlendirilenler = validMembers
        ;(enrichedData as any).gorevliler = validMembers
        ;(enrichedData as any).dagitimListesi = validMembers
      }
    }
  }
  return { resolvedRoute, enrichedData }
}
