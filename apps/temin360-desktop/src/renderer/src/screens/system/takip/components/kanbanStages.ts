import { emitAppEvent } from '../../../../utils/appEvents'
import { logActivity } from '../../../../utils/logger'
import type { QueryClient } from '@tanstack/react-query'
import { getProcurementClient } from '../../../../services/procurement/procurementClient'

export interface KanbanStageDef {
  stageId: number
  title: string
  subtitle: string
  badgeColor: string
  borderColor: string
  headerBg: string
  accentColor: string
  pillColor: string
  dotColor: string
}

export const KANBAN_STAGES: KanbanStageDef[] = [
  {
    stageId: 1,
    title: 'Hazırlıkta',
    subtitle: 'İhtiyaç Tespiti & Başlangıç',
    badgeColor: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
    borderColor: 'border-amber-200 dark:border-amber-900/40',
    headerBg: 'bg-amber-50/50 dark:bg-amber-950/20',
    accentColor: 'text-amber-600 dark:text-amber-400',
    pillColor:
      'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100/80 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/60 dark:hover:bg-amber-900/50',
    dotColor: 'bg-amber-500'
  },
  {
    stageId: 2,
    title: 'Teklif Toplanıyor',
    subtitle: 'Piyasa Fiyat Araştırması',
    badgeColor: 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300',
    borderColor: 'border-blue-200 dark:border-blue-900/40',
    headerBg: 'bg-blue-50/50 dark:bg-blue-950/20',
    accentColor: 'text-blue-600 dark:text-blue-400',
    pillColor:
      'bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100/80 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800/60 dark:hover:bg-blue-900/50',
    dotColor: 'bg-blue-500'
  },
  {
    stageId: 3,
    title: 'Onayda',
    subtitle: 'Sipariş & Sözleşme',
    badgeColor: 'bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-300',
    borderColor: 'border-purple-200 dark:border-purple-900/40',
    headerBg: 'bg-purple-50/50 dark:bg-purple-950/20',
    accentColor: 'text-purple-600 dark:text-purple-400',
    pillColor:
      'bg-purple-50 text-purple-700 border-purple-200 hover:bg-purple-100/80 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-800/60 dark:hover:bg-purple-900/50',
    dotColor: 'bg-purple-500'
  },
  {
    stageId: 4,
    title: 'Tamamlandı',
    subtitle: 'Kabul & Ödeme İşlemleri',
    badgeColor: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
    borderColor: 'border-emerald-200 dark:border-emerald-900/40',
    headerBg: 'bg-emerald-50/50 dark:bg-emerald-950/20',
    accentColor: 'text-emerald-600 dark:text-emerald-400',
    pillColor:
      'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100/80 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60 dark:hover:bg-emerald-900/50',
    dotColor: 'bg-emerald-500'
  }
]

export function normalizeKanbanStageId(stageId?: number | null, status?: string | null): number {
  if (status === 'tamamlandi' || status === 'tamam') return 4
  const parsed = Number(stageId)
  if (!Number.isFinite(parsed) || parsed < 1) return 1
  if (parsed > 4) return 4
  return Math.trunc(parsed)
}

export function getKanbanStageDef(stageId: number): KanbanStageDef {
  return KANBAN_STAGES.find((s) => s.stageId === stageId) || KANBAN_STAGES[0]
}

export interface PersistDossierKanbanStageParams {
  dosyaId: number
  targetStageId: number
  teminNo?: string | null
  queryClient?: QueryClient
  source?: string
}

export async function persistDossierKanbanStage({
  dosyaId,
  targetStageId,
  teminNo,
  queryClient,
  source = 'Dosya Detayı'
}: PersistDossierKanbanStageParams): Promise<{ success: boolean; status: string; error?: string }> {
  const normalizedStage = normalizeKanbanStageId(targetStageId)
  const newStatus = normalizedStage === 4 ? 'tamamlandi' : 'devam_ediyor'
  const stageDef = getKanbanStageDef(normalizedStage)

  if (!window.electron?.ipcRenderer) {
    return { success: false, status: newStatus, error: 'IPC bağlantısı kullanılamıyor.' }
  }

  const res = await getProcurementClient().updateSystemDosyaStageStatus({
    dosyaId,
    stageId: normalizedStage,
    status: newStatus
  })

  if (!res.success) {
    return {
      success: false,
      status: newStatus,
      error: res.error.message || 'Veritabanı güncelleme hatası'
    }
  }

  emitAppEvent('status:changed', { dosyaId, payload: { status: newStatus } })
  emitAppEvent('dossier:updated', { dosyaId })

  await logActivity(
    'Dosya Aşaması Değiştirildi',
    `#${teminNo || dosyaId} dosyası ${source} üzerinden ${stageDef.title} aşamasına alındı.`,
    'info'
  )

  if (queryClient) {
    await queryClient.invalidateQueries({ queryKey: ['temin_dosyalari'] })
    await queryClient.invalidateQueries({ queryKey: ['activeDosyaSummary'] })
  }

  return { success: true, status: newStatus }
}
