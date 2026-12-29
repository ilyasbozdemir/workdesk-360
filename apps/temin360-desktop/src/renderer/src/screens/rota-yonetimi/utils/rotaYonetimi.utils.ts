import type {
  RouteAssignee,
  RouteOverride,
  RouteValues,
  TemplateRouteDefinition
} from '@temin360/direct-procurement-core/contracts'
import {
  InstitutionalHeaderProvider,
  isMuayeneOrKabulTemplate,
  resolveDossierCommissionForTemplate
} from '@temin360/document-templates'
import {
  applyResolvedRouteToDocumentData,
  extractDocumentRouteValues,
  resolveRoute
} from '@worksuite-360/document-engine'
import {
  filterTemplatesByStage,
  TEMPLATE_OPTIONS
} from '../../dosya/components/DocumentPreviewModalV3/utils'
import {
  GLOBAL_ROTA_KEY,
  buildSettingsRouteValues,
  getRotaConfigForTemplate
} from '../../../services/rotaDefaultsService'

export type RotaScopeMode = 'global' | 'dosya'
export type RotaPanelTab = 'rota' | 'preview'

export const DEFAULT_PREVIEW_TEMPLATE_KEY = 'piyasa-fiyat-arastirma-gorevlendirmesi'

export function getDefaultSunumMakami(rawDosyaBirim: string, existingMakam?: string): string {
  if (existingMakam) return existingMakam
  const upperTitle = rawDosyaBirim.toLocaleUpperCase('tr-TR')
  if (upperTitle.endsWith('MÜDÜRLÜĞÜ')) return `${upperTitle}NE`
  if (upperTitle.endsWith('BAŞKANLIĞI')) return `${upperTitle}NA`
  return `${upperTitle} MAKAMINA`
}

export function filterRotaTemplates(selectedStageId: number | 'all', templateSearch: string) {
  let list =
    selectedStageId === 'all'
      ? TEMPLATE_OPTIONS
      : filterTemplatesByStage(selectedStageId, TEMPLATE_OPTIONS)

  const trimmed = templateSearch.trim()
  if (trimmed) {
    const q = trimmed.toLocaleLowerCase('tr-TR')
    list = list.filter(
      (t) =>
        t.title.toLocaleLowerCase('tr-TR').includes(q) ||
        t.id.toLocaleLowerCase('tr-TR').includes(q) ||
        (t.categoryLabel && t.categoryLabel.toLocaleLowerCase('tr-TR').includes(q))
    )
  }
  return list
}

export function getTemplateTitleById(templateId: string): string {
  if (templateId === GLOBAL_ROTA_KEY) {
    return 'Tüm Belgeler İçin Genel Varsayılan Rota'
  }
  const found = TEMPLATE_OPTIONS.find((t) => t.id === templateId)
  return found?.title || templateId
}

export interface BuildRotaFormDataParams {
  selectedTemplateId: string
  effectiveDosyaId: number | null
  kurumInfo: any
  institutionName?: string
  dosyaInfo: any
  birimListesi: any[]
  personelListesi: any[]
  dosyaKomisyonListesi: any[]
  activeDefinition: TemplateRouteDefinition
  samplePreviewTemplateKey: string
}

