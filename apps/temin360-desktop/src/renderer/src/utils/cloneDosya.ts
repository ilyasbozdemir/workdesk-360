import {
  calculateNextTeminNoWithDb,
  getDosyaCountsWithDb,
  cloneDosyaWithDb,
  type CloneDosyaCustomOptions,
  type CloneDosyaResult,
  type DossierDbExecutor
} from '@temin360/direct-procurement-core'
import { TeminDosyasi } from '../screens/dosyalar/dosyalar.hooks'
import { emitAppEvent } from './appEvents'

export type { CloneDosyaCustomOptions, CloneDosyaResult }

function getElectronDbExecutor(): DossierDbExecutor | null {
  const ipc = typeof window !== 'undefined' ? window.electron?.ipcRenderer : undefined
  if (!ipc) return null
  return {
    query: (sql, params) => ipc.invoke('db:query', sql, params),
    run: (sql, params) => ipc.invoke('db:run', sql, params)
  }
}

/**
 * Belirtilen yıl için en son kullanılan DT sıra numarasını bulur ve bir sonraki numarayı döner (örn: 2026/5).
 */
export async function calculateNextTeminNo(
  targetYear: number = new Date().getFullYear(),
  dosyalarList: TeminDosyasi[] = []
): Promise<string> {
  return calculateNextTeminNoWithDb(targetYear, dosyalarList, getElectronDbExecutor())
}

/**
 * Bir dosyanın alt kalem, firma ve komisyon sayılarını sorgular.
 */
export async function getDosyaCounts(
  dosyaId: number
): Promise<{ itemCount: number; firmCount: number; commissionCount: number }> {
  return getDosyaCountsWithDb(dosyaId, getElectronDbExecutor())
}

/**
 * `@temin360/direct-procurement-core` içindeki `cloneDosyaWithDb` çekirdek motorunu
 * Electron IPC adaptörü ile çalıştırır ve uygulama olaylarını yayınlar.
 */
export async function cloneDosyaWithItems(
  eskiDosya: TeminDosyasi,
  dosyalarList: TeminDosyasi[],
  addDosyaFn: (data: Partial<TeminDosyasi>) => Promise<any>,
  options?: CloneDosyaCustomOptions
): Promise<CloneDosyaResult> {
  return cloneDosyaWithDb(
    eskiDosya,
    dosyalarList,
    addDosyaFn,
    options,
    getElectronDbExecutor(),
    (newId) => {
      emitAppEvent('dossier:created', { dosyaId: newId })
      emitAppEvent('dossier:updated', { dosyaId: newId })
      emitAppEvent('items:changed', { dosyaId: newId })
      emitAppEvent('workspace:refreshed', {})
    }
  )
}
