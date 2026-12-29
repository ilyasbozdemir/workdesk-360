import { ipcMain } from 'electron'
import type Database from 'better-sqlite3'
import { validateIpcSender } from '../utils/senderGuard'
import { FaturaRepository } from './FaturaRepository'
import type { CheckFaturaDuplicateInput, CreateFaturaInput } from '../../../shared/types/fatura'

export function registerFaturaHandlers(getDb: () => Database.Database | null): void {
  const getRepo = (): FaturaRepository => {
    const db = getDb()
    if (!db) {
      throw new Error('Veritabanı bağlantısı aktif değil.')
    }
    return new FaturaRepository(db)
  }

  ipcMain.handle(
    'fatura:list',
    async (event, filter?: { temin_dosya_id?: number; durum?: 'AKTIF' | 'IPTAL' }) => {
      validateIpcSender(event, 'fatura:list')
      return { success: true, data: getRepo().list(filter) }
    }
  )

  ipcMain.handle('fatura:check-duplicate', async (event, input: CheckFaturaDuplicateInput) => {
    validateIpcSender(event, 'fatura:check-duplicate')
    return getRepo().checkDuplicate(input)
  })

  ipcMain.handle('fatura:create', async (event, input: CreateFaturaInput) => {
    validateIpcSender(event, 'fatura:create')
    return getRepo().create(input)
  })

  ipcMain.handle('fatura:cancel', async (event, payload: { id: number; reason?: string }) => {
    validateIpcSender(event, 'fatura:cancel')
    return getRepo().cancel(payload.id, payload.reason)
  })

  ipcMain.handle('fatura:scan-duplicates', async (event) => {
    validateIpcSender(event, 'fatura:scan-duplicates')
    return { success: true, groups: getRepo().scanDuplicates() }
  })
}