export function buildRotaFormData({
  selectedTemplateId,
  effectiveDosyaId,
  kurumInfo,
  institutionName,
  dosyaInfo,
  birimListesi,
  personelListesi,
  dosyaKomisyonListesi,
  activeDefinition,
  samplePreviewTemplateKey
}: BuildRotaFormDataParams): Record<string, any> {
  const conf = getRotaConfigForTemplate(selectedTemplateId, effectiveDosyaId)
  const settingsValues = buildSettingsRouteValues(selectedTemplateId, effectiveDosyaId)

  const fallbackKurumAdi =
    conf?.kurumAdi || kurumInfo?.kurum_adi || institutionName || 'KAMU KURUMU'
  const baseKurumAntet = InstitutionalHeaderProvider.parseKurumBaseAntetLines(
    kurumInfo,
    fallbackKurumAdi
  )

  const initialBirimId =
    conf?.birimId ?? (effectiveDosyaId ? dosyaInfo?.birim_id : null) ?? null
  const initialBirimAdi =
    conf?.birimAdi ||
    (effectiveDosyaId
      ? dosyaInfo?.birim || dosyaInfo?.harcama_birimi || dosyaInfo?.antet_ek_satir || ''
      : '') ||
    ''
  const initialAntetEkSatir =
    conf?.antetEkSatir || (effectiveDosyaId ? dosyaInfo?.antet_ek_satir || '' : '') || ''

  const birimRes = InstitutionalHeaderProvider.resolveBirimSelection({
    birimId: initialBirimId,
    birimAdi: initialBirimAdi,
    birimList: birimListesi,
    personelList: personelListesi,
    kurumRow: kurumInfo,
    baseAntetLines: baseKurumAntet,
    dosyaAntetEkSatir: initialAntetEkSatir,
    fallbackInstitutionName: fallbackKurumAdi
  })

  const resolvedAntetLines =
    Array.isArray(conf?.antetSatirlari) && conf.antetSatirlari.length > 0
      ? [...conf.antetSatirlari]
      : birimRes.antetSatirlari

  const resolvedBirimName = birimRes.birimAdi || initialBirimAdi

  const hasLiveDossierCommission =
    Boolean(effectiveDosyaId) &&
    Array.isArray(dosyaKomisyonListesi) &&
    dosyaKomisyonListesi.length > 0

  const komisyonUyeleri = (() => {
    if (
      !hasLiveDossierCommission &&
      selectedTemplateId !== GLOBAL_ROTA_KEY &&
      Array.isArray(conf?.komisyonUyeleri) &&
      conf.komisyonUyeleri.length > 0
    ) {
      return conf.komisyonUyeleri
    }

    if (Array.isArray(dosyaKomisyonListesi) && dosyaKomisyonListesi.length > 0) {
      const targetTpl =
        selectedTemplateId === GLOBAL_ROTA_KEY
          ? samplePreviewTemplateKey || DEFAULT_PREVIEW_TEMPLATE_KEY
          : selectedTemplateId
      const resolvedOnaylayan =
        conf?.onaylayanPersonelAdi ||
        dosyaInfo?.harcama_yetkilisi_ad_soyad ||
        birimRes.harcamaYetkilisiAdi ||
        ''

      return resolveDossierCommissionForTemplate(dosyaKomisyonListesi, {
        templateId: targetTpl,
        personelList: personelListesi,
        onaylayanAdi: resolvedOnaylayan
      })
    }
    return []
  })()

  const baseDocDataObj: Record<string, any> = {
    kurumAdi: fallbackKurumAdi,
    birimId: birimRes.birimId ?? initialBirimId,
    birim_id: birimRes.birimId ?? initialBirimId,
    birimAdi: resolvedBirimName,
    birim_adi: resolvedBirimName,
    birim: resolvedBirimName,
    mudurluk: resolvedBirimName,
    harcamaBirimi: resolvedBirimName,
    harcama_birimi: resolvedBirimName,
    ihalesiYapilacakBirim: resolvedBirimName,
    antetEkSatir: birimRes.antetEkSatir || initialAntetEkSatir,
    antet_ek_satir: birimRes.antetEkSatir || initialAntetEkSatir,
    antetSatirlari: resolvedAntetLines,
    hazirlayanPersonelAdi:
      conf?.hazirlayanPersonelAdi ||
      dosyaInfo?.hazirlayan_ad_soyad ||
      birimRes.gerceklestirmeGorevlisiAdi ||
      '',
    hazirlayanPersonelUnvan:
      conf?.hazirlayanPersonelUnvan ||
      dosyaInfo?.hazirlayan_unvan ||
      birimRes.gerceklestirmeGorevlisiUnvan ||
      '',
    gerceklestirmeGorevlisiAdi:
      conf?.gerceklestirmeGorevlisiAdi ||
      dosyaInfo?.gerceklestirme_gorevlisi_ad_soyad ||
      birimRes.gerceklestirmeGorevlisiAdi ||
      '',
    gerceklestirmeGorevlisiUnvani:
      conf?.gerceklestirmeGorevlisiUnvani ||
      dosyaInfo?.gerceklestirme_gorevlisi_unvan ||
      birimRes.gerceklestirmeGorevlisiUnvan ||
      '',
    onaylayanPersonelAdi:
      conf?.onaylayanPersonelAdi ||
      dosyaInfo?.harcama_yetkilisi_ad_soyad ||
      birimRes.harcamaYetkilisiAdi ||
      '',
    onaylayanPersonelUnvan:
      conf?.onaylayanPersonelUnvan ||
      dosyaInfo?.harcama_yetkilisi_unvan ||
      birimRes.harcamaYetkilisiUnvan ||
      '',
    sunulacakMakamAdi:
      conf?.sunulacakMakamAdi ||
      dosyaInfo?.sunulacak_makam ||
      birimRes.sunulacakMakamAdi ||
      '',
    komisyonUyeleri,
    olurYazisi: conf?.olurYazisi ?? true,
    routeOverrides: []
  }

  const docValues = extractDocumentRouteValues(baseDocDataObj, activeDefinition)
  const resolved = resolveRoute({
    definition: activeDefinition,
    settings: settingsValues,
    document: docValues,
    overrides: [],
    strict: false
  })

  return applyResolvedRouteToDocumentData(baseDocDataObj, resolved)
}

