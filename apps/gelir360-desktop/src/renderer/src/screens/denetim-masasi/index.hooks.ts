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
import { getProcurementClient } from '../../services/procurement/procurementClient'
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
      const client = getProcurementClient()
      const overviewRes = await client.loadDenetimMasasiOverview()

      if (overviewRes?.success && overviewRes.data) {
        const {
          dossierStats: rawStats,
          allDossiers: loadedDossiers,
          recurringBidders,
          typeBreakdown,
          lowCompetitionDossiers
        } = overviewRes.data

        const total = Number(rawStats?.total || 0)
        const completed = Number(rawStats?.completed || 0)
        setDossierStats({
          activeDossiersCount: total,
          pendingDossiersCount: Math.max(0, total - completed),
          completedDossiersCount: completed
        })

        const safeDossiers = Array.isArray(loadedDossiers) ? loadedDossiers : []
        const safeBidders = Array.isArray(recurringBidders) ? recurringBidders : []
        const safeTypes = Array.isArray(typeBreakdown) ? typeBreakdown : []
        const safeCompetition = Array.isArray(lowCompetitionDossiers)
          ? lowCompetitionDossiers
          : []

        setAllDossiers(safeDossiers)

        const totalMissingYasaklilikCount = safeBidders.reduce(
          (sum, b) => sum + Number(b.yasaklilik_eksik_sayisi || 0),
          0
        )
        const totalZeroSnapshotDossiers = safeDossiers.filter(
          (d) => Number(d.ready_count || 0) === 0
        ).length
        setAuditReport({
          recurringBidders: safeBidders,
          typeBreakdown: safeTypes,
          lowCompetitionDossiers: safeCompetition,
          totalMissingYasaklilikCount,
          totalZeroSnapshotDossiers
        })
      }

      if (activeDosyaId) {
        const [detailRes, fatRes] = await Promise.all([
          client.loadDenetimMasasiDosyaDetail(activeDosyaId),
          ipc.invoke('fatura:list', { temin_dosya_id: activeDosyaId })
        ])
        const detail = detailRes?.success ? detailRes.data : null
        const invited = Array.isArray(detail?.invitedFirms) ? detail.invitedFirms : []
        setActiveDosya(detail?.activeDosya ?? null)
        setSnapshots(Array.isArray(detail?.snapshots) ? detail.snapshots : [])
        setFaturalar(fatRes?.success && Array.isArray(fatRes.data) ? fatRes.data : [])
        console.info('[DenetimMasasi] fatura:list yüklendi', {
          activeDosyaId,
          success: fatRes?.success,
          count: Array.isArray(fatRes?.data) ? fatRes.data.length : -1,
          error: fatRes?.error,
          invitedFirmsCount: invited.length
        })
        setAttachments(Array.isArray(detail?.attachments) ? detail.attachments : [])
        setInvitedFirms(invited)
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
      await getProcurementClient().toggleDenetimMasasiDosyaCompleted({
        dosyaId: Number(dosya.id),
        isDone
      })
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
