import {
  calculateNextTeminNoWithDb,
  getDossierCountsWithDb,
  cloneDossierWithDb,
  type CloneDossierCustomOptions,
  type CloneDossierResult,
  type DossierDbExecutor
} from '@temin360/direct-procurement-core'
import { TeminDosyasi } from '../screens/dosyalar/index.hooks'
import { getProcurementClient } from '../services/procurement/procurementClient'
import { emitAppEvent } from './appEvents'

export type { CloneDossierCustomOptions, CloneDossierResult }

function getElectronDbExecutor(): DossierDbExecutor | null {
  const ipc = typeof window !== 'undefined' ? window.electron?.ipcRenderer : undefined
  if (!ipc) return null
  return {
    query: (sql, params) => ipc.invoke('db:query', sql, params),
    run: (sql, params) => ipc.invoke('db:run', sql, params)
  }
}

function emitCloneEvents(newId: number): void {
  emitAppEvent('dossier:created', { dosyaId: newId })
  emitAppEvent('dossier:updated', { dosyaId: newId })
  emitAppEvent('items:changed', { dosyaId: newId })
  emitAppEvent('workspace:refreshed', {})
}

/**
 * Belirtilen yıl için en son kullanılan DT sıra numarasını bulur ve bir sonraki numarayı döner (örn: 2026/5).
 */
export async function calculateNextTeminNo(
  targetYear: number = new Date().getFullYear(),
  dosyalarList: TeminDosyasi[] = []
): Promise<string> {
  try {
    const ipcRes = await getProcurementClient().getNextFileNumber({
      targetYear,
      existingFiles: dosyalarList
    })
    if (ipcRes?.success && typeof ipcRes.data === 'string' && ipcRes.data.length > 0) {
      return ipcRes.data
    }
  } catch {
    // Birim testlerinde procurement:* IPC handler'ı yoksa fallback çalışır
  }
  return calculateNextTeminNoWithDb(targetYear, dosyalarList, getElectronDbExecutor())
}

/**
 * Bir dosyanın alt kalem, firma ve komisyon sayılarını sorgular.
 */
export async function getDosyaCounts(
  dosyaId: number
): Promise<{ itemCount: number; firmCount: number; commissionCount: number }> {
  try {
    const ipcRes = await getProcurementClient().getFileCounts(dosyaId)
    if (
      ipcRes?.success &&
      ipcRes.data &&
      !Array.isArray(ipcRes.data) &&
      typeof ipcRes.data.itemCount === 'number'
    ) {
      return ipcRes.data
    }
  } catch {
    // Test fallback
  }
  return getDossierCountsWithDb(dosyaId, getElectronDbExecutor())
}

/**
 * Doğrudan temin dosyasını Main IPC (`procurement:files:clone` -> CloneDossierUseCase -> SqliteDossierCloneRepository)
 * üzerinden atomik olarak klonlar ve uygulama olaylarını yayınlar.
 * Mock IPC test ortamları için fallback adaptörünü korur.
 */
export async function cloneDosyaWithItems(
  eskiDosya: TeminDosyasi,
  dosyalarList: TeminDosyasi[],
  addDosyaFn: (data: Partial<TeminDosyasi>) => Promise<any>,
  options?: CloneDossierCustomOptions
): Promise<CloneDossierResult> {
  if (eskiDosya?.id) {
    try {
      const ipcRes = await getProcurementClient().cloneFile({
        sourceDossierId: eskiDosya.id,
        sourceOverride: eskiDosya,
        existingFiles: dosyalarList,
        options
      })
      if (
        ipcRes?.success &&
        ipcRes.data &&
        !Array.isArray(ipcRes.data) &&
        typeof ipcRes.data.success === 'boolean'
      ) {
        if (ipcRes.data.success && ipcRes.data.newId) {
          emitCloneEvents(ipcRes.data.newId)
        }
        return ipcRes.data
      }
      if (ipcRes && ipcRes.success === false && ipcRes.error?.message) {
        return { success: false, error: ipcRes.error.message }
      }
    } catch {
      // Test ortamı (mock ipcRenderer olmadan / handler yokken) aşağıdaki fallback'e düşer
    }
  }

  return cloneDossierWithDb(
    eskiDosya,
    dosyalarList,
    addDosyaFn,
    options,
    getElectronDbExecutor(),
    emitCloneEvents
  )
}
