import type { QueryClient } from '@tanstack/react-query'
import { emitAppEvent } from '../../../../utils/appEvents'
import { logActivity } from '../../../../utils/logger'
import { getKanbanStageDef } from './kanbanStages'

export type ProgressChecklistMap = Record<string, boolean>

export interface DossierProgressItemDef {
  id: string
  stageId: 1 | 2 | 3 | 4
  title: string
  description: string
  points: number
}

export interface DossierProgressEvaluationInput {
  kalemCount: number
  hasBirim: boolean
  firmaCount: number
  hasBidsOrCost: boolean
  hasWinner: boolean
  hasOrderOrContract: boolean
  hasAcceptanceRecord: boolean
  hasInvoiceOrPayment: boolean
}

export interface EvaluatedProgressItem extends DossierProgressItemDef {
  autoDone: boolean
  isManual: boolean
  done: boolean
}

export interface StageProgressSummary {
  stageId: 1 | 2 | 3 | 4
  title: string
  earnedPoints: number
  maxPoints: number
  doneCount: number
  totalCount: number
}

export interface DossierProgressResult {
  items: EvaluatedProgressItem[]
  score: number
  maxScore: number
  doneCount: number
  totalCount: number
  targetStageId: 1 | 2 | 3 | 4
  targetStatus: 'devam_ediyor' | 'tamamlandi'
  hasManualOverrides: boolean
  stageBreakdown: StageProgressSummary[]
}

export const PROGRESS_ITEM_DEFS: readonly DossierProgressItemDef[] = [
  {
    id: 'kalem_eklendi',
    stageId: 1,
    title: 'İhtiyaç kalemleri girildi',
    description: 'Mal, hizmet veya yapım iş kalemleri listeye eklendi.',
    points: 15
  },
  {
    id: 'birim_atandi',
    stageId: 1,
    title: 'Harcama birimi belirlendi',
    description: 'Sorumlu birim ve temel dosya künyesi tanımlandı.',
    points: 10
  },
  {
    id: 'firma_eklendi',
    stageId: 2,
    title: 'İstekli firma eklendi',
    description: 'Piyasa fiyat araştırması için en az 1 firma kaydedildi.',
    points: 15
  },
  {
    id: 'teklif_girildi',
    stageId: 2,
    title: 'Teklif / yaklaşık maliyet girildi',
    description: 'Birim fiyat teklifleri veya yaklaşık maliyet hesaplandı.',
    points: 10
  },
  {
    id: 'kazanan_secildi',
    stageId: 3,
    title: 'Yüklenici firma seçildi',
    description: 'En uygun istekli kazanan yüklenici olarak belirlendi.',
    points: 15
  },
  {
    id: 'siparis_sozlesme',
    stageId: 3,
    title: 'Sipariş / sözleşme düzenlendi',
    description: 'Sipariş mektubu veya doğrudan temin sözleşmesi hazırlandı.',
    points: 10
  },
  {
    id: 'muayene_kabul',
    stageId: 4,
    title: 'Muayene & kabul tutanağı hazır',
    description: 'Teslim/kabul tutanağı düzenlendi veya imzalandı.',
    points: 15
  },
  {
    id: 'odeme_fatura',
    stageId: 4,
    title: 'Fatura & ödeme emri tamamlandı',
    description: 'Fatura kaydı ve ödeme emri belgesi tamamlandı.',
    points: 10
  }
] as const

export function parseSablonTercihleri(raw: unknown): Record<string, unknown> {
  if (!raw) return {}
  if (typeof raw === 'object' && !Array.isArray(raw)) {
    return raw as Record<string, unknown>
  }
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw)
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>
      }
    } catch {
      return {}
    }
  }
  return {}
}

export function parseProgressChecklist(rawSablonTercihleri: unknown): ProgressChecklistMap {
  const prefs = parseSablonTercihleri(rawSablonTercihleri)
  const rawChecklist = prefs.progress_checklist
  if (!rawChecklist || typeof rawChecklist !== 'object' || Array.isArray(rawChecklist)) {
    return {}
  }
  const result: ProgressChecklistMap = {}
  for (const [key, val] of Object.entries(rawChecklist as Record<string, unknown>)) {
    if (typeof val === 'boolean') {
      result[key] = val
    }
  }
  return result
}

export function mergeProgressChecklist(
  rawSablonTercihleri: unknown,
  nextChecklist: ProgressChecklistMap
): string {
  const prefs = parseSablonTercihleri(rawSablonTercihleri)
  const nextPrefs: Record<string, unknown> = { ...prefs }
  if (Object.keys(nextChecklist).length > 0) {
    nextPrefs.progress_checklist = nextChecklist
  } else {
    delete nextPrefs.progress_checklist
  }
  return JSON.stringify(nextPrefs)
}

