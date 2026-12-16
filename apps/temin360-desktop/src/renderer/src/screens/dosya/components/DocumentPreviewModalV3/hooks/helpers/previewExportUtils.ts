import {
  applyRefreshPolicy,
  getTemplateMapping,
  InstitutionalHeaderProvider,
  TemplateKey,
  resolveTemplateKey,
  toTrDate
} from '@temin360/document-templates'
import React from 'react'
import { renderToString } from 'react-dom/server'
import {
  type DocumentDataLayers,
  DocumentRenderer,
  DocumentEngine,
  buildDocumentHtmlShell,
  projectTemplateData,
  resolveDocument
} from '@worksuite-360/document-engine'
import { useSettingsStore } from '../../../../../../store/settingsStore'
import { documentPreloadService } from '../../../../../../services/documentPreloadService'
import { getProcurementClient } from '../../../../../../services/procurement/procurementClient'
import { emitAppEvent } from '../../../../../../utils/appEvents'
import { buildExportFileName } from '../../../../../../utils/exportFileName'
import { formatDateString } from '../../../../contextBuilder/dateHelpers'
import { Personel } from '../../types'

export interface BuildProjectedDocumentDataParams {
  templateKey: TemplateKey | string
  formData: Record<string, any>
  documentLayers?: DocumentDataLayers | null
  localShowLogoLeft: boolean
  localShowLogoRight: boolean
  logoLeft?: string | null
  logoRight?: string | null
  institutionLogo?: string | null
  orientation: 'portrait' | 'landscape'
  defaultDateFallback?: string
}

/**
 * Preview (DocumentPreviewCanvas) ve Export (PDF / DOCX / Print) yolları için
 * tek ortak veri hazırlama ve şablon projeksiyon fonksiyonu.
 * Tarih biçimlendirme, logo önceliği, kurumIci varsayılanı ve mapping projeksiyonu
 * her iki akışta birebir aynı sonucu üretir.
 */
export function buildProjectedDocumentData({
  templateKey,
  formData,
  documentLayers,
  localShowLogoLeft,
  localShowLogoRight,
  logoLeft = null,
  logoRight = null,
  institutionLogo = null,
  orientation,
  defaultDateFallback = toTrDate(new Date())
}: BuildProjectedDocumentDataParams): Record<string, any> {
  const baseTemplateData: Record<string, any> = documentLayers
    ? {
        ...resolveDocument(documentLayers.record, documentLayers.master),
        ...documentLayers.view
      }
    : { ...formData }

  const storeSettings = useSettingsStore.getState()
  const rawSolLogo =
    documentLayers?.master.kurum?.solLogo ?? baseTemplateData.solLogo ?? formData.solLogo ?? null
  const rawSagLogo =
    documentLayers?.master.kurum?.sagLogo ?? baseTemplateData.sagLogo ?? formData.sagLogo ?? null

  const activeSolLogo =
    (rawSolLogo && String(rawSolLogo).trim() !== '' ? rawSolLogo : null) ||
    logoLeft ||
    institutionLogo ||
    storeSettings.logoLeft ||
    storeSettings.institutionLogo ||
    null
  const activeSagLogo =
    (rawSagLogo && String(rawSagLogo).trim() !== '' ? rawSagLogo : null) ||
    logoRight ||
    storeSettings.logoRight ||
    null

  const rawMergedData = {
    ...baseTemplateData,
    tarih:
      formatDateString(baseTemplateData.tarih) ||
      formatDateString(baseTemplateData.onayaSunulanTarih) ||
      defaultDateFallback,
    onayaSunulanTarih:
      formatDateString(baseTemplateData.onayaSunulanTarih) ||
      formatDateString(baseTemplateData.tarih) ||
      defaultDateFallback,
    onayTarihi:
      formatDateString(baseTemplateData.onayTarihi) ||
      formatDateString(baseTemplateData.olurTarihi) ||
      formatDateString(baseTemplateData.dosyaTarihi) ||
      '',
    dosyaTarihi: formatDateString(baseTemplateData.dosyaTarihi) || '',
    teslimTarihi: formatDateString(baseTemplateData.teslimTarihi) || '',
    solLogo: localShowLogoLeft ? activeSolLogo : null,
    sagLogo: localShowLogoRight ? activeSagLogo : null,
    olurYazisi: baseTemplateData.olurYazisi !== false,
    kurumIci:
      baseTemplateData.kurumIci !== undefined
        ? baseTemplateData.kurumIci !== false
        : storeSettings.defaultKurumIci,
    orientation
  }

  const resolvedKey = resolveTemplateKey(templateKey)
  const tplMapping = resolvedKey ? getTemplateMapping(resolvedKey) : undefined
  return projectTemplateData(rawMergedData, tplMapping)
}

