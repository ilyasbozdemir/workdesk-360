export interface FirmaHardDeleteDbLike {
  transaction?: <T>(fn: () => T) => () => T
  prepare: (sql: string) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    get: (...params: any[]) => any
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    run: (...params: any[]) => { changes?: number | bigint }
  }
  exec?: (sql: string) => void
}

export interface FirmaBlockingCounts {
  teminTeklifSayisi: number
  kazanilanDosyaSayisi: number
  ihaleKayitSayisi: number
  faturaSayisi: number
}

export interface HardDeleteFirmaResult {
  success: boolean
  code?: 'INVALID_ID' | 'NOT_FOUND' | 'LINKED_RECORDS' | 'DB_ERROR'
  changes?: number
  counts?: FirmaBlockingCounts
  error?: string
}

export interface HardDeleteFirmaOptions {
  onMutation?: (tableName: string, action: 'delete', count: number) => void
  onSave?: () => void
}

function tableExists(db: FirmaHardDeleteDbLike, tableName: string): boolean {
  const row = db
    .prepare("SELECT 1 AS ok FROM sqlite_master WHERE type = 'table' AND name = ? LIMIT 1")
    .get(tableName)
  return Boolean(row?.ok)
}

function countByFirmaId(db: FirmaHardDeleteDbLike, tableName: string, firmaId: number): number {
  if (!tableExists(db, tableName)) return 0
  const row = db
    .prepare(`SELECT COUNT(*) AS cnt FROM ${tableName} WHERE firma_id = ?`)
    .get(firmaId)
  return Number(row?.cnt ?? 0)
}

function formatBlockingReasons(counts: FirmaBlockingCounts): string[] {
  const reasons: string[] = []
  if (counts.teminTeklifSayisi > 0) {
    reasons.push(`${counts.teminTeklifSayisi} temin dosyası teklif/davet kaydı`)
  }
  if (counts.kazanilanDosyaSayisi > 0) {
    reasons.push(`${counts.kazanilanDosyaSayisi} temin dosyası kazanan firma kaydı`)
  }
  if (counts.ihaleKayitSayisi > 0) {
    reasons.push(`${counts.ihaleKayitSayisi} ihale kaydı`)
  }
  if (counts.faturaSayisi > 0) {
    reasons.push(`${counts.faturaSayisi} fatura kaydı`)
  }
  return reasons
}

/**
 * Tek bir atomik SQLite transaction'ı içinde (BEGIN IMMEDIATE / db.transaction):
 * 1) Firmanın varlığını doğrular,
 * 2) DATA_TeminFirma, DATA_TeminDosyasi (is_deleted = 1 dahil), DATA_IhaleFirma ve faturalar
 *    tablolarındaki tüm ilişkili kayıtları kontrol eder,
 * 3) Herhangi bir ilişki varsa silmeyi engeller (sıfır yazma, yetim kayıt oluşmaz),
 * 4) Hiç engelleyici ilişki yoksa TANIM_Firma kaydını siler.
 *
 * Herhangi bir hata durumunda SQLite transaction'ı ROLLBACK edilir ve onMutation/onSave çağrılmaz.
 */
export function hardDeleteFirmaAtomic(
  db: FirmaHardDeleteDbLike | null | undefined,
  firmaId: number,
  options?: HardDeleteFirmaOptions
): HardDeleteFirmaResult {
  if (!db) {
    return { success: false, code: 'DB_ERROR', error: 'Veritabanı bağlantısı sağlanamadı.' }
  }
  if (!Number.isInteger(firmaId) || firmaId <= 0) {
    return { success: false, code: 'INVALID_ID', error: 'Geçersiz firma kimliği.' }
  }

  const runCore = (): HardDeleteFirmaResult => {
    const existing = db.prepare('SELECT id FROM TANIM_Firma WHERE id = ? LIMIT 1').get(firmaId)
    if (!existing) {
      return { success: false, code: 'NOT_FOUND', error: 'Silinecek firma bulunamadı.' }
    }

    // DATA_TeminDosyasi sorgusunda is_deleted = 1 kayıtları da dahil edilir;
    // çöp kutusundaki bir dosya geri yüklendiğinde yetim firma_id oluşmasını önler.
    const counts: FirmaBlockingCounts = {
      teminTeklifSayisi: countByFirmaId(db, 'DATA_TeminFirma', firmaId),
      kazanilanDosyaSayisi: countByFirmaId(db, 'DATA_TeminDosyasi', firmaId),
      ihaleKayitSayisi: countByFirmaId(db, 'DATA_IhaleFirma', firmaId),
      faturaSayisi: countByFirmaId(db, 'faturalar', firmaId)
    }

    const reasons = formatBlockingReasons(counts)
    if (reasons.length > 0) {
      return {
        success: false,
        code: 'LINKED_RECORDS',
        counts,
        error: `Bu firma ilişkili kayıtlara sahip olduğu için kalıcı olarak silinemez (${reasons.join(', ')}). Bunun yerine firmayı pasife alabilirsiniz.`
      }
    }

    const info = db.prepare('DELETE FROM TANIM_Firma WHERE id = ?').run(firmaId)
    const changes = Number(info?.changes ?? 0)
    return { success: true, changes, counts }
  }

  let result: HardDeleteFirmaResult
  try {
    if (typeof db.transaction === 'function') {
      const tx = db.transaction(runCore)
      result = tx()
    } else if (typeof db.exec === 'function') {
      db.exec('BEGIN IMMEDIATE;')
      try {
        result = runCore()
        if (result.success) {
          db.exec('COMMIT;')
        } else {
          db.exec('ROLLBACK;')
        }
      } catch (innerError) {
        try {
          db.exec('ROLLBACK;')
        } catch {
          /* rollback zaten yapılmış olabilir */
        }
        throw innerError
      }
    } else {
      return {
        success: false,
        code: 'DB_ERROR',
        error: 'Veritabanı motoru atomik transaction desteklemiyor.'
      }
    }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err)
    return { success: false, code: 'DB_ERROR', error: message }
  }

  if (result.success && (result.changes ?? 0) > 0) {
    options?.onMutation?.('TANIM_Firma', 'delete', result.changes ?? 0)
    options?.onSave?.()
  }

  return result
}