export function computeStageFromProgress(score: number): {
  stageId: 1 | 2 | 3 | 4
  status: 'devam_ediyor' | 'tamamlandi'
} {
  if (score >= 100) return { stageId: 4, status: 'tamamlandi' }
  if (score >= 50) return { stageId: 3, status: 'devam_ediyor' }
  if (score >= 25) return { stageId: 2, status: 'devam_ediyor' }
  return { stageId: 1, status: 'devam_ediyor' }
}

export function getAutoCompletionMap(
  input: DossierProgressEvaluationInput
): Record<string, boolean> {
  return {
    kalem_eklendi: input.kalemCount > 0,
    birim_atandi: input.hasBirim,
    firma_eklendi: input.firmaCount > 0,
    teklif_girildi: input.hasBidsOrCost,
    kazanan_secildi: input.hasWinner,
    siparis_sozlesme: input.hasOrderOrContract,
    muayene_kabul: input.hasAcceptanceRecord,
    odeme_fatura: input.hasInvoiceOrPayment
  }
}

export function evaluateDossierProgress(
  input: DossierProgressEvaluationInput,
  manualChecklist: ProgressChecklistMap = {}
): DossierProgressResult {
  const autoMap = getAutoCompletionMap(input)
  let score = 0
  let maxScore = 0
  let doneCount = 0
  let hasManualOverrides = false

  const items: EvaluatedProgressItem[] = PROGRESS_ITEM_DEFS.map((def) => {
    const autoDone = Boolean(autoMap[def.id])
    const isManual = Object.prototype.hasOwnProperty.call(manualChecklist, def.id)
    if (isManual) hasManualOverrides = true
    const done = isManual ? Boolean(manualChecklist[def.id]) : autoDone

    maxScore += def.points
    if (done) {
      score += def.points
      doneCount += 1
    }

    return {
      ...def,
      autoDone,
      isManual,
      done
    }
  })

  const { stageId: targetStageId, status: targetStatus } = computeStageFromProgress(score)

  const stageBreakdown: StageProgressSummary[] = ([1, 2, 3, 4] as const).map((stageId) => {
    const stageItems = items.filter((item) => item.stageId === stageId)
    return {
      stageId,
      title: getKanbanStageDef(stageId).title,
      earnedPoints: stageItems.reduce((sum, item) => sum + (item.done ? item.points : 0), 0),
      maxPoints: stageItems.reduce((sum, item) => sum + item.points, 0),
      doneCount: stageItems.filter((item) => item.done).length,
      totalCount: stageItems.length
    }
  })

  return {
    items,
    score,
    maxScore,
    doneCount,
    totalCount: items.length,
    targetStageId,
    targetStatus,
    hasManualOverrides,
    stageBreakdown
  }
}

export interface PersistProgressChecklistParams {
  dosyaId: number
  nextChecklist: ProgressChecklistMap
  score: number
  targetStageId: 1 | 2 | 3 | 4
  targetStatus: 'devam_ediyor' | 'tamamlandi'
  teminNo?: string | null
  queryClient?: QueryClient
  reason?: string
}

export async function persistProgressChecklistAndStage({
  dosyaId,
  nextChecklist,
  score,
  targetStageId,
  targetStatus,
  teminNo,
  queryClient,
  reason
}: PersistProgressChecklistParams): Promise<{
  success: boolean
  error?: string
}> {
  if (!window.electron?.ipcRenderer) {
    return { success: false, error: 'IPC bağlantısı kullanılamıyor.' }
  }

  const readRes = await window.electron.ipcRenderer.invoke(
    'db:query',
    'SELECT sablon_tercihleri FROM DATA_TeminDosyasi WHERE id = ? LIMIT 1',
    [dosyaId]
  )
  const rawPrefs =
    readRes?.success && Array.isArray(readRes.data)
      ? readRes.data[0]?.sablon_tercihleri
      : null
  const mergedPrefs = mergeProgressChecklist(rawPrefs, nextChecklist)

  const updateRes = await window.electron.ipcRenderer.invoke(
    'db:run',
    'UPDATE DATA_TeminDosyasi SET sablon_tercihleri = ?, durum_asama_id = ?, status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
    [mergedPrefs, targetStageId, targetStatus, dosyaId]
  )

  if (!updateRes?.success) {
    return {
      success: false,
      error: updateRes?.error || 'İlerleme durumu kaydedilemedi.'
    }
  }

  const stageDef = getKanbanStageDef(targetStageId)
  emitAppEvent('status:changed', { dosyaId, payload: { status: targetStatus } })
  emitAppEvent('dossier:updated', { dosyaId })

  await logActivity(
    'İlerleme Puanı Güncellendi',
    reason ||
      `#${teminNo || dosyaId} ilerleme puanı ${score}/100 olarak hesaplandı ve aşama otomatik "${stageDef.title}" yapıldı.`,
    'info'
  )

  if (queryClient) {
    await queryClient.invalidateQueries({ queryKey: ['temin_dosyalari'] })
    await queryClient.invalidateQueries({ queryKey: ['activeDosyaSummary'] })
  }

  return { success: true }
}
