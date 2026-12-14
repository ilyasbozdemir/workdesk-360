import { applyRefreshPolicy, InstitutionalHeaderProvider } from '@temin360/document-templates'
import React from 'react'
import { renderToString } from 'react-dom/server'
import {
  getTemplateMapping,
  TemplateKey,
  resolveTemplateKey
} from '@temin360/document-templates'
import {
  DocumentRenderer,
  DocumentEngine,
  projectTemplateData
} from '@worksuite-360/document-engine'
import { useSettingsStore } from '../../../../../../store/settingsStore'
import { documentPreloadService } from '../../../../../../services/documentPreloadService'
import { emitAppEvent } from '../../../../../../utils/appEvents'
import { buildExportFileName } from '../../../../../../utils/exportFileName'
import { formatDateString } from '../../../../contextBuilder/dateHelpers'
import { Personel } from '../../types'

interface CompileHtmlParams {
  ActiveComponent?: any
  activeTemplateConf: any
  formData: Record<string, any>
  personelListesi: Personel[]
  firmaListesi: any[]
  localShowLogoLeft: boolean
  localShowLogoRight: boolean
  logoLeft: string | null
  logoRight: string | null
  institutionLogo: string | null
  orientation: 'portrait' | 'landscape'
}

export function compileDocumentHtml({
  activeTemplateConf,
  formData,
  personelListesi,
  firmaListesi,
  localShowLogoLeft,
  localShowLogoRight,
  logoLeft,
  logoRight,
  institutionLogo,
  orientation
}: CompileHtmlParams): string {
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
  const storeSettings = useSettingsStore.getState()
  const activeSolLogo =
    formData.solLogo ||
    logoLeft ||
    institutionLogo ||
    storeSettings.logoLeft ||
    storeSettings.institutionLogo ||
    null
  const activeSagLogo = formData.sagLogo || logoRight || storeSettings.logoRight || null

  const rawMergedData = {
    ...formData,
    tarih: formatDateString(formData.tarih) || formatDateString(formData.onayaSunulanTarih) || '',
    onayaSunulanTarih: formatDateString(formData.onayaSunulanTarih) || formatDateString(formData.tarih) || '',
    onayTarihi: formatDateString(formData.onayTarihi) || formatDateString(formData.olurTarihi) || formatDateString(formData.dosyaTarihi) || '',
    dosyaTarihi: formatDateString((formData as any).dosyaTarihi) || '',
    solLogo: localShowLogoLeft ? activeSolLogo : null,
    sagLogo: localShowLogoRight ? activeSagLogo : null,
    olurYazisi: formData.olurYazisi !== false,
    kurumIci:
      formData.kurumIci !== undefined
        ? formData.kurumIci !== false
        : storeSettings.defaultKurumIci,
    orientation
  }

  const tplMapping = getTemplateMapping(templateKey)
  const mergedData = projectTemplateData(rawMergedData, tplMapping)

  const bodyHtml = renderToString(
    React.createElement(DocumentRenderer, {
      templateKey,
      data: mergedData,
      orientation,
      chrome: 'bare',
      isEditing: false,
      personelListesi,
      firmaListesi,
      birimListesi: [],
      firstPageLimit: formData.firstPageLimit
    })
  )

  return `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <title>${activeTemplateConf?.name || 'Belge Önizleme'}</title>
        <script src="https://cdn.tailwindcss.com"></script>
        <style>
          @page {
            size: A4 ${orientation};
            margin: 10mm;
          }
          body {
            font-family: Arial, Helvetica, sans-serif;
            color: #000;
            margin: 0;
            padding: 0;
            background-color: #fff;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          @media print {
            body {
              background: white !important;
              padding: 0 !important;
            }
            [data-document-page] {
              box-shadow: none !important;
              margin: 0 !important;
              width: 100% !important;
            }
            .page-break {
              page-break-before: always;
            }
          }
        </style>
      </head>
      <body>
        <div class="a4-document-root ${orientation}" data-document-root="true">
          ${bodyHtml}
        </div>
      </body>
    </html>
  `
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
    kurumIci: formData.kurumIci !== false,
    orientation
  }

  // DB'ye yalnızca bu şablonun kendi mapping kontratında (+ altEslestirme) tanımlı yalın JSON alanlarını sakla
  const tplKey = resolveTemplateKey(resolvedId)
  const tplMapping = tplKey ? getTemplateMapping(tplKey) : undefined
  const dataToSave = projectTemplateData(rawDataToSave, tplMapping)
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

  // Dosya genelinde de sunulacak makamı ve evrak sayısını senkronize et
  if (activeDosyaId && window.electron?.ipcRenderer) {
    if (explicitMakam) {
      try {
        await window.electron.ipcRenderer.invoke(
          'db:query',
          'UPDATE DATA_TeminDosyasi SET sunulacak_makam = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
          [explicitMakam, activeDosyaId]
        )
      } catch (e) {
        console.warn('[saveDocumentToDb] Dosya sunulacak_makam güncelleme hatası:', e)
      }
    }

    const explicitEvrakSayisi = formData.evrakSayisi ? String(formData.evrakSayisi).replace(/^E-/i, '').trim() : null
    if (explicitEvrakSayisi && !explicitEvrakSayisi.includes('/') && /^\d+-\d+\.\d+-\d+$/.test(explicitEvrakSayisi)) {
      try {
        let updateSql = 'UPDATE DATA_TeminDosyasi SET evrak_sayisi = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?'
        const params: any[] = [explicitEvrakSayisi, activeDosyaId]

        const match = explicitEvrakSayisi.match(/-(\d+)$/)
        if (match) {
          const evrakSeq = parseInt(match[1], 10)
          if (!isNaN(evrakSeq) && evrakSeq > 0 && evrakSeq < 100000) {
            const fileYear = new Date().getFullYear()
            const newTeminNo = `${fileYear}/${evrakSeq}`
            updateSql = 'UPDATE DATA_TeminDosyasi SET evrak_sayisi = ?, temin_no = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?'
            params.splice(1, 0, newTeminNo)
          }
        }

        await window.electron.ipcRenderer.invoke('db:query', updateSql, params)
        InstitutionalHeaderProvider.clearCache(activeDosyaId)
      } catch (e) {
        console.warn('[saveDocumentToDb] Dosya evrak_sayisi güncelleme hatası:', e)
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
    await window.electron.ipcRenderer.invoke('belge:open-pdf-external', htmlContent)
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
    await window.electron.ipcRenderer.invoke('belge:open-pdf-external', htmlContent)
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
