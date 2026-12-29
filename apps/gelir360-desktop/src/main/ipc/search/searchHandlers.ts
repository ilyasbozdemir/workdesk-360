import { ipcMain } from 'electron'
import type Database from 'better-sqlite3'
import { validateIpcSender } from '../utils/senderGuard'
import { SearchRepository } from './SearchRepository'
import type { SearchEntityType, SearchRequestDto } from '../../../shared/types/search'

const ALLOWED_ENTITIES = new Set<SearchEntityType>(['firma', 'malzeme', 'personel', 'dosya'])

export function registerSearchHandlers(getDb: () => Database.Database | null): void {
  ipcMain.handle('search:query', async (event, payload: SearchRequestDto) => {
    validateIpcSender(event, 'search:query')

    if (!payload || !ALLOWED_ENTITIES.has(payload.entity)) {
      return {
        success: false,
        entity: payload?.entity ?? 'firma',
        query: String(payload?.query ?? ''),
        total: 0,
        items: [],
        error: 'Geçersiz arama varlık türü.'
      }
    }

    const db = getDb()
    if (!db) {
      return {
        success: false,
        entity: payload.entity,
        query: String(payload.query ?? ''),
        total: 0,
        items: [],
        error: 'Veritabanı bağlantısı aktif değil.'
      }
    }

    return new SearchRepository(db).search(payload)
  })
}