export interface MergePreviewDataParams {
  baseDocData: Record<string, any>
  formData: Record<string, any>
  logoLeft: string | null
  logoRight: string | null
  effectivePreviewTemplateKey: string
  effectiveDosyaId: number | null
  dosyaKomisyonListesi: any[]
  personelListesi: any[]
}

export function mergePreviewDocumentData({
  baseDocData,
  formData,
  logoLeft,
  logoRight,
  effectivePreviewTemplateKey,
  effectiveDosyaId,
  dosyaKomisyonListesi,
  personelListesi
}: MergePreviewDataParams): Record<string, any> {
  const merged: Record<string, any> = {
    ...(baseDocData || {}),
    ...formData
  }

  if (Array.isArray(formData.antetSatirlari) && formData.antetSatirlari.length > 0) {
    merged.antetSatirlari = formData.antetSatirlari
  }
  if (formData.birimAdi) {
    merged.birimAdi = formData.birimAdi
    merged.birim = formData.birimAdi
    merged.mudurluk = formData.birimAdi
    merged.harcamaBirimi = formData.birimAdi
  }
  if (formData.kurumAdi) {
    merged.kurumAdi = formData.kurumAdi
  }
  if (formData.onaylayanPersonelAdi) {
    merged.onaylayanPersonelAdi = formData.onaylayanPersonelAdi
    merged.onaylayanPersonelUnvan = formData.onaylayanPersonelUnvan
    merged.harcamaYetkilisiAdi = formData.onaylayanPersonelAdi
    merged.harcamaYetkilisiUnvan = formData.onaylayanPersonelUnvan
    merged.baskanAdi = formData.onaylayanPersonelAdi
  }
  if (formData.hazirlayanPersonelAdi) {
    merged.hazirlayanPersonelAdi = formData.hazirlayanPersonelAdi
    merged.hazirlayanPersonelUnvan = formData.hazirlayanPersonelUnvan
    merged.gerceklestirmeGorevlisiAdi =
      formData.gerceklestirmeGorevlisiAdi || formData.hazirlayanPersonelAdi
    merged.gerceklestirmeGorevlisiUnvan =
      formData.gerceklestirmeGorevlisiUnvan || formData.hazirlayanPersonelUnvan
  }

  const isPreviewMuayene = isMuayeneOrKabulTemplate(effectivePreviewTemplateKey)
  const hasManualKomisyonOverride =
    Array.isArray(formData.routeOverrides) &&
    formData.routeOverrides.some(
      (o: any) =>
        o &&
        (o.slotId === 'komisyon' ||
          o.slotId === 'fiyatArastirmaGorevlileri' ||
          o.slotId === 'muayeneKomisyonu')
    )

  const previewCommissionMembers = (() => {
    if (hasManualKomisyonOverride && Array.isArray(formData.komisyonUyeleri)) {
      return formData.komisyonUyeleri
    }
    if (
      effectiveDosyaId &&
      Array.isArray(dosyaKomisyonListesi) &&
      dosyaKomisyonListesi.length > 0
    ) {
      return resolveDossierCommissionForTemplate(dosyaKomisyonListesi, {
        templateId: effectivePreviewTemplateKey,
        personelList: personelListesi,
        onaylayanAdi: merged.onaylayanPersonelAdi || ''
      })
    }
    return Array.isArray(formData.komisyonUyeleri) ? formData.komisyonUyeleri : []
  })()

  merged.personelListesi = personelListesi
  merged.komisyonUyeleri = previewCommissionMembers
  merged.gorevliler = previewCommissionMembers
  merged.gorevlendirilenler = previewCommissionMembers
  merged.dagitimListesi = previewCommissionMembers
  if (isPreviewMuayene) {
    merged.muayeneKomisyonu = previewCommissionMembers
  } else {
    merged.fiyatKomisyonu = previewCommissionMembers
  }
  if (formData.sunulacakMakamAdi) {
    merged.sunulacakMakamAdi = formData.sunulacakMakamAdi
    merged.sunulacakMakam = formData.sunulacakMakamAdi
    merged.makam = formData.sunulacakMakamAdi
  }
  if (formData.olurYazisi !== undefined) {
    merged.olurYazisi = formData.olurYazisi
  }

  merged.solLogo = formData.solLogo || logoLeft || null
  merged.sagLogo = formData.sagLogo || logoRight || null

  return merged
}