interface CompileHtmlParams {
  ActiveComponent?: any
  activeTemplateConf: any
  formData: Record<string, any>
  documentLayers?: DocumentDataLayers | null
  personelListesi: Personel[]
  firmaListesi: any[]
  localShowLogoLeft: boolean
  localShowLogoRight: boolean
  logoLeft: string | null
  logoRight: string | null
  institutionLogo: string | null
  orientation: 'portrait' | 'landscape'
}

type CompileProjectionParams = Omit<
  CompileHtmlParams,
  'personelListesi' | 'firmaListesi' | 'ActiveComponent'
>

/**
 * Şablon anahtarını ve projekte edilmiş veriyi (preview ile aynı) çözer.
 * Lokal ve kanonik (IPC) derleyiciler bu tek hazırlık adımını paylaşır.
 */
function buildCompileInput(params: CompileProjectionParams): {
  templateKey: TemplateKey
  mergedData: Record<string, any>
} {
  const { activeTemplateConf, formData, documentLayers, localShowLogoLeft, localShowLogoRight, logoLeft, logoRight, institutionLogo, orientation } = params
  const rawId = activeTemplateConf?.id
  if (!rawId) {
    throw new Error('Dışa aktarılacak aktif şablon yapılandırması bulunamadı.')
  }

  const resolved = resolveTemplateKey(rawId)
  if (!resolved) {
    throw new Error(
      `Geçersiz şablon kimliği: "${rawId}". Şablon çözümlenemediği için yanlış belge dışa aktarımı engellendi.`
    )
  }

  const templateKey: TemplateKey = resolved
  const mergedData = buildProjectedDocumentData({
    templateKey,
    formData,
    documentLayers,
    localShowLogoLeft,
    localShowLogoRight,
    logoLeft,
    logoRight,
    institutionLogo,
    orientation
  })
  return { templateKey, mergedData }
}

/**
 * KANONİK derleme: projekte edilmiş veri Main süreçte `DocumentEngine.compileHtml`
 * ile derlenir → Preview (ekran) ile PDF/Yazdır aynı motoru ve aynı veriyi kullanır.
 * Renderer'da HTML üretimi/SQL yoktur.
 */
export async function compileDocumentHtmlViaEngine(
  params: CompileHtmlParams
): Promise<{ html: string; templateKey: TemplateKey }> {
  const { templateKey, mergedData } = buildCompileInput(params)

  const res = await getProcurementClient().compileDocumentHtml({
    templateId: templateKey,
    data: mergedData,
    orientation: params.orientation,
    personelListesi: params.personelListesi,
    firmaListesi: params.firmaListesi,
    // Veri yukarıda zaten projekte edildi (çift projeksiyon olmamalı)
    skipProjection: true
  })

  if (!res || !res.success) {
    const message =
      res && 'error' in res && res.error?.message
        ? res.error.message
        : 'Belge HTML çıktısı üretilemedi.'
    throw new Error(message)
  }

  return { html: String(res.data?.html || ''), templateKey }
}

/**
 * Lokal (fallback) derleme: IPC/Main erişilemeyen durumlar ve testler için.
 * Uygulama akışı öncelikle `compileDocumentHtmlViaEngine` kullanır.
 */
export function compileDocumentHtml({
  activeTemplateConf,
  formData,
  documentLayers,
  localShowLogoLeft,
  localShowLogoRight,
  logoLeft,
  logoRight,
  institutionLogo,
  orientation
}: CompileHtmlParams): string {
  const { templateKey, mergedData } = buildCompileInput({
    activeTemplateConf,
    formData,
    documentLayers,
    localShowLogoLeft,
    localShowLogoRight,
    logoLeft,
    logoRight,
    institutionLogo,
    orientation
  })

  const bodyHtml = renderToString(
    React.createElement(DocumentRenderer, {
      templateKey,
      data: mergedData,
      orientation,
      chrome: 'bare',
      isEditing: false,
      personelListesi: [],
      firmaListesi: [],
      birimListesi: [],
      firstPageLimit: formData.firstPageLimit
    })
  )

  // Preview (React DocumentRenderer) ve PDF/Print aynı ortak HTML kabuğunu kullanır:
  // A4 ölçüsü, yönlendirme ve marj tek kaynaktan (pageFormat) gelir. Harici CDN yoktur.
  return buildDocumentHtmlShell({
    title: activeTemplateConf?.name || 'Belge Önizleme',
    orientation,
    bodyHtml,
    rootClassName: `a4-document-root ${orientation}`
  })
}

