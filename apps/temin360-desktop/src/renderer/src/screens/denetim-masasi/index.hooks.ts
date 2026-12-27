import { useCallback, useEffect, useState } from 'react'
import { useWorkspaceStore } from '../../store/workspaceStore'
import { useTabStore } from '../../store/tabStore'
import { useDosyaAsamasiSablons } from '../dosya/sub-screens/DosyaAsamalari/useDosyaAsamasiSablons'
import { useGlobalDocumentPreviewStore } from '../../store/globalDocumentPreviewStore'
import {
  type OutputProfileConfigState,
  outputProfileService
} from '../../services/print/OutputProfileService'
import {
  documentPackageService,
  type DocumentPresetV2
} from '../../services/print/DocumentPackageService'
import {
  printerPreferenceService,
  type PrintJobRecord
} from '../../services/print/PrinterPreferenceService'
import {
  type DistributionRecord,
  distributionService
} from '../../services/print/DistributionService'
import { usePrintQueueStore } from '../../store/printQueueStore'
import type { DenetimRaporData } from './components/DenetimRaporOzetSection'
import {
  DenetimTabId,
  EMPTY_DENETIM_AUDIT_REPORT,
  readInitialDenetimTab
} from './index.utils'

export function useDenetimMasasiScreen() {
  const { activeDosyaId, setActiveDosyaId } = useWorkspaceStore()
  const activeTabPath = useTabStore((s) => s.activeTabPath)
  const { sablons, handleOpenPreviewForSablon, quickPrint } = useDosyaAsamasiSablons()
  const openGlobalPreview = useGlobalDocumentPreviewStore((s) => s.openDocument)
  const queueItems = usePrintQueueStore((s) => s.items)

  const [activeTab, setActiveTab] = useState<DenetimTabId>(() =>
    readInitialDenetimTab(activeTabPath)
  )

  useEffect(() => {
    const requested = readInitialDenetimTab(activeTabPath)
    if (requested !== 'genel') {
      setActiveTab(requested)
    }
  }, [activeTabPath])

  const [belgelerView, setBelgelerView] = useState<'tablo' | 'akis'>('tablo')
  const [paketlerView, setPaketlerView] = useState<'duzenle' | 'profiller' | 'taslaklar'>(
    'duzenle'
  )
  const [activeDosya, setActiveDosya] = useState<any | null>(null)
  const [allDossiers, setAllDossiers] = useState<any[]>([])
  const [snapshots, setSnapshots] = useState<any[]>([])
  const [faturalar, setFaturalar] = useState<any[]>([])
  const [attachments, setAttachments] = useState<any[]>([])
  const [invitedFirms, setInvitedFirms] = useState<any[]>([])
  const [auditReport, setAuditReport] = useState<DenetimRaporData>(EMPTY_DENETIM_AUDIT_REPORT)
  const [dossierStats, setDossierStats] = useState({
    activeDossiersCount: 0,
    pendingDossiersCount: 0,
    completedDossiersCount: 0
  })
  const [outputConfig, setOutputConfig] = useState<OutputProfileConfigState>({
    profiles: [],
    templateDefaults: {}
  })
  const [packages, setPackages] = useState<DocumentPresetV2[]>(() =>
    documentPackageService.loadPackages()
  )
  const [distributions, setDistributions] = useState<DistributionRecord[]>(() =>
    distributionService.list(activeDosyaId)
  )
  const [jobHistory, setJobHistory] = useState<PrintJobRecord[]>(() =>
    printerPreferenceService.getJobHistory()
  )

  const loadData = useCallback(async () => {
    const ipc = (window as any).electron?.ipcRenderer
    const loadedOut = await outputProfileService.load()
    setOutputConfig(loadedOut)
    setPackages(documentPackageService.loadPackages())
    setDistributions(distributionService.list(activeDosyaId))
    setJobHistory(printerPreferenceService.getJobHistory())

    if (!ipc) return

    try {
      const [countsRes, allDossiersRes, biddersRes, typeRes, competitionRes] = await Promise.all([
        ipc.invoke(
          'db:query',
          `SELECT
             COUNT(*) as total,
             SUM(CASE WHEN durum_asama_id = 5 OR status = 'tamamlandi' THEN 1 ELSE 0 END) as completed
           FROM DATA_TeminDosyasi WHERE (is_deleted = 0 OR is_deleted IS NULL)`
        ),
        ipc.invoke(
          'db:query',
          `SELECT
             d.id,
             d.temin_no,
             d.konu,
             d.tur,
             d.durum_asama_id,
             d.status,
             d.updated_at,
             COUNT(s.id) AS ready_count
           FROM DATA_TeminDosyasi d
           LEFT JOIN DATA_TeminBelgeSnapshot s
             ON s.dosya_id = d.id AND (s.is_deleted = 0 OR s.is_deleted IS NULL)
           WHERE (d.is_deleted = 0 OR d.is_deleted IS NULL)
           GROUP BY d.id
           ORDER BY d.updated_at DESC, d.id DESC`
        ),
        ipc
          .invoke(
            'db:query',
            `SELECT
               tf.firma_id,
               COALESCE(NULLIF(MAX(f.unvan), ''), NULLIF(MAX(tf.unvan), ''), 'İsimsiz Firma') AS unvan,
               COALESCE(NULLIF(MAX(f.vergi_no), ''), '') AS vergi_no,
               COUNT(DISTINCT tf.temin_dosya_id) AS dosya_sayisi,
               SUM(CASE WHEN tf.teklif_durumu IN ('Teklif Verdi', 'Kazandı', 'Elendi') THEN 1 ELSE 0 END) AS teklif_sayisi,
               SUM(CASE WHEN tf.teklif_durumu = 'Kazandı' THEN 1 ELSE 0 END) AS kazanma_sayisi,
               SUM(CASE WHEN COALESCE(tf.yasaklilik_durumu, 'Sorgulanmadı') = 'Sorgulanmadı' THEN 1 ELSE 0 END) AS yasaklilik_eksik_sayisi,
               ROUND(SUM(CASE WHEN tf.teklif_durumu = 'Kazandı' THEN COALESCE(tf.teklif_toplami_kurus, 0) ELSE 0 END) / 100.0, 2) AS toplam_kazanilan_tutar
             FROM DATA_TeminFirma tf
             INNER JOIN DATA_TeminDosyasi d
               ON d.id = tf.temin_dosya_id AND (d.is_deleted = 0 OR d.is_deleted IS NULL)
             LEFT JOIN TANIM_Firma f ON tf.firma_id = f.id
             WHERE COALESCE(tf.aktif_mi, 1) = 1 AND (tf.is_deleted = 0 OR tf.is_deleted IS NULL)
             GROUP BY COALESCE(tf.firma_id, LOWER(TRIM(tf.unvan)))
             ORDER BY dosya_sayisi DESC, kazanma_sayisi DESC, toplam_kazanilan_tutar DESC`
          )
          .catch(() => ({ success: false, data: [] })),
        ipc
          .invoke(
            'db:query',
            `SELECT
               COALESCE(NULLIF(LOWER(TRIM(d.tur)), ''), 'mal') AS tur,
               COUNT(DISTINCT d.id) AS dosya_sayisi,
               ROUND(SUM(COALESCE(w.kazanan_kurus, 0)) / 100.0, 2) AS toplam_tutar
             FROM DATA_TeminDosyasi d
             LEFT JOIN (
               SELECT temin_dosya_id, SUM(COALESCE(teklif_toplami_kurus, 0)) AS kazanan_kurus
               FROM DATA_TeminFirma
               WHERE teklif_durumu = 'Kazandı' AND COALESCE(aktif_mi, 1) = 1
                 AND (is_deleted = 0 OR is_deleted IS NULL)
               GROUP BY temin_dosya_id
             ) w ON w.temin_dosya_id = d.id
             WHERE (d.is_deleted = 0 OR d.is_deleted IS NULL)
             GROUP BY COALESCE(NULLIF(LOWER(TRIM(d.tur)), ''), 'mal')
             ORDER BY dosya_sayisi DESC`
          )
          .catch(() => ({ success: false, data: [] })),
        ipc
          .invoke(
            'db:query',
            `SELECT
               d.id,
               d.temin_no,
               d.konu,
               d.status,
               d.durum_asama_id,
               COUNT(DISTINCT tf.id) AS istekli_sayisi,
               SUM(CASE WHEN tf.teklif_durumu IN ('Teklif Verdi', 'Kazandı', 'Elendi') THEN 1 ELSE 0 END) AS teklif_veren_sayisi
             FROM DATA_TeminDosyasi d
             LEFT JOIN DATA_TeminFirma tf
               ON tf.temin_dosya_id = d.id
               AND COALESCE(tf.aktif_mi, 1) = 1
               AND (tf.is_deleted = 0 OR tf.is_deleted IS NULL)
             WHERE (d.is_deleted = 0 OR d.is_deleted IS NULL)
             GROUP BY d.id
             HAVING istekli_sayisi < 3
             ORDER BY istekli_sayisi ASC, d.updated_at DESC`
          )
          .catch(() => ({ success: false, data: [] }))
      ])

      const total = Number(countsRes?.data?.[0]?.total || 0)
      const completed = Number(countsRes?.data?.[0]?.completed || 0)
      setDossierStats({
        activeDossiersCount: total,
        pendingDossiersCount: Math.max(0, total - completed),
        completedDossiersCount: completed
      })

      const loadedDossiers =
        allDossiersRes?.success && Array.isArray(allDossiersRes.data) ? allDossiersRes.data : []
      setAllDossiers(loadedDossiers)

      const recurringBidders =
        biddersRes?.success && Array.isArray(biddersRes.data)
          ? biddersRes.data.map((r: any) => ({
              firma_id: r.firma_id ?? null,
              unvan: String(r.unvan || 'İsimsiz Firma'),
              vergi_no: String(r.vergi_no || ''),
              dosya_sayisi: Number(r.dosya_sayisi || 0),
              teklif_sayisi: Number(r.teklif_sayisi || 0),
              kazanma_sayisi: Number(r.kazanma_sayisi || 0),
              yasaklilik_eksik_sayisi: Number(r.yasaklilik_eksik_sayisi || 0),
              toplam_kazanilan_tutar: Number(r.toplam_kazanilan_tutar || 0)
            }))
          : []
      const typeBreakdown =
        typeRes?.success && Array.isArray(typeRes.data)
          ? typeRes.data.map((r: any) => ({
              tur: String(r.tur || 'mal'),
              dosya_sayisi: Number(r.dosya_sayisi || 0),
              toplam_tutar: Number(r.toplam_tutar || 0)
            }))
          : []
      const lowCompetitionDossiers =
        competitionRes?.success && Array.isArray(competitionRes.data)
          ? competitionRes.data.map((r: any) => ({
              id: Number(r.id),
              temin_no: r.temin_no,
              konu: r.konu,
              status: r.status,
              durum_asama_id: r.durum_asama_id,
              istekli_sayisi: Number(r.istekli_sayisi || 0),
              teklif_veren_sayisi: Number(r.teklif_veren_sayisi || 0)
            }))
          : []
      const totalMissingYasaklilikCount = recurringBidders.reduce(
        (sum, b) => sum + b.yasaklilik_eksik_sayisi,
        0
      )
      const totalZeroSnapshotDossiers = loadedDossiers.filter(
        (d: any) => Number(d.ready_count || 0) === 0
      ).length
      setAuditReport({
        recurringBidders,
        typeBreakdown,
        lowCompetitionDossiers,
        totalMissingYasaklilikCount,
        totalZeroSnapshotDossiers
      })

      if (activeDosyaId) {
        const [dRes, snapRes, fatRes, attRes, firmRes] = await Promise.all([
          ipc.invoke('db:query', 'SELECT * FROM DATA_TeminDosyasi WHERE id = ?', [activeDosyaId]),
          ipc.invoke(
            'db:query',
            'SELECT id, sablon_kodu, updated_at FROM DATA_TeminBelgeSnapshot WHERE dosya_id = ? AND (is_deleted = 0 OR is_deleted IS NULL)',
            [activeDosyaId]
          ),
          ipc.invoke('fatura:list', { temin_dosya_id: activeDosyaId }),
          ipc.invoke(
            'db:query',
            'SELECT id, belge_adi AS dosya_adi, dosya_yolu, sablon_id, created_at FROM DATA_TeminBelge WHERE temin_dosya_id = ? ORDER BY id DESC',
            [activeDosyaId]
          ),
          ipc.invoke(
            'db:query',
            `SELECT tf.id, tf.firma_id, tf.unvan, tf.teklif_durumu, tf.teklif_toplami_kurus,
                    COALESCE(NULLIF(tf.ilgili_kisi, ''), NULLIF(f.ilgili_adi, ''), NULLIF(f.imza_yetkilisi, ''), '') AS ilgili_kisi,
                    COALESCE(NULLIF(tf.email, ''), f.email, '') AS email,
                    COALESCE(f.vergi_no, '') AS vergi_no
             FROM DATA_TeminFirma tf
             LEFT JOIN TANIM_Firma f ON tf.firma_id = f.id
             WHERE tf.temin_dosya_id = ?`,
            [activeDosyaId]
          )
        ])
        setActiveDosya(dRes?.data?.[0] || null)
        setSnapshots(snapRes?.success && Array.isArray(snapRes.data) ? snapRes.data : [])
        setFaturalar(fatRes?.success && Array.isArray(fatRes.data) ? fatRes.data : [])
        console.info('[DenetimMasasi] fatura:list yüklendi', {
          activeDosyaId,
          success: fatRes?.success,
          count: Array.isArray(fatRes?.data) ? fatRes.data.length : -1,
          error: fatRes?.error,
          invitedFirmsCount: Array.isArray(firmRes?.data) ? firmRes.data.length : -1
        })
        setAttachments(attRes?.success && Array.isArray(attRes.data) ? attRes.data : [])
        setInvitedFirms(firmRes?.success && Array.isArray(firmRes.data) ? firmRes.data : [])
      } else {
        setActiveDosya(null)
        setSnapshots([])
        const fatRes = await ipc.invoke('fatura:list')
        setFaturalar(fatRes?.success && Array.isArray(fatRes.data) ? fatRes.data : [])
        console.info('[DenetimMasasi] fatura:list (tüm dosyalar) yüklendi', {
          activeDosyaId: null,
          success: fatRes?.success,
          count: Array.isArray(fatRes?.data) ? fatRes.data.length : -1,
          error: fatRes?.error
        })
        setAttachments([])
        setInvitedFirms([])
      }
    } catch (err) {
      console.warn('DenetimMasasi veri yükleme hatası:', err)
    }
  }, [activeDosyaId])

  useEffect(() => {
    void loadData()
  }, [loadData])

  const readyDocsCount = snapshots.length
  const missingDocsCount = Math.max(0, sablons.length - readyDocsCount)
  const activeQueueItems = activeDosyaId
    ? queueItems.filter((q) => q.dosyaId === activeDosyaId)
    : queueItems
  const printedDocsCount = activeQueueItems.filter((q) => q.status === 'printed').length
  const activeJobHistory = activeDosyaId
    ? jobHistory.filter((j) => j.dosyaId === activeDosyaId)
    : jobHistory
  const printQueuePendingCount =
    activeQueueItems.filter((q) => q.status === 'ready_to_print').length +
    activeJobHistory.filter((j) => j.durum === 'pending').length
  const printQueueFailedCount = activeJobHistory.filter((j) => j.durum === 'failed').length

  const handleToggleManualPrinted = useCallback(
    (sablon: any) => {
      if (!activeDosyaId) return
      const code = String(sablon?.dosya_adi || sablon?.kod || '').replace(/\.html$/, '')
      if (!code) return
      const store = usePrintQueueStore.getState()
      const isPrinted = store.getDocumentStatus(activeDosyaId, code) === 'printed'
      if (isPrinted) {
        store.removeFromQueue(activeDosyaId, code)
      } else {
        store.markAsPrinted(activeDosyaId, code)
      }
    },
    [activeDosyaId]
  )

  const handleToggleDossierCompleted = useCallback(
    async (dosya: any) => {
      const ipc = (window as any).electron?.ipcRenderer
      if (!ipc || !dosya?.id) return
      const stage = Number(dosya.durum_asama_id || 1)
      const isDone = stage >= 5 || dosya.status === 'tamamlandi'
      if (isDone) {
        await ipc.invoke(
          'db:run',
          "UPDATE DATA_TeminDosyasi SET durum_asama_id = 4, status = 'devam_ediyor', updated_at = ? WHERE id = ?",
          [new Date().toISOString(), dosya.id]
        )
      } else {
        await ipc.invoke(
          'db:run',
          "UPDATE DATA_TeminDosyasi SET durum_asama_id = 5, status = 'tamamlandi', updated_at = ? WHERE id = ?",
          [new Date().toISOString(), dosya.id]
        )
      }
      await loadData()
    },
    [loadData]
  )

  return {
    activeDosyaId,
    setActiveDosyaId,
    sablons,
    handleOpenPreviewForSablon,
    quickPrint,
    openGlobalPreview,
    queueItems,
    activeTab,
    setActiveTab,
    belgelerView,
    setBelgelerView,
    paketlerView,
    setPaketlerView,
    activeDosya,
    allDossiers,
    snapshots,
    faturalar,
    attachments,
    invitedFirms,
    auditReport,
    dossierStats,
    outputConfig,
    setOutputConfig,
    packages,
    distributions,
    setDistributions,
    jobHistory,
    setJobHistory,
    activeQueueItems,
    activeJobHistory,
    readyDocsCount,
    missingDocsCount,
    printedDocsCount,
    printQueuePendingCount,
    printQueueFailedCount,
    loadData,
    handleToggleManualPrinted,
    handleToggleDossierCompleted
  }
}
