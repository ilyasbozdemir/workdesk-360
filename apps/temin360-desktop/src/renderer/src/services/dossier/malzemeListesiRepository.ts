import {
  DossierItemService,
  SqliteDossierItemRepository,
  type BatchInsertCommonData,
  type BatchInsertDossierRow,
  type DossierItemBundle,
  type InsertDossierItemInput,
  type SqlExecutor,
  type SqlStatement
} from '@temin360/direct-procurement-core'
import { dbClient } from '../db/dbClient'

export type {
  DossierItemBundle as MalzemeListesiBundle,
  InsertDossierItemInput,
  BatchInsertDossierRow,
  BatchInsertCommonData
}

const rendererSqlExecutor: SqlExecutor = {
  query: async <T = any>(sql: string, params: readonly unknown[] = []): Promise<T[]> => {
    return dbClient.query<T>(sql, [...params])
  },
  execute: async (sql: string, params: readonly unknown[] = []): Promise<{ changes?: number }> => {
    const res = await dbClient.run(sql, [...params])
    return { changes: res.changes }
  },
  transaction: async (statements: readonly SqlStatement[]): Promise<void> => {
    await dbClient.transaction(
      statements.map((s) => ({ sql: s.sql, params: s.params ? [...s.params] : [] }))
    )
  }
}

export const dossierItemService = new DossierItemService(
  new SqliteDossierItemRepository(rendererSqlExecutor)
)

export function fetchMalzemeListesiBundle(dosyaId: number): Promise<DossierItemBundle> {
  return dossierItemService.fetchBundle(dosyaId)
}

export function insertDossierItem(input: InsertDossierItemInput): Promise<boolean> {
  return dossierItemService.insertItem(input)
}

export function batchInsertDossierItems(
  validRows: BatchInsertDossierRow[],
  commonData: BatchInsertCommonData,
  dosyaId: number | null,
  autoAddToLibrary: boolean
): Promise<boolean> {
  return dossierItemService.batchInsertItems(validRows, commonData, dosyaId, autoAddToLibrary)
}

export function duplicateDossierItems(dosyaId: number, selectedItems: any[]): Promise<boolean> {
  return dossierItemService.duplicateItems(dosyaId, selectedItems)
}

export function syncAllDossierItemsToLibrary(force = false): Promise<number> {
  return dossierItemService.syncAllDossierItemsToLibrary(force)
}
