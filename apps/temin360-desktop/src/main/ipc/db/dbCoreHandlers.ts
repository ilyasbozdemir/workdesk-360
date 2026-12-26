import { ipcMain } from 'electron'
import {
  decryptFieldValue,
  decryptQueryResultRow,
  decryptQueryResultRows,
  isEncryptedEnvelope,
  rewriteParameterizedSqlForCrypto
} from '@dt/database'
import {
  workspaceManager,
  ensureSchemaIntegrity,
  extractTableAndAction
} from '../../database/workspace'
import { workspaceKeyring } from '../../security/workspaceKeyring'
import { validateSqlQuery, assertReadOnlyQuery } from '../utils/sqlGuard'
import { validateIpcSender } from '../utils/senderGuard'
import { withSchemaRetry } from '../utils/schemaRetry'
import { getMainTelemetry } from '../../telemetry'

import { handleDbTransaction, executeDbTransaction } from './dbTransaction'
import { assertDossierNotLocked } from './dossierLockGuard'
import { hardDeleteFirmaAtomic } from './firmaHardDelete'
import { invalidateActiveDocumentContext } from '../procurement.ipc'

const DOCUMENT_CONTEXT_TABLES = new Set([
  'DATA_TeminDosyasi',
  'DATA_TeminKalem',
  'DATA_TeminFirma',
  'DATA_TeminKalemTeklif',
  'DATA_TeminKomisyon',
  'DATA_TeminBelgeSnapshot',
  'TANIM_Kurum',
  'TANIM_Birim',
  'TANIM_Personel',
  'TANIM_Firma',
  'settings'
])
import {
  capturePreMutationSnapshot,
  getRecentDbMutations,
  logPostMutation
} from './dbMutationWatcher'

export { handleDbTransaction, executeDbTransaction }

/**
 * Veritabanı Temel SQL Çalıştırma ve Sorgulama IPC İşleyicileri
 * SQLite veritabanı üzerinde SELECT, INSERT, UPDATE, DELETE ve TRANSACTION işlemlerini
 * şema kurtarma ve SQL güvenlik kontrolleri ile birlikte yürütür.
 */
