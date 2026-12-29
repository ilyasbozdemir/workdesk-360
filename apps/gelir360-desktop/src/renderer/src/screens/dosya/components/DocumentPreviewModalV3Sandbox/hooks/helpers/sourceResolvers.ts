import {
  buildFirmTargetFields,
  DocumentEngine,
  extractFirmId,
  findFirmRecord
} from '@worksuite-360/document-engine'
import { getProcurementClient } from '../../../../../../services/procurement/procurementClient'
import {
  isMuayeneOrKabulTemplate,
  normalizePersonelLookupKey,
  resolveDossierCommissionForTemplate,
  sanitizeCommissionMemberUnvan
} from '@temin360/document-templates'
import {
  DocumentResolver,
  DocumentSource,
  DocumentResolveContext,
  DocumentResolveResult
} from '../../types'
import { TEMPLATE_OPTIONS, TemplateOptionItem } from '../../templateResolver'
import { ihtiyacRaporuService } from '../../../../../../services/ihtiyacRaporuService'
import { mapRaporToLuzumMuzekkeresiData } from '../../../../../../services/ihtiyacRaporuAdapter'
import { kurumService } from '../../../../../../services/kurumService'
import { useSettingsStore } from '../../../../../../store/settingsStore'
import { onAppEvent } from '../../../../../../utils/appEvents'

export const IHTIYAC_RAPORU_TEMPLATES: TemplateOptionItem[] = [
  {
    id: 'luzum_muzekkeresi',
    name: 'LuzumMuzekkeresi',
    title: 'Standart Form: Lüzum Müzekkeresi',
    category: 'ihtiyac-raporu',
    categoryLabel: 'İhtiyaç & Talep',
    description: 'İhtiyaç raporu gerekçesi ve kalemlerinden otomatik derlenen resmî onay belgesi'
  },
  {
    id: 'luzum_onay_eki',
    name: 'LuzumMuzekkeresiOnayEki',
    title: 'Lüzum Müzekkeresi Onay Eki (Çizelge)',
    category: 'ihtiyac-raporu',
    categoryLabel: 'İhtiyaç & Talep',
    description:
      'Lüzum Müzekkeresine eklenen ayrıntılı malzeme, hizmet ve yapım kalemleri çizelgesi'
  }
]


export interface DosyaListsResult {
  personel: any[]
  birim: any[]
  firma: any[]
  komisyon: any[]
}

const DOSYA_LISTS_CACHE_TTL_MS = 30_000
const MAX_CACHED_DOSSIERS = 16
const dosyaListsCache = new Map<
  number,
  { promise: Promise<DosyaListsResult>; timestamp: number }
>()

/**
 * Dosya bazlı liste önbelleğini temizler.
 * dosyaId verilirse yalnızca o dosyanın önbelleği silinir; verilmezse tümü temizlenir.
 */
export function invalidateDosyaListsCache(dosyaId?: number | null): void {
  if (typeof dosyaId === 'number' && Number.isInteger(dosyaId) && dosyaId > 0) {
    dosyaListsCache.delete(dosyaId)
  } else {
    dosyaListsCache.clear()
  }
}

let listCacheEventsBound = false
function ensureListCacheInvalidationListeners(): void {
  if (listCacheEventsBound || typeof window === 'undefined') return
  listCacheEventsBound = true

  onAppEvent(
    [
      'items:changed',
      'bids:changed',
      'commissions:changed',
      'documents:changed',
      'dossier:updated',
      'dossier:created',
      'dossier:deleted',
      'status:changed'
    ],
    (event) => {
      const targetDosyaId = event.payload?.dosyaId
      if (typeof targetDosyaId === 'number' && targetDosyaId > 0) {
        invalidateDosyaListsCache(targetDosyaId)
      } else {
        invalidateDosyaListsCache()
      }
    }
  )

  onAppEvent(['settings:changed', 'workspace:changed', 'workspace:refreshed'], () => {
    invalidateDosyaListsCache()
  })
}

