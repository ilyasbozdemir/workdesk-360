/* eslint-disable */
import { ipcMain } from 'electron'
import {
  SqliteLibraryRepository,
  type KutuphaneBelgeCreateInput,
  type KutuphaneBelgeFilter,
  type KutuphaneBelgeMetaInput,
  type KutuphaneDosyayaBaglaInput,
  type KutuphaneGrupInput,
  type KutuphaneRenameKeyInput,
  type KutuphaneRevisionInput,
  type KutuphaneSablonaYayinlaInput,
  type KutuphaneYerTutucuFilter,
  type KutuphaneYerTutucuInput
} from '@temin360/direct-procurement-core'
import { workspaceManager } from '../database/workspace'
import { MainSqlExecutor, type MainDb } from '../infrastructure/MainSqlExecutor'

/**
 * Belgelerim Kütüphanesi ince IPC adaptörü.
 * Tüm SQL sorguları `@temin360/direct-procurement-core` içindeki
 * `SqliteLibraryRepository`'den gelir.
 */
export function registerKutuphaneIpc(): void {
  const sqlExecutor = new MainSqlExecutor({
    getDb: () => workspaceManager.getDb() as unknown as MainDb,
    recordMutation: (tableName, action, count) =>
      workspaceManager.recordMutation(tableName, action, count),
    isDirty: () => workspaceManager.isDirty(),
    save: () => workspaceManager.save()
  })
  const repo = new SqliteLibraryRepository(sqlExecutor)

  // 1. GRUP / KLASÖR İŞLEMLERİ
  ipcMain.handle('kutuphane:grup:list', async () => {
    try {
      const rows = await repo.listGroups()
      return { success: true, data: rows }
    } catch (err: any) {
      console.error('[Kutuphane IPC] grup:list error:', err)
      return { success: false, error: err.message }
    }
  })

  ipcMain.handle('kutuphane:grup:save', async (_event, payload: KutuphaneGrupInput) => {
    try {
      const id = await repo.saveGroup(payload)
      return { success: true, id }
    } catch (err: any) {
      console.error('[Kutuphane IPC] grup:save error:', err)
      return { success: false, error: err.message }
    }
  })

  ipcMain.handle('kutuphane:grup:delete', async (_event, id: number) => {
    try {
      await repo.deleteGroup(id)
      return { success: true }
    } catch (err: any) {
      console.error('[Kutuphane IPC] grup:delete error:', err)
      return { success: false, error: err.message }
    }
  })

  // 2. BELGE VE SÜRÜM İŞLEMLERİ
  ipcMain.handle('kutuphane:belge:list', async (_event, filters: KutuphaneBelgeFilter = {}) => {
    try {
      const rows = await repo.listDocuments(filters)
      return { success: true, data: rows }
    } catch (err: any) {
      console.error('[Kutuphane IPC] belge:list error:', err)
      return { success: false, error: err.message }
    }
  })

  ipcMain.handle('kutuphane:belge:get', async (_event, belgeId: number) => {
    try {
      const data = await repo.getDocument(belgeId)
      if (!data) return { success: false, error: 'Belge bulunamadı' }
      return { success: true, data }
    } catch (err: any) {
      console.error('[Kutuphane IPC] belge:get error:', err)
      return { success: false, error: err.message }
    }
  })

  ipcMain.handle('kutuphane:belge:create', async (_event, payload: KutuphaneBelgeCreateInput) => {
    try {
      const data = await repo.createDocument(payload)
      return { success: true, data }
    } catch (err: any) {
      console.error('[Kutuphane IPC] belge:create error:', err)
      return { success: false, error: err.message }
    }
  })

  ipcMain.handle('kutuphane:belge:saveRevision', async (_event, payload: KutuphaneRevisionInput) => {
    try {
      const data = await repo.saveRevision(payload)
      return { success: true, data }
    } catch (err: any) {
      console.error('[Kutuphane IPC] belge:saveRevision error:', err)
      return { success: false, error: err.message }
    }
  })

  ipcMain.handle('kutuphane:belge:updateMeta', async (_event, payload: KutuphaneBelgeMetaInput) => {
    try {
      await repo.updateMeta(payload)
      return { success: true }
    } catch (err: any) {
      console.error('[Kutuphane IPC] belge:updateMeta error:', err)
      return { success: false, error: err.message }
    }
  })

  ipcMain.handle('kutuphane:belge:trash', async (_event, id: number) => {
    try {
      await repo.trashDocument(id)
      return { success: true }
    } catch (err: any) {
      console.error('[Kutuphane IPC] belge:trash error:', err)
      return { success: false, error: err.message }
    }
  })

  ipcMain.handle('kutuphane:belge:restore', async (_event, id: number) => {
    try {
      await repo.restoreDocument(id)
      return { success: true }
    } catch (err: any) {
      console.error('[Kutuphane IPC] belge:restore error:', err)
      return { success: false, error: err.message }
    }
  })

  ipcMain.handle('kutuphane:belge:permanentDelete', async (_event, id: number) => {
    try {
      await repo.permanentDeleteDocument(id)
      return { success: true }
    } catch (err: any) {
      console.error('[Kutuphane IPC] belge:permanentDelete error:', err)
      return { success: false, error: err.message }
    }
  })

  ipcMain.handle('kutuphane:belge:purgeExpired', async () => {
    try {
      const count = await repo.purgeExpiredDocuments()
      return { success: true, count }
    } catch (err: any) {
      console.error('[Kutuphane IPC] belge:purgeExpired error:', err)
      return { success: false, error: err.message }
    }
  })

  // 3. YER TUTUCU İŞLEMLERİ & GÜVENLİ YENİDEN ADLANDIRMA
  ipcMain.handle(
    'kutuphane:yertutucu:list',
    async (_event, filters: KutuphaneYerTutucuFilter = {}) => {
      try {
        const rows = await repo.listPlaceholders(filters)
        return { success: true, data: rows }
      } catch (err: any) {
        console.error('[Kutuphane IPC] yertutucu:list error:', err)
        return { success: false, error: err.message }
      }
    }
  )

  ipcMain.handle('kutuphane:yertutucu:save', async (_event, payload: KutuphaneYerTutucuInput) => {
    try {
      const id = await repo.savePlaceholder(payload)
      return { success: true, id }
    } catch (err: any) {
      console.error('[Kutuphane IPC] yertutucu:save error:', err)
      return { success: false, error: err.message }
    }
  })

  ipcMain.handle('kutuphane:yertutucu:delete', async (_event, id: number) => {
    try {
      await repo.deletePlaceholder(id)
      return { success: true }
    } catch (err: any) {
      console.error('[Kutuphane IPC] yertutucu:delete error:', err)
      return { success: false, error: err.message }
    }
  })

  ipcMain.handle('kutuphane:yertutucu:findUsages', async (_event, anahtar: string) => {
    try {
      const rows = await repo.findPlaceholderUsages(anahtar)
      return { success: true, data: rows }
    } catch (err: any) {
      console.error('[Kutuphane IPC] yertutucu:findUsages error:', err)
      return { success: false, error: err.message }
    }
  })

  ipcMain.handle(
    'kutuphane:yertutucu:renameKey',
    async (_event, payload: KutuphaneRenameKeyInput) => {
      try {
        await repo.renamePlaceholderKey(payload)
        return { success: true }
      } catch (err: any) {
        console.error('[Kutuphane IPC] yertutucu:renameKey error:', err)
        return { success: false, error: err.message }
      }
    }
  )

  // 4. DOSYA ENTEGRASYONU & ŞABLONA YAYINLAMA
  ipcMain.handle('kutuphane:dosyaya-bagla', async (_event, payload: KutuphaneDosyayaBaglaInput) => {
    try {
      const revizyonId = await repo.attachToDossier(payload)
      return { success: true, revizyonId }
    } catch (err: any) {
      console.error('[Kutuphane IPC] dosyaya-bagla error:', err)
      return { success: false, error: err.message }
    }
  })

  ipcMain.handle('kutuphane:dosya-ek-belgeleri:list', async (_event, dosyaId: number) => {
    try {
      const rows = await repo.listDossierAttachments(dosyaId)
      return { success: true, data: rows }
    } catch (err: any) {
      console.error('[Kutuphane IPC] dosya-ek-belgeleri:list error:', err)
      return { success: false, error: err.message }
    }
  })

  ipcMain.handle(
    'kutuphane:sablona-yayinla',
    async (_event, payload: KutuphaneSablonaYayinlaInput) => {
      try {
        const sablonId = await repo.publishToTemplate(payload)
        return { success: true, sablonId }
      } catch (err: any) {
        console.error('[Kutuphane IPC] sablona-yayinla error:', err)
        return { success: false, error: err.message }
      }
    }
  )
}