interface SaveToDbParams {
  activeDosyaId: number
  resolvedId: string
  selectedDocId: string
  activeTemplateConf: any
  formData: Record<string, any>
  localShowLogoLeft: boolean
  localShowLogoRight: boolean
  logoLeft: string | null
  logoRight: string | null
  institutionLogo: string | null
  orientation: 'portrait' | 'landscape'
}

export async function saveDocumentToDb({
  activeDosyaId,
  resolvedId,
  selectedDocId,
  activeTemplateConf,
  formData,
  localShowLogoLeft,
  localShowLogoRight,
  logoLeft,
  logoRight,
  institutionLogo,
  orientation
}: SaveToDbParams): Promise<string | null> {
  if (!activeDosyaId || !resolvedId) return null
  const storeSettings = useSettingsStore.getState()
  const activeSolLogo =
    formData.solLogo ||
    logoLeft ||
    institutionLogo ||
    storeSettings.logoLeft ||
    storeSettings.institutionLogo ||
    null
  const activeSagLogo = formData.sagLogo || logoRight || storeSettings.logoRight || null

  const explicitMakam = formData.sunulacakMakamAdi || formData.sunulacakMakam || null

  const rawDataToSave = {
    ...formData,
    ...(explicitMakam ? { sunulacakMakamAdi: explicitMakam, sunulacakMakam: explicitMakam } : {}),
    solLogo: localShowLogoLeft ? activeSolLogo : null,
    sagLogo: localShowLogoRight ? activeSagLogo : null,
    showLogoLeft: localShowLogoLeft,
    showLogoRight: localShowLogoRight,
    olurYazisi: formData.olurYazisi !== false,
    kurumIci:
      formData.kurumIci !== undefined
        ? formData.kurumIci !== false
        : storeSettings.defaultKurumIci,
    orientation
  }

  // DB'ye yalnızca bu şablonun kendi mapping kontratında (+ altEslestirme) tanımlı yalın JSON alanlarını sakla
  const tplKey = resolveTemplateKey(resolvedId)
  const tplMapping = tplKey ? getTemplateMapping(tplKey) : undefined
  const projectedToSave = projectTemplateData(rawDataToSave, tplMapping)
  const dataToSave = {
    ...projectedToSave,
    ...(formData.snapshot ? { snapshot: formData.snapshot } : {}),
    ...(formData.schemaVersion !== undefined ? { schemaVersion: formData.schemaVersion } : {})
  }
  const jsonStr = JSON.stringify(dataToSave)

  // Merkezi DocumentEngine üzerinden transactional ve UNIQUE kısıtına uygun kaydet
  await DocumentEngine.saveDocument({
    dosyaId: activeDosyaId,
    templateKey: resolvedId,
    data: dataToSave,
    validateBeforeSave: true
  })
  emitAppEvent('documents:changed', { dosyaId: activeDosyaId, documentId: resolvedId })

  // Önbelleği güncel kaydetme verisiyle senkronize et ve eski önbelleğin yeni veriyi ezmesini önle
  documentPreloadService.updateCachedResolvedData(resolvedId, activeDosyaId, dataToSave)
  if (selectedDocId && selectedDocId !== resolvedId) {
    documentPreloadService.updateCachedResolvedData(selectedDocId, activeDosyaId, dataToSave)
  }

  // Dosya genelinde de sunulacak makamı ve evrak sayısını atomik yazma kanalıyla (db:transaction) senkronize et.
  // Not: Read-only `db:query` kanalı sqlGuard tarafından reddedildiği için asla UPDATE için kullanılmaz.
  const isSnapshotLocked = formData.snapshot?.locked === true
  if (activeDosyaId && !isSnapshotLocked && window.electron?.ipcRenderer) {
    const dossierSets: string[] = []
    const dossierParams: unknown[] = []

    if (explicitMakam && String(explicitMakam).trim().length > 0) {
      dossierSets.push('sunulacak_makam = ?')
      dossierParams.push(String(explicitMakam).trim())
    }

    const explicitEvrakSayisi = formData.evrakSayisi
      ? String(formData.evrakSayisi).replace(/^E-/i, '').trim()
      : null
    if (
      explicitEvrakSayisi &&
      !explicitEvrakSayisi.includes('/') &&
      /^\d+-\d+\.\d+-\d+$/.test(explicitEvrakSayisi)
    ) {
      dossierSets.push('evrak_sayisi = ?')
      dossierParams.push(explicitEvrakSayisi)

      const match = explicitEvrakSayisi.match(/-(\d+)$/)
      if (match) {
        const evrakSeq = parseInt(match[1], 10)
        if (!isNaN(evrakSeq) && evrakSeq > 0 && evrakSeq < 100000) {
          const parsedYear = Number(formData.butceYili || formData.butce_yili)
          const fileYear =
            Number.isFinite(parsedYear) && parsedYear >= 2000 && parsedYear <= 2100
              ? parsedYear
              : new Date().getFullYear()
          dossierSets.push('temin_no = ?')
          dossierParams.push(`${fileYear}/${evrakSeq}`)
        }
      }
    }

    if (dossierSets.length > 0) {
      dossierSets.push('updated_at = CURRENT_TIMESTAMP')
      dossierParams.push(activeDosyaId)
      try {
        const txRes = await window.electron.ipcRenderer.invoke('db:transaction', [
          {
            sql: `UPDATE DATA_TeminDosyasi SET ${dossierSets.join(', ')} WHERE id = ?`,
            params: dossierParams
          }
        ])
        if (txRes && txRes.success === false) {
          console.warn(
            '[saveDocumentToDb] Dosya üst verisi (sunulacak_makam/evrak_sayisi) güncellenemedi:',
            txRes.error || 'Bilinmeyen yazma hatası'
          )
        } else {
          InstitutionalHeaderProvider.clearCache(activeDosyaId)
          emitAppEvent('dossier:updated', { dosyaId: activeDosyaId })
        }
      } catch (e) {
        console.warn('[saveDocumentToDb] Dosya üst verisi güncelleme hatası:', e)
      }
    }
  }

  return jsonStr
}