async function fetchDosyaListsUncached(dosyaId: number): Promise<DosyaListsResult> {
  if (typeof window === 'undefined' || !window.electron?.ipcRenderer) {
    return { personel: [], birim: [], firma: [], komisyon: [] }
  }
  try {
    const res = await getProcurementClient().getPreviewDosyaLists(dosyaId)
    if (res && res.success && res.data) {
      return {
        personel: Array.isArray(res.data.personel) ? res.data.personel : [],
        birim: Array.isArray(res.data.birim) ? res.data.birim : [],
        firma: Array.isArray(res.data.firma) ? res.data.firma : [],
        komisyon: Array.isArray(res.data.komisyon) ? res.data.komisyon : []
      }
    }
    return { personel: [], birim: [], firma: [], komisyon: [] }
  } catch (err) {
    console.warn('[sourceResolvers] dosya liste IPC hatası:', err)
    return { personel: [], birim: [], firma: [], komisyon: [] }
  }
}

export async function loadDosyaLists(
  dosyaId: number,
  options?: { forceRefresh?: boolean }
): Promise<DosyaListsResult> {
  ensureListCacheInvalidationListeners()
  const now = Date.now()
  if (!options?.forceRefresh && dosyaId > 0) {
    const existing = dosyaListsCache.get(dosyaId)
    if (existing && now - existing.timestamp < DOSYA_LISTS_CACHE_TTL_MS) {
      return existing.promise
    }
  }

  const fetchPromise = fetchDosyaListsUncached(dosyaId).catch((err) => {
    dosyaListsCache.delete(dosyaId)
    throw err
  })

  if (dosyaId > 0) {
    if (dosyaListsCache.size >= MAX_CACHED_DOSSIERS) {
      const oldestKey = dosyaListsCache.keys().next().value
      if (oldestKey !== undefined) {
        dosyaListsCache.delete(oldestKey)
      }
    }
    dosyaListsCache.set(dosyaId, { promise: fetchPromise, timestamp: now })
  }

  return fetchPromise
}

