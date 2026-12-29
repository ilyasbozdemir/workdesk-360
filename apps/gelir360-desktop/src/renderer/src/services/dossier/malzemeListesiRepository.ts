import type {
  BatchInsertCommonData,
  BatchInsertDossierRow,
  DossierItemBundle,
  InsertDossierItemInput,
  ProcurementIpcResponse,
  UpdateDossierItemInput
} from '@temin360/direct-procurement-core'
import { getProcurementClient } from '../procurement/procurementClient'

export type {
  DossierItemBundle as MalzemeListesiBundle,
  InsertDossierItemInput,
  UpdateDossierItemInput,
  BatchInsertDossierRow,
  BatchInsertCommonData
}

function unwrapIpcResponse<T>(res: ProcurementIpcResponse<T>, fallbackMessage: string): T {
  if (!res || !res.success) {
    const message =
      res && 'error' in res && res.error?.message ? res.error.message : fallbackMessage
    throw new Error(message)
  }
  return res.data
}

let lastAutoLibrarySyncAt = 0

export async function fetchMalzemeListesiBundle(dosyaId: number): Promise<DossierItemBundle> {
  const res = await getProcurementClient().fetchDossierItemBundle(dosyaId)
  return unwrapIpcResponse(res, 'İhtiyaç listesi verileri alınamadı.')
}

export async function insertDossierItem(input: InsertDossierItemInput): Promise<boolean> {
  const res = await getProcurementClient().insertDossierItem(input)
  return unwrapIpcResponse(res, 'Kalem eklenemedi.')
}

export async function updateDossierItem(
  dosyaId: number,
  itemId: number,
  patch: UpdateDossierItemInput
): Promise<boolean> {
  const res = await getProcurementClient().updateDossierItem(dosyaId, itemId, patch)
  return unwrapIpcResponse(res, 'Kalem güncellenemedi.')
}

export async function deleteDossierItem(dosyaId: number, itemId: number): Promise<boolean> {
  const res = await getProcurementClient().deleteDossierItem(dosyaId, itemId)
  return unwrapIpcResponse(res, 'Kalem silinemedi.')
}

export async function reorderDossierItems(
  dosyaId: number,
  orderedIds: number[]
): Promise<boolean> {
  const res = await getProcurementClient().reorderDossierItems(dosyaId, orderedIds)
  return unwrapIpcResponse(res, 'Kalem sıralaması güncellenemedi.')
}

export async function batchInsertDossierItems(
  validRows: BatchInsertDossierRow[],
  commonData: BatchInsertCommonData,
  dosyaId: number | null,
  autoAddToLibrary: boolean
): Promise<boolean> {
  const res = await getProcurementClient().batchInsertDossierItems({
    validRows,
    commonData,
    dosyaId,
    autoAddToLibrary
  })
  return unwrapIpcResponse(res, 'Toplu kalem ekleme işlemi başarısız oldu.')
}

export async function duplicateDossierItems(
  dosyaId: number,
  selectedItems: any[]
): Promise<boolean> {
  const res = await getProcurementClient().duplicateDossierItems(dosyaId, selectedItems)
  return unwrapIpcResponse(res, 'Seçili kalemler kopyalanamadı.')
}

export async function syncAllDossierItemsToLibrary(force = false): Promise<number> {
  const now = Date.now()
  if (!force && now - lastAutoLibrarySyncAt < 30_000) return 0
  lastAutoLibrarySyncAt = now
  const res = await getProcurementClient().syncAllDossierItemsToLibrary()
  return unwrapIpcResponse(res, 'Kalemler kütüphaneye senkronize edilemedi.')
}
