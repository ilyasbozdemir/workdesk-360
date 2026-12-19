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


async function queryRows(sql: string, params: unknown[] = []): Promise<any[]> {
  try {
    if (!window.electron?.ipcRenderer) return []
    const res = await window.electron.ipcRenderer.invoke('db:query', sql, params)
    return res && res.success && Array.isArray(res.data) ? res.data : []
  } catch (err) {
    console.warn('[sourceResolvers] liste sorgusu hatası:', err)
    return []
  }
}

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
  const [personel, birim, firma, komisyonRows] = await Promise.all([
    queryRows(
      "SELECT id, ad_soyad, COALESCE(NULLIF(unvan, ''), NULLIF(gorev, ''), '') AS unvan, gorev, telefon, eposta, birim, birim_id, sicil_no FROM TANIM_Personel WHERE COALESCE(aktif_mi, 1) = 1 OR aktif_mi = '1' OR aktif_mi = 'true' ORDER BY ad_soyad ASC"
    ),
    queryRows(
      'SELECT id, ad, birim_adi, kisa_ad, sunum_makami, antet_ek_satir, harcama_yetkilisi_id, harcama_yetkilisi_unvan FROM TANIM_Birim WHERE COALESCE(aktif_mi, 1) = 1 ORDER BY birim_adi ASC'
    ),
    queryRows(
      'SELECT f.id, f.unvan, f.vergi_no, f.adres, f.telefon, f.email FROM DATA_TeminFirma tf JOIN TANIM_Firma f ON tf.firma_id = f.id WHERE tf.temin_dosya_id = ? ORDER BY tf.id ASC',
      [dosyaId]
    ),
    queryRows(
      `SELECT tk.*, 
              COALESCE(NULLIF(tk.ad_soyad, ''), NULLIF(p.ad_soyad, ''), '') as resolved_ad_soyad,
              CASE 
                WHEN tk.unvan IS NOT NULL 
                 AND LOWER(TRIM(tk.unvan)) NOT IN (
                   'komisyon başkanı', 'komisyon baskani', 'başkan', 'baskan', 
                   'üye', 'uye', 'yedek üye', 'yedek uye', 'komisyon üyesi', 'komisyon uyesi',
                   'fiyat araştırma görevlisi', 'fiyat arastirma gorevlisi',
                   'muayene kabul başkanı', 'muayene kabul baskani',
                   'muayene ve kabul komisyon başkanı', 'muayene ve kabul komisyon baskani',
                   'muayene komisyon başkanı', 'muayene komisyon baskani',
                   'asil üye', 'asil uye',
                   'Üye', 'Uye', 'ÜYE', 'Başkan', 'Baskan', 'BAŞKAN',
                   'Komisyon Başkanı', 'Komisyon Baskani', 'KOMİSYON BAŞKANI',
                   'Yedek Üye', 'Yedek Uye', 'Komisyon Üyesi', 'Komisyon Uyesi',
                   'Asil Üye', 'Asil Uye', 'Fiyat Araştırma Görevlisi', 'Muayene Kabul Başkanı'
                 )
                THEN tk.unvan
                ELSE COALESCE(NULLIF(p.unvan, ''), NULLIF(tk.unvan, ''), '')
              END as resolved_unvan,
              COALESCE(NULLIF(tk.birim, ''), NULLIF(p.birim, ''), '') as resolved_birim
       FROM DATA_TeminKomisyon tk
       LEFT JOIN TANIM_Personel p ON (
         (tk.personel_id IS NOT NULL AND tk.personel_id > 0 AND tk.personel_id = p.id)
         OR
         ((tk.personel_id IS NULL OR tk.personel_id = 0) AND LOWER(TRIM(tk.ad_soyad)) = LOWER(TRIM(p.ad_soyad)))
       )
       WHERE tk.temin_dosya_id = ? AND (tk.belgede_goster = 1 OR tk.belgede_goster IS NULL)
       ORDER BY tk.id ASC`,
      [dosyaId]
    )
  ])
  const firmaFinal = firma.length
    ? firma
    : await queryRows(
        'SELECT id, unvan, vergi_no, adres, telefon, email FROM TANIM_Firma ORDER BY unvan ASC LIMIT 200'
      )
  return { personel, birim, firma: firmaFinal, komisyon: komisyonRows }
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

    const [rapor, kalemler, kurumInfo, personelRows, birimRows] = await Promise.all([
      ihtiyacRaporuService.getRaporById(source.raporId),
      ihtiyacRaporuService.getRaporKalemleri(source.raporId),
      kurumService.getKurumInfo(),
      queryRows(
        "SELECT id, ad_soyad, COALESCE(NULLIF(unvan, ''), NULLIF(gorev, ''), '') AS unvan, gorev, telefon, eposta, birim, birim_id, sicil_no FROM TANIM_Personel WHERE COALESCE(aktif_mi, 1) = 1 OR aktif_mi = '1' OR aktif_mi = 'true' ORDER BY ad_soyad ASC"
      ),
      queryRows(
        'SELECT id, ad, birim_adi, kisa_ad, sunum_makami, antet_ek_satir, harcama_yetkilisi_id, harcama_yetkilisi_unvan FROM TANIM_Birim WHERE COALESCE(aktif_mi, 1) = 1 ORDER BY birim_adi ASC'
      )
    ])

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