export const dosyaResolver: DocumentResolver = {
  async templates(_source: DocumentSource): Promise<TemplateOptionItem[]> {
    void _source
    return TEMPLATE_OPTIONS
  },

  async resolve(
    source: DocumentSource,
    templateId: string,
    context?: DocumentResolveContext
  ): Promise<DocumentResolveResult> {
    if (source.kind !== 'dosya') {
      throw new Error(
        `dosyaResolver yalnızca "dosya" kaynaklarını destekler. Alınan: ${source.kind}`
      )
    }

    const lists = await loadDosyaLists(source.dosyaId)

    const rawFirma = (context?.selectedFirma as Record<string, unknown> | null) || null
    const contextScopeFirmId = extractFirmId(context?.scopeId)
    const derivedFirmId = extractFirmId(rawFirma) ?? contextScopeFirmId
    const effectiveScopeType =
      context?.scopeType ?? (derivedFirmId !== null ? 'firm' : 'general')
    const effectiveScopeId =
      context?.scopeId !== undefined && context?.scopeId !== null
        ? context.scopeId
        : derivedFirmId
    const effectiveScopeKey =
      context?.scopeKey ||
      (effectiveScopeType === 'firm' && effectiveScopeId !== null
        ? `firma:${String(effectiveScopeId)}`
        : 'default')

    let docRecord = await DocumentEngine.loadOrCreateDocument({
      dosyaId: source.dosyaId,
      documentId: context?.persistentDocumentId ?? undefined,
      templateKey: templateId,
      scopeType: effectiveScopeType,
      scopeId: effectiveScopeId,
      scopeKey: effectiveScopeKey,
      context: {
        ...context,
        personelListesi: context?.personelListesi ?? lists.personel,
        birimListesi: context?.birimListesi ?? lists.birim,
        firmaListesi: context?.firmaListesi ?? lists.firma
      }
    })

    // Eğer belge örneği henüz kalıcı bir documentId'ye sahip değilse (veya kopya belge modundaysak),
    // merkezi DocumentInstanceService üzerinden deterministik veya kopya UUID örneği aç/oluştur.
    let ensuredInstanceMeta: {
      documentId?: string | null
      version?: number
      isLocked?: boolean
      scopeType?: 'general' | 'firm' | 'custom'
      scopeId?: string | number | null
      scopeKey?: string | null
    } = {
      documentId: docRecord.documentId ?? null,
      version: docRecord.version ?? 0,
      isLocked: Boolean(docRecord.isLocked),
      scopeType: docRecord.scopeType ?? effectiveScopeType,
      scopeId: docRecord.scopeId ?? effectiveScopeId,
      scopeKey: docRecord.scopeKey ?? effectiveScopeKey
    }

    if (
      typeof window !== 'undefined' &&
      (window as any).electron?.ipcRenderer &&
      (!docRecord.isExisting || (context?.allowDuplicateCopy && !context?.persistentDocumentId))
    ) {
      try {
        const client = getProcurementClient()
        const instanceRes = context?.allowDuplicateCopy
          ? await client.createDocumentInstance({
              dosyaId: source.dosyaId,
              templateKey: templateId,
              scope: {
                scopeType: effectiveScopeType,
                scopeId: effectiveScopeId,
                scopeKey: effectiveScopeKey
              },
              allowDuplicateCopy: true,
              initialData: {
                ...((docRecord.data as Record<string, unknown>) || {}),
                ...(context?.initialData && typeof context.initialData === 'object'
                  ? context.initialData
                  : {})
              }
            })
          : await client.openDocumentInstance({
              documentId: context?.persistentDocumentId || undefined,
              dosyaId: source.dosyaId,
              templateKey: templateId,
              scope: {
                scopeType: effectiveScopeType,
                scopeId: effectiveScopeId,
                scopeKey: effectiveScopeKey
              },
              createIfMissing: false
            })

        if (instanceRes?.success && instanceRes.data) {
          ensuredInstanceMeta = {
            documentId: instanceRes.data.documentId ?? ensuredInstanceMeta.documentId,
            version: Number(instanceRes.data.version ?? ensuredInstanceMeta.version ?? 0),
            isLocked: Boolean(instanceRes.data.isLocked ?? ensuredInstanceMeta.isLocked),
            scopeType: instanceRes.data.scopeType ?? ensuredInstanceMeta.scopeType,
            scopeId: instanceRes.data.scopeId ?? ensuredInstanceMeta.scopeId,
            scopeKey: instanceRes.data.scopeKey ?? ensuredInstanceMeta.scopeKey
          }
          if (instanceRes.data.data && typeof instanceRes.data.data === 'object') {
            docRecord = {
              ...docRecord,
              data: {
                ...((docRecord.data as Record<string, unknown>) || {}),
                ...instanceRes.data.data
              },
              isExisting: true
            }
          }
        }
      } catch {
        // IPC hazır değilse (test vb.) bellek içi veri ile devam edilir
      }
    }

    const headerObj = (docRecord.headerData || {}) as Record<string, unknown>
    const rawDocData = (docRecord.data || {}) as Record<string, unknown>
    const hasSavedSnapshot = Boolean(docRecord.isExisting)
    const defaultKurumIci = useSettingsStore.getState().defaultKurumIci

    const dataObj: Record<string, unknown> = {
      ...headerObj,
      ...(!hasSavedSnapshot && context?.initialData && typeof context.initialData === 'object'
        ? context.initialData
        : {}),
      ...rawDocData,
      ...(ensuredInstanceMeta.documentId
        ? { documentId: ensuredInstanceMeta.documentId }
        : {}),
      scopeType: ensuredInstanceMeta.scopeType,
      scopeId: ensuredInstanceMeta.scopeId ?? null,
      scopeKey: ensuredInstanceMeta.scopeKey ?? 'default',
      _hasSavedSnapshot: hasSavedSnapshot,
      _isBaseDefaultAntet: !hasSavedSnapshot,
      // Kayıtlı snapshot yoksa (veya eski snapshot'ta kurumIci kaydedilmemişse)
      // data.mapping.ts'deki sabit true yerine Kurum Ayarları'ndaki varsayılan tercihi uygula
      kurumIci:
        hasSavedSnapshot && rawDocData.kurumIci !== undefined
          ? Boolean(rawDocData.kurumIci)
          : defaultKurumIci
    }
    const isLockedSnapshot = Boolean(
      ensuredInstanceMeta.isLocked ||
        (rawDocData.snapshot as { locked?: boolean } | undefined)?.locked === true
    )

    if (!isLockedSnapshot && (rawFirma || derivedFirmId !== null)) {
      const matchedFirm = findFirmRecord(lists.firma, derivedFirmId, rawFirma)
      const targetFirmRecord = matchedFirm || rawFirma
      const firmFields = targetFirmRecord ? buildFirmTargetFields(targetFirmRecord) : null
      if (firmFields) {
        if (!hasSavedSnapshot || !dataObj.firmaId) {
          dataObj.firmaId = firmFields.firmaId
        }
        if (!hasSavedSnapshot || !dataObj.selectedFirma) {
          dataObj.selectedFirma = firmFields.selectedFirma
        }
        if (!hasSavedSnapshot || !String(dataObj.firmaUnvani || '').trim()) {
          dataObj.firmaUnvani = firmFields.firmaUnvani
          dataObj.teklifSahibi = firmFields.teklifSahibi
        }
        if (
          !hasSavedSnapshot ||
          !String(dataObj.sayinIlgili || '').trim() ||
          /^say[ıi]n\s+[iİ]lgili[,;.]?$/i.test(String(dataObj.sayinIlgili || '').trim())
        ) {
          dataObj.sayinIlgili = firmFields.sayinIlgili
        }
        if (!hasSavedSnapshot || !String(dataObj.firmaAdresi || '').trim()) {
          dataObj.firmaAdresi = firmFields.firmaAdresi
          dataObj.tebligatAdresi = firmFields.tebligatAdresi
        }
        if (!hasSavedSnapshot || !String(dataObj.firmaSehir || '').trim()) {
          dataObj.firmaSehir = firmFields.firmaSehir
        }
        if (!hasSavedSnapshot || !String(dataObj.vergiNo || dataObj.firmaVergiNo || '').trim()) {
          dataObj.firmaVergiNo = firmFields.firmaVergiNo
          dataObj.vergiNo = firmFields.vergiNo
        }
        if (!hasSavedSnapshot || !String(dataObj.telefonFaks || '').trim()) {
          dataObj.telefonFaks = firmFields.telefonFaks
        }
        if (!hasSavedSnapshot || !String(dataObj.eposta || '').trim()) {
          dataObj.eposta = firmFields.eposta
        }
      }
    }

    if (!isLockedSnapshot) {
      const currentMakam = String(dataObj.sunulacakMakamAdi || dataObj.sunulacakMakam || '').trim()
      const headerMakam = String(docRecord.headerData?.sunulacakMakam || '').trim()
      const kAdi = String(headerObj.kurumAdi || '').trim()
      const sKurum = String(headerObj.sunulacakKurumAdi || '').trim()
      const isBare = !currentMakam ||
        (kAdi && currentMakam.toLowerCase() === kAdi.toLowerCase()) ||
        (sKurum && currentMakam.toLowerCase() === sKurum.toLowerCase()) ||
        !currentMakam.toUpperCase().includes('MAKAM')
      if (headerMakam && isBare) {
        dataObj.sunulacakMakamAdi = headerMakam
        dataObj.sunulacakMakam = headerMakam
      }
    }
    const pick = (a: unknown[] | undefined, b: unknown[]) => (a && a.length > 0 ? a : b)

    // Canlı Komisyon Senkronizasyonu (Tek Merkezî Otorite: resolveDossierCommissionForTemplate)
    // Kilitli (onaylı) snapshot'ta canlı komisyon ve personel unvan zenginleştirmesi uygulanmaz.
    if (!isLockedSnapshot && Array.isArray(lists.komisyon) && lists.komisyon.length > 0) {
      const isMuayene = isMuayeneOrKabulTemplate(templateId)
      const onaylayanAdi = String(
        dataObj.onaylayanPersonelAdi || dataObj.harcamaYetkilisiAdi || ''
      ).trim()

      const liveMaliyet = resolveDossierCommissionForTemplate(lists.komisyon, {
        templateId,
        targetCategory: 'maliyet',
        personelList: lists.personel,
        onaylayanAdi
      })
      const liveMuayene = resolveDossierCommissionForTemplate(lists.komisyon, {
        templateId,
        targetCategory: 'muayene',
        personelList: lists.personel,
        onaylayanAdi
      })

      const targetOfficers = isMuayene ? liveMuayene : liveMaliyet
      ;(dataObj as any)._hasLiveDossierCommission = true
      ;(dataObj as any)._liveFiyatKomisyonu = liveMaliyet
      ;(dataObj as any)._liveMuayeneKomisyonu = liveMuayene
      ;(dataObj as any)._liveCommissionOfficers = targetOfficers

      if (liveMaliyet.length > 0) {
        ;(dataObj as any).fiyatKomisyonu = liveMaliyet
        ;(dataObj as any).fiyatArastirmaGorevlileri = liveMaliyet
      }
      if (liveMuayene.length > 0) {
        ;(dataObj as any).muayeneKomisyonu = liveMuayene
      }
      if (targetOfficers.length > 0) {
        ;(dataObj as any).komisyon = targetOfficers
        ;(dataObj as any).komisyonUyeleri = targetOfficers
        ;(dataObj as any).gorevlendirilenler = targetOfficers
        ;(dataObj as any).gorevliler = targetOfficers
        ;(dataObj as any).dagitimListesi = targetOfficers
      }
    }

    // Yetkili personel unvanlarını TANIM_Personel üzerinden zenginleştir (boş/stajyer/eksik unvan varsa doldur)
    if (!isLockedSnapshot && Array.isArray(lists.personel) && lists.personel.length > 0) {
      const pByName = new Map<string, any>()
      for (const p of lists.personel) {
        const key = normalizePersonelLookupKey(p?.ad_soyad || p?.adSoyad)
        if (key && !pByName.has(key)) pByName.set(key, p)
      }
      const enrichRole = (adiKey: string, unvanKey: string, extraUnvanKey?: string) => {
        const nameVal = String(dataObj[adiKey] || '').trim()
        if (!nameVal) return
        const matched = pByName.get(normalizePersonelLookupKey(nameVal))
        const curUnvan = String(dataObj[unvanKey] || '').trim()
        const resolved = sanitizeCommissionMemberUnvan(curUnvan, matched?.unvan)
        if (resolved && (!curUnvan || (resolved !== curUnvan && curUnvan === 'Harcama Yetkilisi' && matched?.unvan))) {
          dataObj[unvanKey] = resolved
          if (extraUnvanKey) dataObj[extraUnvanKey] = resolved
        }
      }
      enrichRole('onaylayanPersonelAdi', 'onaylayanPersonelUnvan', 'baskanUnvan')
      enrichRole('baskanAdi', 'baskanUnvan')
      enrichRole('harcamaYetkilisiAdi', 'harcamaYetkilisiUnvan')
      enrichRole('hazirlayanPersonelAdi', 'hazirlayanPersonelUnvan')
    }

    return {
      resolvedData: dataObj,
      formData: dataObj,
      persistentDocumentId: ensuredInstanceMeta.documentId ?? null,
      scopeType: ensuredInstanceMeta.scopeType ?? effectiveScopeType,
      scopeId: ensuredInstanceMeta.scopeId ?? effectiveScopeId,
      scopeKey: ensuredInstanceMeta.scopeKey ?? effectiveScopeKey,
      version: ensuredInstanceMeta.version ?? 0,
      isLocked: isLockedSnapshot,
      personelListesi: pick(docRecord.personelListesi, lists.personel),
      birimListesi: pick(docRecord.birimListesi, lists.birim),
      firmaListesi: pick(docRecord.firmaListesi, lists.firma),
      dosyaRecord: docRecord.dosyaRecord,
      activeLogoLeft:
        dataObj.showLogoLeft !== undefined
          ? Boolean(dataObj.showLogoLeft)
          : docRecord.headerData?.solLogo
            ? true
            : false,
      activeLogoRight:
        dataObj.showLogoRight !== undefined
          ? Boolean(dataObj.showLogoRight)
          : docRecord.headerData?.sagLogo
            ? true
            : false,
      activeOrientation:
        dataObj.orientation === 'landscape' ? 'landscape' : 'portrait',
      initialSnapshotJson: JSON.stringify(dataObj)
    }
  }
}