interface ExportPdfParams {
  htmlContent: string
  orientation: 'portrait' | 'landscape'
  dosyaRecord: any
  formData: Record<string, any>
  activeTemplateConf: any
}

export async function exportDocumentPdf({
  htmlContent,
  orientation,
  dosyaRecord,
  formData,
  activeTemplateConf
}: ExportPdfParams): Promise<void> {
  const defaultFilename = buildExportFileName({
    dosya: dosyaRecord,
    butceYili:
      (formData as any)?.butceYili || (formData as any)?.butce_yili || dosyaRecord?.butce_yili,
    teminNo: (formData as any)?.teminNo || (formData as any)?.temin_no || dosyaRecord?.temin_no,
    belgeAdi: activeTemplateConf?.name || 'Belge',
    extension: 'pdf'
  })

  try {
    const res = await window.electron.ipcRenderer.invoke('app:save-pdf-as', {
      html: htmlContent,
      orientation,
      defaultFilename
    })
    if (res && res.success) {
      alert('PDF başarıyla kaydedildi.')
      return
    }
  } catch {
    await window.electron.ipcRenderer.invoke('belge:open-pdf-external', {
      html: htmlContent,
      orientation
    })
  }
}

interface ExportDocxParams {
  htmlContent: string
  dosyaRecord: any
  formData: Record<string, any>
  activeTemplateConf: any
}

export async function exportDocumentDocx({
  htmlContent,
  dosyaRecord,
  formData,
  activeTemplateConf
}: ExportDocxParams): Promise<void> {
  const defaultFilename = buildExportFileName({
    dosya: dosyaRecord,
    butceYili:
      (formData as any)?.butceYili || (formData as any)?.butce_yili || dosyaRecord?.butce_yili,
    teminNo: (formData as any)?.teminNo || (formData as any)?.temin_no || dosyaRecord?.temin_no,
    belgeAdi: activeTemplateConf?.name || 'Belge',
    extension: 'docx'
  })

  const res = await window.electron.ipcRenderer.invoke('belge:export-docx', {
    html: htmlContent,
    defaultFilename
  })
  if (res && res.success) {
    alert('Word (DOCX) belgesi başarıyla kaydedildi.')
  }
}

interface OpenPdfPreviewParams {
  htmlContent: string
  orientation: 'portrait' | 'landscape'
}

export async function openPdfPreview({
  htmlContent,
  orientation
}: OpenPdfPreviewParams): Promise<void> {
  try {
    await window.electron.ipcRenderer.invoke('app:open-pdf-preview', {
      html: htmlContent,
      orientation
    })
  } catch {
    await window.electron.ipcRenderer.invoke('belge:open-pdf-external', {
      html: htmlContent,
      orientation
    })
  }
}

interface RefreshFromDbParams {
  activeDosyaId: number
  resolvedId: string
  selectedDocId?: string
}