export function registerDbCoreHandlers(): void {
  /**
   * SELECT Sorgusu Çalıştırma İşleyicisi (`db:query`)
   * @param sql Çalıştırılacak SQL SELECT sorgusu
   * @param params Sorgu parametreleri
   * @returns İşlem sonucu ve veri satırları listesi
   */
  ipcMain.handle('db:query', async (event, sqlOrPayload: any, maybeParams: any[] = []) => {
    validateIpcSender(event, 'db:query')
    const sql = typeof sqlOrPayload === 'string' ? sqlOrPayload : sqlOrPayload?.sql
    const params = typeof sqlOrPayload === 'string' ? maybeParams : (sqlOrPayload?.params || maybeParams || [])
    try {
      validateSqlQuery(sql, params)
      assertReadOnlyQuery(sql)

      const executeQuery = async () => {
        const db = workspaceManager.getDb()
        const keys = workspaceKeyring.getActiveKeys()
        const transformed = rewriteParameterizedSqlForCrypto(sql, params, keys)
        const stmt = db.prepare(transformed.sql)
        if (!stmt.reader) {
          throw new Error(
            '[sqlGuard] db:query yalnızca veri okuma sorguları (SELECT) için kullanılabilir. Veri değiştirme işlemleri için db:run veya db:transaction kullanın.'
          )
        }
        const rows = stmt.all(...transformed.params)
        return { success: true, data: decryptQueryResultRows(rows as Record<string, unknown>[], keys) }
      }

      return await withSchemaRetry(
        executeQuery,
        async () => {
          const db = workspaceManager.getDb()
          ensureSchemaIntegrity(db)
        },
        sql
      )
    } catch (error: any) {
      const meta = typeof sqlOrPayload === 'object' ? sqlOrPayload?._telemetry : undefined
      try {
        getMainTelemetry().captureError(error, {
          code: 'DB_QUERY_ERROR',
          severity: 'error',
          processType: 'main',
          component: 'db:query',
          operationId: meta?.operationId,
          correlationId: meta?.correlationId,
          operationName: meta?.operationName,
          source: meta?.source,
          handled: true
        })
      } catch {}
      return { success: false, error: error.message }
    }
  })

  /**
   * SELECT Tek Satır Getirme İşleyicisi (`db:get`)
   */
  ipcMain.handle('db:get', async (event, sqlOrPayload: any, maybeParams: any[] = []) => {
    validateIpcSender(event, 'db:get')
    const sql = typeof sqlOrPayload === 'string' ? sqlOrPayload : sqlOrPayload?.sql
    const params = typeof sqlOrPayload === 'string' ? maybeParams : (sqlOrPayload?.params || maybeParams || [])
    try {
      validateSqlQuery(sql, params)
      assertReadOnlyQuery(sql)
      const db = workspaceManager.getDb()
      const keys = workspaceKeyring.getActiveKeys()
      const transformed = rewriteParameterizedSqlForCrypto(sql, params, keys)
      const stmt = db.prepare(transformed.sql)
      if (!stmt.reader) {
        throw new Error('[sqlGuard] db:get yalnızca veri okuma sorguları (SELECT) için kullanılabilir.')
      }
      const row = (stmt.get(...transformed.params) as Record<string, unknown> | undefined) || null
      return { success: true, data: row ? decryptQueryResultRow(row, keys) : null }
    } catch (error: any) {
      return { success: false, error: error.message }
    }
  })

  /**
   * SELECT Çoklu Satır Getirme İşleyicisi (`db:all`)
   */
  ipcMain.handle('db:all', async (event, sqlOrPayload: any, maybeParams: any[] = []) => {
    validateIpcSender(event, 'db:all')
    const sql = typeof sqlOrPayload === 'string' ? sqlOrPayload : sqlOrPayload?.sql
    const params = typeof sqlOrPayload === 'string' ? maybeParams : (sqlOrPayload?.params || maybeParams || [])
    try {
      validateSqlQuery(sql, params)
      assertReadOnlyQuery(sql)
      const db = workspaceManager.getDb()
      const keys = workspaceKeyring.getActiveKeys()
      const transformed = rewriteParameterizedSqlForCrypto(sql, params, keys)
      const stmt = db.prepare(transformed.sql)
      if (!stmt.reader) {
        throw new Error('[sqlGuard] db:all yalnızca veri okuma sorguları (SELECT) için kullanılabilir.')
      }
      const rows = stmt.all(...transformed.params)
      return { success: true, data: decryptQueryResultRows(rows as Record<string, unknown>[], keys) }
    } catch (error: any) {
      return { success: false, error: error.message }
    }
  })

  /**
   * INSERT, UPDATE, DELETE İşlem Çalıştırma İşleyicisi (`db:run`)
   * @param sql Çalıştırılacak DML SQL ifadesi
   * @param params Sorgu parametreleri
   * @returns Son eklenen satır ID'si ve etkilenen satır sayısı
   */
  ipcMain.handle('db:run', async (event, sql: string, params: any[] = []) => {
    validateIpcSender(event, 'db:run')
    try {
      validateSqlQuery(sql, params)
      const executeRun = async () => {
        const db = workspaceManager.getDb()
        assertDossierNotLocked(db, sql, params)
        const keys = workspaceKeyring.getActiveKeys()
        const transformed = rewriteParameterizedSqlForCrypto(sql, params, keys)
        const preSnap = capturePreMutationSnapshot(db, sql, params)
        const stmt = db.prepare(transformed.sql)
        const info = stmt.run(...transformed.params)
        const changes = Number(info.changes ?? 0)
        logPostMutation(db, 'db:run', sql, params, changes, preSnap)
        if (changes > 0) {
          const { tableName, action } = extractTableAndAction(transformed.sql)
          workspaceManager.recordMutation(tableName, action, changes)
          if (DOCUMENT_CONTEXT_TABLES.has(tableName)) {
            invalidateActiveDocumentContext()
          }
          if (workspaceManager.isDirty()) {
            workspaceManager.saveDebounced(1000)
          }
        }
        return { success: true, lastInsertRowid: info.lastInsertRowid, changes: info.changes }
      }

      return await withSchemaRetry(
        executeRun,
        async () => {
          const db = workspaceManager.getDb()
          ensureSchemaIntegrity(db)
        },
        sql
      )
    } catch (error: any) {
      return { success: false, error: error.message }
    }
  })

  /**
   * Alternatif SQL İfadesi Çalıştırma İşleyicisi (`db:execute`)
   * @param sql Çalıştırılacak SQL ifadesi
   * @param params Parametreler dizisi veya değişken argümanlar
   */
  ipcMain.handle('db:execute', async (event, sql: string, ...params: any[]) => {
    validateIpcSender(event, 'db:execute')
    try {
      const actualParams = params.length === 1 && Array.isArray(params[0]) ? params[0] : params
      validateSqlQuery(sql, actualParams)
      const executeStmt = async () => {
        const db = workspaceManager.getDb()
        assertDossierNotLocked(db, sql, actualParams)
        const keys = workspaceKeyring.getActiveKeys()
        const transformed = rewriteParameterizedSqlForCrypto(sql, actualParams, keys)
        const preSnap = capturePreMutationSnapshot(db, sql, actualParams)
        const stmt = db.prepare(transformed.sql)
        const info = stmt.run(...transformed.params)
        const changes = Number(info.changes ?? 0)
        logPostMutation(db, 'db:execute', sql, actualParams, changes, preSnap)
        if (changes > 0) {
          const { tableName, action } = extractTableAndAction(transformed.sql)
          workspaceManager.recordMutation(tableName, action, changes)
          if (DOCUMENT_CONTEXT_TABLES.has(tableName)) {
            invalidateActiveDocumentContext()
          }
          if (workspaceManager.isDirty()) {
            workspaceManager.saveDebounced(1000)
          }
        }
        return { success: true, lastInsertRowid: info.lastInsertRowid, changes: info.changes }
      }

      return await withSchemaRetry(
        executeStmt,
        async () => {
          const db = workspaceManager.getDb()
          ensureSchemaIntegrity(db)
        },
        sql
      )
    } catch (error: any) {
      return { success: false, error: error.message }
    }
  })

  /**
   * Çoklu Sorgu Tranzaksiyonu (Transaction) İşleyicisi (`db:transaction`)
   * @param queries Çalıştırılacak SQL ve parametre nesneleri dizisi
   * @returns Tranzaksiyon sonucu ve toplam değişen satır sayısı
   */
  ipcMain.handle('db:transaction', async (event, queries: { sql: string; params?: any[] }[]) => {
    validateIpcSender(event, 'db:transaction')
    return handleDbTransaction(workspaceManager.getDb(), queries, {
      validateSql: true,
      cryptoKeys: workspaceKeyring.getActiveKeys(),
      onMutation: (tableName, action, count) => {
        workspaceManager.recordMutation(tableName, action, count)
        if (DOCUMENT_CONTEXT_TABLES.has(tableName)) {
          invalidateActiveDocumentContext()
        }
      },
      onSave: () => {
        if (workspaceManager.isDirty()) {
          workspaceManager.save()
        }
      }
    })
  })

  /**
   * Atomik Firma Fiziksel Silme İşleyicisi (`db:hard-delete-firma`)
   * İlişki kontrolü (DATA_TeminFirma, DATA_TeminDosyasi [is_deleted=1 dahil], DATA_IhaleFirma,
   * faturalar) ve silme tek SQLite transaction'ı içinde yürütülür (TOCTOU önlenir).
   */
  ipcMain.handle('db:hard-delete-firma', async (event, firmaId: number) => {
    validateIpcSender(event, 'db:hard-delete-firma')
    return hardDeleteFirmaAtomic(workspaceManager.getDb(), Number(firmaId), {
      onMutation: (tableName, action, count) => {
        workspaceManager.recordMutation(tableName, action, count)
        if (DOCUMENT_CONTEXT_TABLES.has(tableName)) {
          invalidateActiveDocumentContext()
        }
      },
      onSave: () => {
        if (workspaceManager.isDirty()) {
          workspaceManager.save()
        }
      }
    })
  })

  ipcMain.handle('db:get-mutation-log', async (_event, limit?: number) => {
    return getRecentDbMutations(limit)
  })

  /**
   * Teftiş ve Güvenlik Denetim Günlüğü İşleyicisi (`audit:get-history`)
   */
  ipcMain.handle(
    'audit:get-history',
    async (_, filter?: { recordId?: number; tableName?: string; limit?: number }) => {
      try {
        const db = workspaceManager.getDb()
        const { getAuditHistory } = await import('@dt/database')
        const rows = getAuditHistory(db, filter) as unknown as Record<string, unknown>[]
        const keys = workspaceKeyring.getActiveKeys()
        if (!keys) return rows
        const decryptMaybeJson = (val: unknown): unknown => {
          if (typeof val !== 'string' || !isEncryptedEnvelope(val)) return val
          try {
            return decryptFieldValue(val, keys)
          } catch {
            return val
          }
        }
        return rows.map((row) => ({
          ...row,
          old_data: decryptMaybeJson(row.old_data),
          new_data: decryptMaybeJson(row.new_data),
          old_values: decryptMaybeJson(row.old_values),
          new_values: decryptMaybeJson(row.new_values),
          diff_json: decryptMaybeJson(row.diff_json)
        }))
      } catch (err: any) {
        console.warn('[IPC] audit:get-history error:', err?.message || err)
        return []
      }
    }
  )

  /**
   * Blokzincir Denetim Zinciri Bütünlük Doğrulayıcısı (`audit:verify-chain`)
   * Varsayılan olarak veritabanı durumunu değiştirmeden doğrular.
   */
  ipcMain.handle(
    'audit:verify-chain',
    async (_event, options?: { autoSeal?: boolean; allowPendingUnhashed?: boolean }) => {
      try {
        const db = workspaceManager.getDb()
        const { AuditChainService, AuditIntegrityVerifier } = await import('@dt/database')
        if (options?.autoSeal) {
          AuditChainService.secureAllPendingLogs(db)
        }
        return AuditIntegrityVerifier.verifyChain(db, {
          allowPendingUnhashed: options?.allowPendingUnhashed
        })
      } catch (err: any) {
        console.warn('[IPC] audit:verify-chain error:', err?.message || err)
        return {
          isValid: false,
          isFullySealed: false,
          hasPendingUnhashed: false,
          status: 'ERROR',
          totalRecords: 0,
          sealedRecords: 0,
          unhashedRecords: 0,
          error: err?.message || String(err)
        }
      }
    }
  )

  /**
   * Bekleyen mühürsüz denetim kayıtlarını zincire bağlama (`audit:seal-pending`)
   */
  ipcMain.handle('audit:seal-pending', async () => {
    try {
      const db = workspaceManager.getDb()
      const { AuditChainService, AuditIntegrityVerifier } = await import('@dt/database')
      const sealedCount = AuditChainService.secureAllPendingLogs(db)
      const verify = AuditIntegrityVerifier.verifyChain(db)
      return {
        success: true,
        sealedCount,
        chainStatus: verify
      }
    } catch (err: any) {
      console.warn('[IPC] audit:seal-pending error:', err?.message || err)
      return {
        success: false,
        error: err?.message || String(err)
      }
    }
  })
}

