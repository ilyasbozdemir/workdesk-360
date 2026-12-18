/**
 * @module v54DocumentInstance
 * @description Schema v54 migration:
 *  - DATA_TeminBelgeSnapshot tablosunu bağımsız document_id (UUID), scope_type/scope_id/scope_key,
 *    version (optimistic concurrency) ve kanonik is_locked yapısına geçirir.
 *  - Eski UNIQUE(dosya_id, sablon_kodu) kısıtını güvenli tablo yeniden inşası ile kaldırır;
 *    yerine UNIQUE(document_id) ve aktif singleton kayıtlar için (dosya_id, sablon_kodu, scope_key)
 *    kısmi benzersiz indeksini kurar.
 *  - DATA_TeminBelgeRevizyon tablosunu (document_id bazlı revizyon geçmişi) oluşturur.
 */
import crypto from 'crypto'

function createDeterministicOrRandomDocId(seedParts?: {
  dosyaId?: number
  sablonKodu?: string
  scopeKey?: string
  rowId?: number
  salt?: string
}): string {
  const dosyaId = Number(seedParts?.dosyaId ?? 0)
  const sablonKodu = String(seedParts?.sablonKodu ?? '').trim().toLowerCase()
  const scopeKey = String(seedParts?.scopeKey ?? 'default').trim() || 'default'
  if (dosyaId > 0 && sablonKodu && !seedParts?.salt) {
    const seed = `temin360:v54-snapshot:${dosyaId}:${sablonKodu}:${scopeKey}`
    const hash = crypto.createHash('sha256').update(seed).digest('hex')
    return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-5${hash.slice(13, 16)}-a${hash.slice(17, 20)}-${hash.slice(20, 32)}`
  }
  if (typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  const hash = crypto
    .createHash('sha256')
    .update(
      `${dosyaId}:${sablonKodu}:${scopeKey}:${seedParts?.rowId ?? 0}:${seedParts?.salt ?? ''}:${Date.now()}`
    )
    .digest('hex')
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-4${hash.slice(13, 16)}-a${hash.slice(17, 20)}-${hash.slice(20, 32)}`
}

function getTableColumns(db: any, tableName: string): Set<string> {
  try {
    const rows = db.prepare(`PRAGMA table_info("${tableName}")`).all() as Array<{ name: string }>
    return new Set(rows.map((r) => r.name))
  } catch {
    return new Set()
  }
}

function hasPhysicalTable(db: any, tableName: string): boolean {
  try {
    const row = db
      .prepare(`SELECT type FROM sqlite_master WHERE type = 'table' AND name = ?`)
      .get(tableName) as { type?: string } | undefined
    return row?.type === 'table'
  } catch {
    return false
  }
}

function detectLegacyUniqueConstraint(db: any): boolean {
  try {
    const tableRow = db
      .prepare(`SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'DATA_TeminBelgeSnapshot'`)
      .get() as { sql?: string } | undefined
    if (tableRow?.sql && /UNIQUE\s*\(\s*dosya_id\s*,\s*sablon_kodu\s*\)/i.test(tableRow.sql)) {
      return true
    }

    const idxRows = db.prepare(`PRAGMA index_list('DATA_TeminBelgeSnapshot')`).all() as Array<{
      name: string
      unique: number
    }>
    for (const idx of idxRows) {
      if (!idx.unique) continue
      const cols = db.prepare(`PRAGMA index_info("${idx.name}")`).all() as Array<{ name: string }>
      const colNames = cols.map((c) => c.name).join(',')
      if (colNames === 'dosya_id,sablon_kodu') {
        return true
      }
    }
  } catch {
    // ignore inspection errors
  }
  return false
}

function extractIsLockedFromJson(veriJson: unknown, explicitIsLocked?: unknown): number {
  if (explicitIsLocked === 1 || explicitIsLocked === true) return 1
  if (typeof veriJson !== 'string' || !veriJson.trim()) return 0
  try {
    const parsed = JSON.parse(veriJson)
    return parsed?.snapshot?.locked === true ? 1 : 0
  } catch {
    return 0
  }
}

/**
 * Hem taze veritabanlarında (`initializeDatabase`) hem de v54 migration / schemaIntegrity sırasında
 * DATA_TeminBelgeSnapshot ve DATA_TeminBelgeRevizyon için gereken indeksleri ve eksik yapıları güvence altına alır.
 */
export function ensureDocumentInstanceSchemaObjects(db: any): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS DATA_TeminBelgeRevizyon (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      document_id TEXT NOT NULL,
      dosya_id INTEGER NOT NULL,
      sablon_kodu TEXT NOT NULL,
      version INTEGER NOT NULL DEFAULT 1,
      change_reason TEXT NOT NULL,
      veri_json TEXT NOT NULL,
      created_by INTEGER DEFAULT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(dosya_id) REFERENCES DATA_TeminDosyasi(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_belge_revizyon_document_id
      ON DATA_TeminBelgeRevizyon(document_id, id DESC);
    CREATE INDEX IF NOT EXISTS idx_belge_revizyon_dosya_id
      ON DATA_TeminBelgeRevizyon(dosya_id, sablon_kodu);
  `)

  if (!hasPhysicalTable(db, 'DATA_TeminBelgeSnapshot')) {
    return
  }

  // Eski yalnızca-index bazlı UNIQUE(dosya_id, sablon_kodu) kalmışsa kaldır
  try {
    db.exec(`DROP INDEX IF EXISTS idx_temin_belge_snapshot_unique;`)
  } catch {
    // Eğer tablo içi constraint'ten doğmuş otomatik index ise DROP INDEX çalışmaz; rebuild adımı temizler.
  }

  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_temin_belge_snapshot_dosya
      ON DATA_TeminBelgeSnapshot(dosya_id);
    CREATE INDEX IF NOT EXISTS idx_temin_belge_snapshot_sablon
      ON DATA_TeminBelgeSnapshot(sablon_kodu);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_snapshot_document_id
      ON DATA_TeminBelgeSnapshot(document_id);
    CREATE INDEX IF NOT EXISTS idx_snapshot_dosya_sablon_scope
      ON DATA_TeminBelgeSnapshot(dosya_id, sablon_kodu, scope_key);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_snapshot_dosya_sablon_scope_unique
      ON DATA_TeminBelgeSnapshot(dosya_id, sablon_kodu, scope_key)
      WHERE COALESCE(is_deleted, 0) = 0;
  `)
}

/**
 * v54 göçünü mevcut bir veritabanında (transaction içinde, foreign_keys=OFF iken)
 * veri kaybı olmadan ve idempotent olarak uygular.
 */
export function runV54DocumentInstanceMigration(db: any, fileLabel = ''): void {
  if (!hasPhysicalTable(db, 'DATA_TeminBelgeSnapshot')) {
    db.exec(`
      CREATE TABLE IF NOT EXISTS DATA_TeminBelgeSnapshot (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        document_id TEXT NOT NULL,
        dosya_id INTEGER NOT NULL,
        sablon_id INTEGER,
        sablon_kodu TEXT NOT NULL,
        scope_type TEXT NOT NULL DEFAULT 'general',
        scope_id TEXT DEFAULT NULL,
        scope_key TEXT NOT NULL DEFAULT 'default',
        title TEXT DEFAULT NULL,
        veri_json TEXT NOT NULL,
        version INTEGER NOT NULL DEFAULT 1,
        sablon_versiyon INTEGER DEFAULT 1,
        is_locked INTEGER NOT NULL DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        created_by INTEGER DEFAULT NULL,
        updated_by INTEGER DEFAULT NULL,
        is_active INTEGER DEFAULT 1,
        is_deleted INTEGER DEFAULT 0,
        FOREIGN KEY(dosya_id) REFERENCES DATA_TeminDosyasi(id) ON DELETE CASCADE,
        UNIQUE(document_id)
      );
    `)
    ensureDocumentInstanceSchemaObjects(db)
    return
  }

  const cols = getTableColumns(db, 'DATA_TeminBelgeSnapshot')
  const requiredCols = [
    'document_id',
    'scope_type',
    'scope_id',
    'scope_key',
    'title',
    'version',
    'is_locked',
  ]
  const hasAllCols = requiredCols.every((c) => cols.has(c))
  const hasLegacyUnique = detectLegacyUniqueConstraint(db)

  if (!hasAllCols || hasLegacyUnique) {
    console.log(
      `[Migration v54]${fileLabel} DATA_TeminBelgeSnapshot tablosu bağımsız document_id yapısına taşınıyor...`
    )

    db.exec(`DROP TABLE IF EXISTS DATA_TeminBelgeSnapshot_v54;`)
    db.exec(`
      CREATE TABLE DATA_TeminBelgeSnapshot_v54 (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        document_id TEXT NOT NULL,
        dosya_id INTEGER NOT NULL,
        sablon_id INTEGER,
        sablon_kodu TEXT NOT NULL,
        scope_type TEXT NOT NULL DEFAULT 'general',
        scope_id TEXT DEFAULT NULL,
        scope_key TEXT NOT NULL DEFAULT 'default',
        title TEXT DEFAULT NULL,
        veri_json TEXT NOT NULL,
        version INTEGER NOT NULL DEFAULT 1,
        sablon_versiyon INTEGER DEFAULT 1,
        is_locked INTEGER NOT NULL DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        created_by INTEGER DEFAULT NULL,
        updated_by INTEGER DEFAULT NULL,
        is_active INTEGER DEFAULT 1,
        is_deleted INTEGER DEFAULT 0,
        FOREIGN KEY(dosya_id) REFERENCES DATA_TeminDosyasi(id) ON DELETE CASCADE,
        UNIQUE(document_id)
      );
    `)

    const existingRows = db.prepare(`SELECT * FROM DATA_TeminBelgeSnapshot ORDER BY id ASC`).all() as Array<
      Record<string, any>
    >

    const insertRow = db.prepare(`
      INSERT INTO DATA_TeminBelgeSnapshot_v54 (
        id,
        document_id,
        dosya_id,
        sablon_id,
        sablon_kodu,
        scope_type,
        scope_id,
        scope_key,
        title,
        veri_json,
        version,
        sablon_versiyon,
        is_locked,
        created_at,
        updated_at,
        created_by,
        updated_by,
        is_active,
        is_deleted
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)

    const seenDocIds = new Set<string>()
    const seenActiveScopeKeys = new Set<string>()

    for (const row of existingRows) {
      // Eski kayıtların firma sahipliği tahmin edilmez; var olan açık scope sütunları varsa korunur,
      // yoksa güvenli varsayılan ('general' / 'default') olarak taşınır.
      const scopeType =
        typeof row.scope_type === 'string' && row.scope_type.trim() !== ''
          ? row.scope_type.trim()
          : 'general'
      const scopeId =
        row.scope_id !== undefined && row.scope_id !== null && String(row.scope_id).trim() !== ''
          ? String(row.scope_id).trim()
          : null
      let scopeKey =
        typeof row.scope_key === 'string' && row.scope_key.trim() !== ''
          ? row.scope_key.trim()
          : 'default'

      const isDeleted = Number(row.is_deleted ?? 0) ? 1 : 0
      if (!isDeleted) {
        const tupleKey = `${row.dosya_id}::${row.sablon_kodu}::${scopeKey}`
        if (seenActiveScopeKeys.has(tupleKey)) {
          scopeKey = `${scopeKey}#legacy_${row.id}`
        }
        seenActiveScopeKeys.add(`${row.dosya_id}::${row.sablon_kodu}::${scopeKey}`)
      }

      let docId =
        typeof row.document_id === 'string' && row.document_id.trim() !== ''
          ? row.document_id.trim()
          : createDeterministicOrRandomDocId({
              dosyaId: Number(row.dosya_id || 0),
              sablonKodu: String(row.sablon_kodu || ''),
              scopeKey,
              rowId: Number(row.id || 0),
            })

      let collisionAttempt = 0
      while (seenDocIds.has(docId)) {
        collisionAttempt += 1
        docId = createDeterministicOrRandomDocId({
          dosyaId: Number(row.dosya_id || 0),
          sablonKodu: String(row.sablon_kodu || ''),
          scopeKey,
          rowId: Number(row.id || 0),
          salt: `collision:${row.id ?? 0}:${collisionAttempt}`,
        })
      }
      seenDocIds.add(docId)

      const veriJson =
        typeof row.veri_json === 'string' && row.veri_json.trim() !== ''
          ? row.veri_json
          : '{}'
      const version = Math.max(1, Number(row.version ?? 1) || 1)
      const isLocked = extractIsLockedFromJson(veriJson, row.is_locked)

      insertRow.run(
        row.id,
        docId,
        row.dosya_id,
        row.sablon_id ?? null,
        row.sablon_kodu,
        scopeType,
        scopeId,
        scopeKey,
        row.title ?? null,
        veriJson,
        version,
        row.sablon_versiyon ?? 1,
        isLocked,
        row.created_at ?? new Date().toISOString(),
        row.updated_at ?? new Date().toISOString(),
        row.created_by ?? null,
        row.updated_by ?? null,
        row.is_active ?? 1,
        isDeleted
      )
    }

    db.exec(`DROP TABLE DATA_TeminBelgeSnapshot;`)
    db.exec(`ALTER TABLE DATA_TeminBelgeSnapshot_v54 RENAME TO DATA_TeminBelgeSnapshot;`)
  } else {
    // Backfill: document_id boş kalan veya snapshot.locked ile senkron olmayan satırları onar
    const rowsToFix = db
      .prepare(
        `SELECT id, dosya_id, sablon_kodu, scope_key, document_id, veri_json, is_locked
         FROM DATA_TeminBelgeSnapshot
         WHERE document_id IS NULL OR document_id = '' OR is_locked IS NULL`
      )
      .all() as Array<Record<string, any>>

    if (rowsToFix.length > 0) {
      const existingDocRows = db
        .prepare(`SELECT document_id FROM DATA_TeminBelgeSnapshot WHERE document_id IS NOT NULL AND document_id != ''`)
        .all() as Array<{ document_id: string }>
      const seenDocIds = new Set(existingDocRows.map((x) => x.document_id))
      const upd = db.prepare(
        `UPDATE DATA_TeminBelgeSnapshot
         SET document_id = ?, is_locked = ?, version = COALESCE(version, 1)
         WHERE id = ?`
      )
      for (const r of rowsToFix) {
        let docId =
          typeof r.document_id === 'string' && r.document_id.trim() !== ''
            ? r.document_id.trim()
            : createDeterministicOrRandomDocId({
                dosyaId: Number(r.dosya_id || 0),
                sablonKodu: String(r.sablon_kodu || ''),
                scopeKey: String(r.scope_key || 'default'),
                rowId: Number(r.id || 0),
              })
        let collisionAttempt = 0
        while (seenDocIds.has(docId) && (!r.document_id || r.document_id.trim() === '')) {
          collisionAttempt += 1
          docId = createDeterministicOrRandomDocId({
            dosyaId: Number(r.dosya_id || 0),
            sablonKodu: String(r.sablon_kodu || ''),
            scopeKey: String(r.scope_key || 'default'),
            rowId: Number(r.id || 0),
            salt: `backfill:${r.id ?? 0}:${collisionAttempt}`,
          })
        }
        seenDocIds.add(docId)
        const isLocked = extractIsLockedFromJson(r.veri_json, r.is_locked)
        upd.run(docId, isLocked, r.id)
      }
    }
  }

  ensureDocumentInstanceSchemaObjects(db)
}