export const ihtiyacRaporuResolver: DocumentResolver = {
  async templates(_source: DocumentSource): Promise<TemplateOptionItem[]> {
    void _source
    return IHTIYAC_RAPORU_TEMPLATES
  },

  async resolve(source: DocumentSource, templateId: string, context?: DocumentResolveContext) {
    if (source.kind !== 'ihtiyacRaporu') {
      throw new Error(
        `ihtiyacRaporuResolver yalnızca "ihtiyacRaporu" kaynaklarını destekler. Alınan: ${source.kind}`
      )
    }

    const [rapor, kalemler, kurumInfo, refLists] = await Promise.all([
      ihtiyacRaporuService.getRaporById(source.raporId),
      ihtiyacRaporuService.getRaporKalemleri(source.raporId),
      kurumService.getKurumInfo(),
      (async () => {
        if (typeof window === 'undefined' || !window.electron?.ipcRenderer) {
          return { personel: [], birim: [] }
        }
        try {
          const res = await getProcurementClient().getPreviewReferenceLists()
          if (res && res.success && res.data) {
            return {
              personel: Array.isArray(res.data.personel) ? res.data.personel : [],
              birim: Array.isArray(res.data.birim) ? res.data.birim : []
            }
          }
          return { personel: [], birim: [] }
        } catch (err) {
          console.warn('[sourceResolvers] referans liste IPC hatası:', err)
          return { personel: [], birim: [] }
        }
      })()
    ])
    const personelRows = refLists.personel
    const birimRows = refLists.birim

    if (!rapor) {
      throw new Error(`İhtiyaç raporu bulunamadı (ID: ${source.raporId})`)
    }

    const baseDocData = mapRaporToLuzumMuzekkeresiData(
      rapor,
      kalemler || [],
      kurumInfo
        ? {
            kurum_anteti: kurumInfo.kurum_anteti,
            makam_adi: kurumInfo.makam_adi
          }
        : undefined
    )

    let savedSnapshotOverlay: Record<string, any> | null = null
    if (!context?.forceDefault) {
      if (rapor.belge_snapshot_json) {
        try {
          const parsed = JSON.parse(rapor.belge_snapshot_json)
          if (parsed && typeof parsed === 'object') {
            savedSnapshotOverlay =
              parsed[templateId] ||
              parsed.luzum_muzekkeresi ||
              parsed.ihtiyac_listesi ||
              null
          }
        } catch {
          savedSnapshotOverlay = null
        }
      }

      if (!savedSnapshotOverlay && rapor.temin_dosya_id && Number(rapor.temin_dosya_id) > 0) {
        try {
          const adapter = DocumentEngine.getStorageAdapter()
          if (adapter) {
            const snap = await adapter.getDocument({
              dosyaId: Number(rapor.temin_dosya_id),
              templateKey: templateId
            })
            if (snap?.record?.data && typeof snap.record.data === 'object') {
              savedSnapshotOverlay = snap.record.data as Record<string, any>
            }
          }
        } catch {
          // ignore adapter error
        }
      }
    }

    const defaultKurumIci = useSettingsStore.getState().defaultKurumIci
    const hasSavedSnapshot = Boolean(savedSnapshotOverlay)
    const docData: Record<string, any> = savedSnapshotOverlay
      ? { ...baseDocData, ...savedSnapshotOverlay }
      : { ...baseDocData }

    docData._hasSavedSnapshot = hasSavedSnapshot
    docData._isBaseDefaultAntet = !hasSavedSnapshot
    docData.kurumIci =
      hasSavedSnapshot && savedSnapshotOverlay?.kurumIci !== undefined
        ? Boolean(savedSnapshotOverlay.kurumIci)
        : defaultKurumIci

    const fallbackPersonel = rapor.talep_eden_personel
      ? [
          {
            id: rapor.talep_eden_personel_id || 1,
            ad_soyad: rapor.talep_eden_personel,
            unvan: rapor.talep_eden_unvan || 'Talep Eden Personel'
          }
        ]
      : []

    const fallbackBirim = rapor.birim_adi
      ? [
          {
            id: rapor.birim_id || 1,
            birim_adi: rapor.birim_adi
          }
        ]
      : []

    const personelListesi = personelRows.length > 0 ? personelRows : fallbackPersonel
    const birimListesi = birimRows.length > 0 ? birimRows : fallbackBirim

    return {
      resolvedData: docData,
      formData: docData,
      personelListesi,
      birimListesi,
      firmaListesi: [],
      raporRecord: rapor,
      activeLogoLeft:
        docData.showLogoLeft !== undefined ? Boolean(docData.showLogoLeft) : true,
      activeLogoRight:
        docData.showLogoRight !== undefined ? Boolean(docData.showLogoRight) : false,
      activeOrientation:
        docData.orientation === 'landscape' ? 'landscape' : 'portrait',
      initialSnapshotJson: JSON.stringify(docData)
    }
  }
}

export const sourceResolvers: Record<DocumentSource['kind'], DocumentResolver> = {
  dosya: dosyaResolver,
  ihtiyacRaporu: ihtiyacRaporuResolver
}