export function buildRotaConfigToSave(
  formData: Record<string, any>,
  activeDefinition: TemplateRouteDefinition,
  selectedTemplateId: string,
  effectiveDosyaId: number | null
) {
  const docValues = extractDocumentRouteValues(formData, activeDefinition)
  const settingsValues = buildSettingsRouteValues(selectedTemplateId, effectiveDosyaId)
  const rawOverrides: RouteOverride[] = Array.isArray(formData?.routeOverrides)
    ? formData.routeOverrides
    : []
  const allowed = new Set(activeDefinition.slots.map((s) => s.id))
  const validOverrides = rawOverrides.filter((o) => o && allowed.has(o.slotId))

  const resolved = resolveRoute({
    definition: activeDefinition,
    settings: settingsValues,
    document: docValues,
    overrides: validOverrides,
    strict: false
  })

  const slots: RouteValues = {}
  for (const step of resolved.steps) {
    if (step.value !== null) {
      slots[step.id] = step.value
    }
  }

  const hazirlayanVal = slots.hazirlayan as RouteAssignee | undefined
  const gerceklestirmeVal = slots.gerceklestirme as RouteAssignee | undefined
  const onaylayanVal = slots.onaylayan as RouteAssignee | undefined
  const makamVal = slots.makam as RouteAssignee | undefined
  const komisyonVal = slots.komisyon as RouteAssignee[] | undefined

  return {
    rota: Array.isArray(formData.rota) ? formData.rota : [],
    slots,
    birimId: formData.birimId ?? formData.birim_id ?? undefined,
    birimAdi:
      formData.birimAdi ||
      formData.birim_adi ||
      formData.birim ||
      formData.mudurluk ||
      undefined,
    antetEkSatir: formData.antetEkSatir || formData.antet_ek_satir || undefined,
    kurumAdi: formData.kurumAdi || undefined,
    antetSatirlari:
      Array.isArray(formData.antetSatirlari) && formData.antetSatirlari.length > 0
        ? formData.antetSatirlari
        : undefined,
    hazirlayanPersonelAdi: hazirlayanVal?.name || formData.hazirlayanPersonelAdi,
    hazirlayanPersonelUnvan: hazirlayanVal?.title || formData.hazirlayanPersonelUnvan,
    gerceklestirmeGorevlisiAdi:
      gerceklestirmeVal?.name || formData.gerceklestirmeGorevlisiAdi,
    gerceklestirmeGorevlisiUnvani:
      gerceklestirmeVal?.title || formData.gerceklestirmeGorevlisiUnvani,
    onaylayanPersonelAdi: onaylayanVal?.name || formData.onaylayanPersonelAdi,
    onaylayanPersonelUnvan: onaylayanVal?.title || formData.onaylayanPersonelUnvan,
    sunulacakMakamAdi: makamVal?.name || formData.sunulacakMakamAdi,
    komisyonUyeleri: Array.isArray(komisyonVal)
      ? komisyonVal.map((m) => ({
          id: m.id,
          adSoyad: m.name,
          unvan: m.title,
          gorevi: m.role,
          imzaTuru: m.imzaTuru || 'İmza',
          asilMi: m.asilMi ?? 1,
          birimId: m.unitId,
          birim: m.unitName
        }))
      : undefined,
    olurYazisi: formData.olurYazisi ?? true
  }
}

export function buildRotaSnapshotPatch(
  configToSave: ReturnType<typeof buildRotaConfigToSave>,
  templateId: string
): Record<string, any> {
  const isTplMuayene = isMuayeneOrKabulTemplate(templateId)
  return {
    antetSatirlari: configToSave.antetSatirlari,
    birimAdi: configToSave.birimAdi,
    birimId: configToSave.birimId,
    antetEkSatir: configToSave.antetEkSatir,
    antetBirimGosterilsin: (configToSave as any).antetBirimGosterilsin !== false,
    hazirlayanPersonelAdi: configToSave.hazirlayanPersonelAdi,
    hazirlayanPersonelUnvan: configToSave.hazirlayanPersonelUnvan,
    onaylayanPersonelAdi: configToSave.onaylayanPersonelAdi,
    onaylayanPersonelUnvan: configToSave.onaylayanPersonelUnvan,
    gerceklestirmeGorevlisiAdi: configToSave.gerceklestirmeGorevlisiAdi,
    gerceklestirmeGorevlisiUnvan: configToSave.gerceklestirmeGorevlisiUnvani,
    olurYazisi: configToSave.olurYazisi,
    komisyonUyeleri: configToSave.komisyonUyeleri,
    gorevlendirilenler: configToSave.komisyonUyeleri,
    ...(isTplMuayene
      ? { muayeneKomisyonu: configToSave.komisyonUyeleri }
      : { fiyatKomisyonu: configToSave.komisyonUyeleri }),
    dagitimListesi: configToSave.komisyonUyeleri
  }
}