export async function refreshDocumentFromDb({
  activeDosyaId,
  resolvedId,
  currentFormData,
  overwritePersonnel = true
}: RefreshFromDbParams & {
  currentFormData?: Record<string, any>
  overwritePersonnel?: boolean
}): Promise<Record<string, any> | null> {
  if (!activeDosyaId || !resolvedId) return null

  // Kilitli (onaylı) snapshot kesinlikle taze veri ile ezilemez
  if ((currentFormData?.snapshot as { locked?: boolean } | undefined)?.locked === true) {
    return currentFormData ?? null
  }

  let freshData: Record<string, any> | null = null
  try {
    const doc = await DocumentEngine.resolveDocumentData({
      dosyaId: activeDosyaId,
      templateKey: resolvedId
    })
    freshData = (doc?.data as Record<string, any>) || null
  } catch (err) {
    console.warn('[refreshDocumentFromDb] DocumentEngine.resolveDocumentData error:', err)
  }

  if (!freshData) {
    const docRecord = await DocumentEngine.resetToDefault({
      dosyaId: activeDosyaId,
      templateKey: resolvedId
    })
    freshData = (docRecord?.data as Record<string, any>) || null
  }

  if (!freshData) return null

  // Smart Refresh Policy: Retain manual user edits while updating dynamic source/preserve fields
  // Kullanıcı "Yenile" dediğinde dosyada güncellenen komisyon kadrosu ve personeller ezilerek taze çekilir!
  const mergedData =
    currentFormData && typeof currentFormData === 'object'
      ? applyRefreshPolicy(freshData, currentFormData, { overwritePersonnel })
      : freshData

  // Eski otomatik evrak sayısı formatı (örn: 56383307-934.01-0001 veya 2025/1) varsa
  // yenileme sırasında yeni standart formata (Z-56383307-934.01-2026/1) yükselt
  const currentEvrak = String(mergedData?.evrakSayisi || '').trim()
  const freshEvrak = String(freshData?.evrakSayisi || '').trim()
  const isLegacyAutoFormat =
    !currentEvrak ||
    /^(?:[EZ]-)?\d+-\d+\.\d+-\d+$/i.test(currentEvrak) ||
    /^\d{4}\/\d+$/.test(currentEvrak)
  if (isLegacyAutoFormat && /^[EZ]-\d+-\d+\.\d+-\d{4}\/\d+$/i.test(freshEvrak)) {
    mergedData.evrakSayisi = freshEvrak
    mergedData.evrakNo = freshEvrak
  }

  documentPreloadService.updateCachedResolvedData(resolvedId, activeDosyaId, mergedData)
  return mergedData
}

/**
 * P2.2-C Kanonik Belge Bağlamı: Main DI + DocumentContextService üzerinden tek dosya bağlamını çeker.
 */
export async function getCanonicalDocumentContext(
  dossierId: number,
  forceRefresh = false
): Promise<any> {
  const res = await getProcurementClient().getDocumentContext({ dossierId, forceRefresh })
  if (!res || !res.success) {
    throw new Error(
      res && 'error' in res && res.error?.message
        ? res.error.message
        : 'Dosya belge bağlamı yüklenemedi.'
    )
  }
  return res.data
}

/**
 * P2.2-C Kanonik Belge Önizleme: `dossierId + templateId` üzerinden Main DocumentEngine çıktısını üretir.
 */
export async function loadCanonicalDocumentPreview(params: {
  dossierId: number
  templateId: string
  orientation?: 'portrait' | 'landscape'
}): Promise<{
  dossierId: number
  templateId: string
  title: string
  orientation: 'portrait' | 'landscape'
  isLocked: boolean
  viewModel: Record<string, any>
  html: string
}> {
  const res = await getProcurementClient().previewDocument(params)
  if (!res || !res.success) {
    throw new Error(
      res && 'error' in res && res.error?.message
        ? res.error.message
        : 'Belge önizlemesi üretilemedi.'
    )
  }
  return res.data
}

/**
 * P2.2-C Kanonik PDF Üretimi: Önizleme ile birebir aynı DocumentContext ve ViewModel üzerinden PDF üretir.
 */
export async function exportCanonicalDocumentPdf(params: {
  dossierId: number
  templateId: string
  orientation?: 'portrait' | 'landscape'
}): Promise<{
  dossierId: number
  templateId: string
  title: string
  orientation: 'portrait' | 'landscape'
  html: string
  pdfBase64: string
  byteLength: number
}> {
  const res = await getProcurementClient().exportDocumentPdf(params)
  if (!res || !res.success) {
    throw new Error(
      res && 'error' in res && res.error?.message
        ? res.error.message
        : 'PDF çıktısı üretilemedi.'
    )
  }
  return res.data
}
