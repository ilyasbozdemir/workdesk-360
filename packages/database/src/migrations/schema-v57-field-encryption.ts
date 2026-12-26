/**
 * @module v57FieldEncryption
 * @description Schema v57 migration:
 *  - Hassas alanların AES-256-GCM zarfıyla (`enc:v1:...`) saklanabilmesi için
 *    TANIM_Firma (`tc_kimlik_no`, `vergi_no`) ve TANIM_FirmaBankaHesabi (`iban`) üzerindeki
 *    düz metin uzunluk CHECK kısıtlarını güvenli tablo yeniden inşası ile zarf-uyumlu hale getirir.
 *  - Anahtarlı HMAC-SHA256 kör indeks kolonlarını (`vergi_no_bidx`, `tc_kimlik_no_bidx`, `iban_bidx`,
 *    `email_bidx`, `sicil_no_bidx`, `eposta_bidx`, `tedarikci_vkn_bidx`) ve benzersiz/arama indekslerini kurar.
 *  - Eski DATA_TeminBelge satırlarındaki `fileType` JSON bilgisini `sablon_kodu` kolonuna geri doldurur.
 *  - `encryptExistingDatabaseRecords`: Açık çalışma alanı anahtarıyla mevcut tüm L4/L3 düz metin kayıtları
 *    ve `sys_audit_logs` geçmişindeki hassas JSON alanlarını atomik olarak şifreler.
 */
import {
  GENESIS_HASH,
  calculateLogBlockHash,
  ensureAuditLogSchema,
  registerDefaultAuditTriggers
} from '../audit-trail'
import {
  SENSITIVE_TABLE_POLICIES,
  buildFieldScope,
  computeBlindIndex,
  decryptFieldValue,
  encryptFieldValue,
  getSensitiveTablePolicy,
  isEncryptedEnvelope
} from '../crypto'
import type { DerivedWorkspaceKeys } from '../crypto'
import { ensureFirmaSchemaObjects } from './schema-v53-firma-expansion'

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

function getTableColumns(db: any, tableName: string): Set<string> {
  try {
    const rows = db.prepare(`PRAGMA table_info("${tableName}")`).all() as Array<{ name: string }>
    return new Set(rows.map((r) => r.name))
  } catch {
    return new Set()
  }
}

function getTableSql(db: any, tableName: string): string {
  try {
    const row = db
      .prepare(`SELECT sql FROM sqlite_master WHERE type = 'table' AND name = ?`)
      .get(tableName) as { sql?: string } | undefined
    return row?.sql || ''
  } catch {
    return ''
  }
}

function addColumnIfMissing(db: any, tableName: string, colName: string, colType = 'TEXT'): void {
  if (!hasPhysicalTable(db, tableName)) return
  const cols = getTableColumns(db, tableName)
  if (!cols.has(colName)) {
    db.exec(`ALTER TABLE "${tableName}" ADD COLUMN "${colName}" ${colType} DEFAULT NULL;`)
  }
}

function needsTanimFirmaCheckUpgrade(db: any): boolean {
  if (!hasPhysicalTable(db, 'TANIM_Firma')) return false
  const sql = getTableSql(db, 'TANIM_Firma')
  if (!sql) return false
  // Eski CHECK kısıtı 'length(tc_kimlik_no) = 11' içeriyor ama 'enc:v1:%' içermiyorsa yeniden inşa gerekir
  return (
    (sql.includes('length(tc_kimlik_no)') || sql.includes('length(vergi_no)')) &&
    !sql.includes('enc:v1:%')
  )
}

function needsFirmaBankaCheckUpgrade(db: any): boolean {
  if (!hasPhysicalTable(db, 'TANIM_FirmaBankaHesabi')) return false
  const sql = getTableSql(db, 'TANIM_FirmaBankaHesabi')
  if (!sql) return false
  return sql.includes('length(iban)') && !sql.includes('enc:v1:%')
}

function captureAndDropReferencingTriggers(db: any, tableName: string): Array<{ name: string; sql: string }> {
  const rows = db
    .prepare(
      `SELECT name, sql FROM sqlite_master WHERE type = 'trigger' AND sql IS NOT NULL AND tbl_name != ? AND LOWER(sql) LIKE LOWER(?)`
    )
    .all(tableName, `%${tableName}%`) as Array<{ name: string; sql: string }>
  const lowerTarget = tableName.toLowerCase()
  const filtered = rows.filter((r) => new RegExp(`\\b${lowerTarget}\\b`, 'i').test(r.sql))
  for (const trg of filtered) {
    db.exec(`DROP TRIGGER IF EXISTS "${trg.name}";`)
  }
  return filtered
}

function restoreTriggers(db: any, triggers: Array<{ name: string; sql: string }>): void {
  for (const trg of triggers) {
    db.exec(trg.sql)
  }
}

function rebuildTanimFirmaForEnvelopeCheck(db: any): void {
  db.exec(`DROP VIEW IF EXISTS VIEW_TeminFirma_Uyumluluk;`)
  db.exec(`DROP TRIGGER IF EXISTS trg_tanim_firma_updated_at;`)
  const savedTriggers = captureAndDropReferencingTriggers(db, 'TANIM_Firma')
  db.exec(`DROP TABLE IF EXISTS TANIM_Firma_v57;`)

  db.exec(`
    CREATE TABLE TANIM_Firma_v57 (
      "id" INTEGER PRIMARY KEY AUTOINCREMENT,
      "eski_id" TEXT,
      "firma_kodu" TEXT,
      "firma_tipi" TEXT NOT NULL DEFAULT 'TUZEL',
      "unvan" TEXT NOT NULL,
      "ilgili_adi" TEXT,
      "uyrugu" TEXT,
      "istigal_konusu" TEXT,
      "sirket_turu" TEXT,
      "mersis_no" TEXT,
      "ticaret_sicil_no" TEXT,
      "oda_sicil_no" TEXT,
      "kep_adresi" TEXT,
      "imza_yetkilisi" TEXT,
      "imza_sirkuleri_bitis_tarihi" TEXT,
      "adres" TEXT,
      "ilce" TEXT,
      "posta_kodu" TEXT,
      "il" TEXT,
      "telefon" TEXT,
      "faks" TEXT,
      "email" TEXT,
      "web_adresi" TEXT,
      "banka_adi" TEXT,
      "sube_kodu_adi" TEXT,
      "hesap_no" TEXT,
      "iban" TEXT,
      "e_fatura_mukellefi_mi" INTEGER NOT NULL DEFAULT 0,
      "tc_kimlik_no" TEXT,
      "tc_kimlik_no_bidx" TEXT,
      "dogum_tarihi" TEXT,
      "vergi_dairesi" TEXT,
      "vergi_no" TEXT,
      "vergi_no_bidx" TEXT,
      "iban_bidx" TEXT,
      "aktif_mi" INTEGER NOT NULL DEFAULT 1,
      "deneyim_skoru" INTEGER DEFAULT 0,
      "kalite_skoru" INTEGER DEFAULT 0,
      "odeme_disiplini" INTEGER DEFAULT 1,
      "kara_liste" INTEGER DEFAULT 0,
      "kara_liste_neden" TEXT,
      "son_iletisim_tarihi" TEXT,
      "sorumlu_personel_id" INTEGER,
      "created_at" DATETIME DEFAULT CURRENT_TIMESTAMP,
      "updated_at" DATETIME DEFAULT CURRENT_TIMESTAMP,
      CHECK(firma_tipi IN ('GERCEK', 'TUZEL')),
      CHECK(tc_kimlik_no IS NULL OR tc_kimlik_no LIKE 'enc:v1:%' OR length(tc_kimlik_no) = 11),
      CHECK(vergi_no IS NULL OR vergi_no LIKE 'enc:v1:%' OR length(vergi_no) IN (10, 11)),
      CHECK(deneyim_skoru IS NULL OR (deneyim_skoru >= 0 AND deneyim_skoru <= 5)),
      CHECK(kalite_skoru IS NULL OR (kalite_skoru >= 0 AND kalite_skoru <= 5)),
      CHECK(aktif_mi IN (0, 1)),
      CHECK(kara_liste IS NULL OR kara_liste IN (0, 1)),
      CHECK(odeme_disiplini IS NULL OR odeme_disiplini IN (0, 1)),
      CHECK(e_fatura_mukellefi_mi IN (0, 1)),
      FOREIGN KEY(sorumlu_personel_id) REFERENCES TANIM_Personel(id) ON DELETE SET NULL
    );
  `)

  const oldCols = getTableColumns(db, 'TANIM_Firma')
  const newCols = getTableColumns(db, 'TANIM_Firma_v57')
  const sharedCols = Array.from(newCols).filter((c) => oldCols.has(c))
  const quotedCols = sharedCols.map((c) => `"${c}"`).join(', ')

  db.exec(`
    INSERT INTO TANIM_Firma_v57 (${quotedCols})
    SELECT ${quotedCols} FROM TANIM_Firma;
    DROP TABLE TANIM_Firma;
    ALTER TABLE TANIM_Firma_v57 RENAME TO TANIM_Firma;
  `)
  restoreTriggers(db, savedTriggers)
}

function rebuildFirmaBankaHesabiForEnvelopeCheck(db: any): void {
  db.exec(`DROP TRIGGER IF EXISTS trg_tanim_firma_banka_updated_at;`)
  const savedTriggers = captureAndDropReferencingTriggers(db, 'TANIM_FirmaBankaHesabi')
  db.exec(`DROP TABLE IF EXISTS TANIM_FirmaBankaHesabi_v57;`)

  db.exec(`
    CREATE TABLE TANIM_FirmaBankaHesabi_v57 (
      "id" INTEGER PRIMARY KEY AUTOINCREMENT,
      "firma_id" INTEGER NOT NULL,
      "banka_adi" TEXT NOT NULL,
      "sube_kodu_adi" TEXT,
      "hesap_no" TEXT,
      "iban" TEXT NOT NULL,
      "iban_bidx" TEXT,
      "para_birimi" TEXT NOT NULL DEFAULT 'TRY',
      "hesap_sahibi" TEXT,
      "varsayilan_mi" INTEGER NOT NULL DEFAULT 0,
      "notlar" TEXT,
      "aktif_mi" INTEGER NOT NULL DEFAULT 1,
      "created_at" DATETIME DEFAULT CURRENT_TIMESTAMP,
      "updated_at" DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(firma_id) REFERENCES TANIM_Firma(id) ON DELETE CASCADE,
      UNIQUE(firma_id, iban),
      CHECK(iban LIKE 'enc:v1:%' OR (length(iban) = 26 AND substr(iban, 1, 2) = 'TR')),
      CHECK(varsayilan_mi IN (0, 1)),
      CHECK(aktif_mi IN (0, 1))
    );
  `)

  const oldCols = getTableColumns(db, 'TANIM_FirmaBankaHesabi')
  const newCols = getTableColumns(db, 'TANIM_FirmaBankaHesabi_v57')
  const sharedCols = Array.from(newCols).filter((c) => oldCols.has(c))
  const quotedCols = sharedCols.map((c) => `"${c}"`).join(', ')

  db.exec(`
    INSERT INTO TANIM_FirmaBankaHesabi_v57 (${quotedCols})
    SELECT ${quotedCols} FROM TANIM_FirmaBankaHesabi;
    DROP TABLE TANIM_FirmaBankaHesabi;
    ALTER TABLE TANIM_FirmaBankaHesabi_v57 RENAME TO TANIM_FirmaBankaHesabi;
  `)
  restoreTriggers(db, savedTriggers)
}

/**
 * Hem taze kurulumlarda (`initializeDatabase`) hem de `v57` göçü ve `schemaIntegrity`
 * sırasında kör indeks kolonlarını ve benzersiz indeksleri idempotent olarak garanti eder.
 */
export function ensureFieldEncryptionSchemaObjects(db: any): void {
  addColumnIfMissing(db, 'TANIM_Firma', 'vergi_no_bidx', 'TEXT')
  addColumnIfMissing(db, 'TANIM_Firma', 'tc_kimlik_no_bidx', 'TEXT')
  addColumnIfMissing(db, 'TANIM_Firma', 'iban_bidx', 'TEXT')
  addColumnIfMissing(db, 'TANIM_FirmaBankaHesabi', 'iban_bidx', 'TEXT')
  addColumnIfMissing(db, 'TANIM_FirmaKisi', 'email_bidx', 'TEXT')
  addColumnIfMissing(db, 'TANIM_Personel', 'sicil_no_bidx', 'TEXT')
  addColumnIfMissing(db, 'TANIM_Personel', 'eposta_bidx', 'TEXT')
  addColumnIfMissing(db, 'faturalar', 'tedarikci_vkn_bidx', 'TEXT')

  if (hasPhysicalTable(db, 'TANIM_Firma')) {
    db.exec(`
      CREATE UNIQUE INDEX IF NOT EXISTS ux_tanim_firma_vergi_no_bidx
        ON TANIM_Firma(vergi_no_bidx) WHERE vergi_no_bidx IS NOT NULL;
      CREATE UNIQUE INDEX IF NOT EXISTS ux_tanim_firma_tc_kimlik_no_bidx
        ON TANIM_Firma(tc_kimlik_no_bidx) WHERE tc_kimlik_no_bidx IS NOT NULL;
      CREATE INDEX IF NOT EXISTS idx_tanim_firma_iban_bidx
        ON TANIM_Firma(iban_bidx) WHERE iban_bidx IS NOT NULL;
    `)
  }

  if (hasPhysicalTable(db, 'TANIM_FirmaBankaHesabi')) {
    db.exec(`
      CREATE UNIQUE INDEX IF NOT EXISTS ux_firma_banka_iban_bidx
        ON TANIM_FirmaBankaHesabi(firma_id, iban_bidx) WHERE iban_bidx IS NOT NULL;
    `)
  }

  if (hasPhysicalTable(db, 'TANIM_FirmaKisi')) {
    db.exec(`
      CREATE INDEX IF NOT EXISTS idx_firma_kisi_email_bidx
        ON TANIM_FirmaKisi(email_bidx) WHERE email_bidx IS NOT NULL;
    `)
  }

  if (hasPhysicalTable(db, 'TANIM_Personel')) {
    db.exec(`
      CREATE INDEX IF NOT EXISTS idx_personel_sicil_no_bidx
        ON TANIM_Personel(sicil_no_bidx) WHERE sicil_no_bidx IS NOT NULL;
      CREATE INDEX IF NOT EXISTS idx_personel_eposta_bidx
        ON TANIM_Personel(eposta_bidx) WHERE eposta_bidx IS NOT NULL;
    `)
  }

  if (hasPhysicalTable(db, 'faturalar')) {
    db.exec(`
      DROP INDEX IF EXISTS idx_faturalar_active_unique;
      CREATE UNIQUE INDEX IF NOT EXISTS idx_faturalar_active_unique
        ON faturalar(tedarikci_vkn, fatura_yili, fatura_no_normalize)
        WHERE durum = 'AKTIF' AND tedarikci_vkn NOT LIKE 'enc:v1:%';
      CREATE UNIQUE INDEX IF NOT EXISTS idx_faturalar_active_bidx_unique
        ON faturalar(tedarikci_vkn_bidx, fatura_yili, fatura_no_normalize)
        WHERE durum = 'AKTIF' AND tedarikci_vkn_bidx IS NOT NULL;
      CREATE INDEX IF NOT EXISTS idx_faturalar_similar_bidx_lookup
        ON faturalar(tedarikci_vkn_bidx, fatura_tarihi, genel_toplam)
        WHERE durum = 'AKTIF' AND tedarikci_vkn_bidx IS NOT NULL;
    `)
  }
}

/**
 * v57 şema göçünü mevcut bir veritabanında (transaction içinde, foreign_keys=OFF iken)
 * veri kaybı olmadan ve idempotent şekilde uygular.
 */
export function runV57FieldEncryptionMigration(db: any, _fileLabel = ''): void {
  if (needsTanimFirmaCheckUpgrade(db)) {
    rebuildTanimFirmaForEnvelopeCheck(db)
  }
  if (needsFirmaBankaCheckUpgrade(db)) {
    rebuildFirmaBankaHesabiForEnvelopeCheck(db)
  }

  // Eski DATA_TeminBelge fatura/irsaliye satırlarında sablon_kodu boş kalmışsa veri_json şifrelenmeden önce doldur
  if (hasPhysicalTable(db, 'DATA_TeminBelge')) {
    const belgeCols = getTableColumns(db, 'DATA_TeminBelge')
    if (belgeCols.has('sablon_kodu') && belgeCols.has('veri_json')) {
      try {
        const legacyRows = db
          .prepare(
            `SELECT id, veri_json FROM DATA_TeminBelge
             WHERE (sablon_kodu IS NULL OR TRIM(sablon_kodu) = '')
               AND veri_json IS NOT NULL
               AND veri_json NOT LIKE 'enc:v1:%'
               AND veri_json LIKE '%"fileType"%'`
          )
          .all() as Array<{ id: number; veri_json: string }>
        if (legacyRows.length > 0) {
          const upd = db.prepare(`UPDATE DATA_TeminBelge SET sablon_kodu = ? WHERE id = ?`)
          for (const r of legacyRows) {
            try {
              const parsed = JSON.parse(r.veri_json)
              if (parsed?.fileType === 'fatura' || parsed?.fileType === 'irsaliye') {
                upd.run(parsed.fileType, r.id)
              }
            } catch {
              // ignore malformed json
            }
          }
        }
      } catch {
        // ignore optional backfill warning
      }
    }
  }

  ensureFirmaSchemaObjects(db)
  ensureFieldEncryptionSchemaObjects(db)
}

function scrubAuditJsonValues(
  rawJson: string | null | undefined,
  tableName: string,
  keys: DerivedWorkspaceKeys
): { json: string | null; changed: boolean } {
  if (!rawJson || typeof rawJson !== 'string') return { json: rawJson ?? null, changed: false }
  const policy = getSensitiveTablePolicy(tableName)
  if (!policy) return { json: rawJson, changed: false }

  try {
    const parsed = JSON.parse(rawJson)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { json: rawJson, changed: false }
    }
    let changed = false
    const encryptedSet = new Map<string, string>()
    for (const c of policy.encryptedColumns) {
      encryptedSet.set(c.toLowerCase(), c)
    }

    const updatedObj: Record<string, unknown> = { ...(parsed as Record<string, unknown>) }
    for (const [k, v] of Object.entries(updatedObj)) {
      const canonical = encryptedSet.get(k.toLowerCase())
      if (canonical && typeof v === 'string' && v.length > 0 && !isEncryptedEnvelope(v)) {
        updatedObj[k] = encryptFieldValue(v, keys, buildFieldScope(policy.tableName, canonical))
        changed = true
      }
    }
    return {
      json: changed ? JSON.stringify(updatedObj) : rawJson,
      changed
    }
  } catch {
    return { json: rawJson, changed: false }
  }
}

export interface EncryptDatabaseSummary {
  encryptedRows: number
  encryptedCells: number
  computedBlindIndexes: number
  resealedAuditRows: number
}

/**
 * Veritabanındaki tüm mevcut düz metin L4/L3 alanları, JSON snapshot'larını ve
 * `sys_audit_logs` geçmişindeki hassas değerleri çalışma alanı anahtarıyla atomik olarak şifreler.
 * Zaten şifreli olan hücrelere dokunmaz (tamamen idempotent).
 */
export function encryptExistingDatabaseRecords(
  db: any,
  keys: DerivedWorkspaceKeys,
  options?: { runVacuum?: boolean; appName?: string }
): EncryptDatabaseSummary {
  ensureFieldEncryptionSchemaObjects(db)
  try {
    db.pragma('secure_delete = ON')
  } catch {
    // node:sqlite fallback
  }

  let encryptedRows = 0
  let encryptedCells = 0
  let computedBlindIndexes = 0
  let resealedAuditRows = 0

  const runBatch = (): void => {
    for (const policy of SENSITIVE_TABLE_POLICIES) {
      if (!hasPhysicalTable(db, policy.tableName)) continue
      const existingCols = getTableColumns(db, policy.tableName)
      if (!existingCols.has('id')) continue

      const targetEncCols = policy.encryptedColumns.filter((c) => existingCols.has(c))
      const targetBlindSpecs = (policy.blindIndexes || []).filter(
        (b) => existingCols.has(b.sourceColumn) && existingCols.has(b.indexColumn)
      )
      if (targetEncCols.length === 0 && targetBlindSpecs.length === 0) continue

      const selectColSet = new Set<string>(['id', ...targetEncCols])
      for (const b of targetBlindSpecs) {
        selectColSet.add(b.sourceColumn)
        selectColSet.add(b.indexColumn)
      }
      const selectColsSql = Array.from(selectColSet)
        .map((c) => `"${c}"`)
        .join(', ')

      const rows = db
        .prepare(`SELECT ${selectColsSql} FROM "${policy.tableName}"`)
        .all() as Array<Record<string, unknown>>

      for (const row of rows) {
        const updates: string[] = []
        const updateParams: unknown[] = []
        let rowTouched = false

        for (const b of targetBlindSpecs) {
          const rawSource = row[b.sourceColumn]
          const plainVal =
            typeof rawSource === 'string' && isEncryptedEnvelope(rawSource)
              ? decryptFieldValue(rawSource, keys, { strict: false })
              : rawSource
          const expectedBidx = computeBlindIndex(plainVal, keys, b.domain)
          const currentBidx = row[b.indexColumn] ?? null
          if (expectedBidx !== currentBidx) {
            updates.push(`"${b.indexColumn}" = ?`)
            updateParams.push(expectedBidx)
            computedBlindIndexes++
            rowTouched = true
          }
        }

        for (const col of targetEncCols) {
          const val = row[col]
          if (typeof val === 'string' && val.length > 0 && !isEncryptedEnvelope(val)) {
            const encrypted = encryptFieldValue(
              val,
              keys,
              buildFieldScope(policy.tableName, col)
            )
            updates.push(`"${col}" = ?`)
            updateParams.push(encrypted)
            encryptedCells++
            rowTouched = true
          }
        }

        if (rowTouched && updates.length > 0) {
          updateParams.push(row.id)
          db.prepare(
            `UPDATE "${policy.tableName}" SET ${updates.join(', ')} WHERE "id" = ?`
          ).run(...updateParams)
          encryptedRows++
        }
      }
    }

    // sys_audit_logs üzerinde yukarıdaki UPDATE'lerden veya geçmişten kalan düz metin JSON alanlarını
    // şifrele ve blokzincir hash zincirini GENESIS'ten itibaren deterministik olarak yeniden mühürle
    if (hasPhysicalTable(db, 'sys_audit_logs')) {
      ensureAuditLogSchema(db)
      const allLogs = db
        .prepare(
          `SELECT id, table_name, operation_type, record_id, old_values, new_values, timestamp, mac_hash, prev_hash, current_hash
           FROM sys_audit_logs
           ORDER BY id ASC`
        )
        .all() as Array<{
        id: number
        table_name: string
        operation_type: string
        record_id: number
        old_values: string | null
        new_values: string | null
        timestamp: string
        mac_hash: string | null
        prev_hash: string | null
        current_hash: string | null
      }>

      let needsChainRebuild = false
      const preparedBlocks: Array<{
        id: number
        table_name: string
        operation_type: string
        record_id: number
        old_values: string | null
        new_values: string | null
        timestamp: string
        mac_hash: string | null
      }> = []

      for (const log of allLogs) {
        const oldScrub = scrubAuditJsonValues(log.old_values, log.table_name, keys)
        const newScrub = scrubAuditJsonValues(log.new_values, log.table_name, keys)
        if (oldScrub.changed || newScrub.changed || log.current_hash === null) {
          needsChainRebuild = true
        }
        preparedBlocks.push({
          id: log.id,
          table_name: log.table_name,
          operation_type: log.operation_type,
          record_id: log.record_id,
          old_values: oldScrub.json,
          new_values: newScrub.json,
          timestamp: log.timestamp,
          mac_hash: log.mac_hash
        })
      }

      if (needsChainRebuild && preparedBlocks.length > 0) {
        db.exec(`DROP TRIGGER IF EXISTS trg_prevent_audit_update;`)
        try {
          const updLog = db.prepare(
            `UPDATE sys_audit_logs
             SET old_values = ?, new_values = ?, prev_hash = ?, current_hash = ?
             WHERE id = ?`
          )
          let prevHash = GENESIS_HASH
          for (const b of preparedBlocks) {
            const currentHash = calculateLogBlockHash({
              id: b.id,
              tableName: b.table_name,
              opType: b.operation_type,
              recId: b.record_id,
              oldVal: b.old_values,
              newVal: b.new_values,
              time: b.timestamp,
              mac: b.mac_hash,
              prevHash
            })
            updLog.run(b.old_values, b.new_values, prevHash, currentHash, b.id)
            prevHash = currentHash
            resealedAuditRows++
          }
        } finally {
          ensureAuditLogSchema(db)
        }
      }
    }
  }

  // Geçici olarak audit trigger'larını sustur ki toplu şifreleme işlemi gereksiz binlerce yeni audit satırı üretmesin,
  // ardından trigger'ları eksiksiz geri kur.
  const trackedAuditTables = ['DATA_TeminFirma', 'DATA_TeminDosyasi', 'DATA_TeminKalem', 'DATA_TeminKalemTeklif']
  for (const t of trackedAuditTables) {
    try {
      db.exec(`
        DROP TRIGGER IF EXISTS trg_audit_${t}_insert;
        DROP TRIGGER IF EXISTS trg_audit_${t}_update;
        DROP TRIGGER IF EXISTS trg_audit_${t}_delete;
      `)
    } catch {}
  }

  try {
    if (typeof db.transaction === 'function') {
      db.transaction(runBatch)()
    } else {
      db.exec('BEGIN IMMEDIATE;')
      try {
        runBatch()
        db.exec('COMMIT;')
      } catch (err) {
        db.exec('ROLLBACK;')
        throw err
      }
    }
  } finally {
    try {
      registerDefaultAuditTriggers(db, options?.appName || 'temin360-desktop')
    } catch {}
  }

  if (options?.runVacuum && (encryptedCells > 0 || resealedAuditRows > 0)) {
    try {
      db.pragma('wal_checkpoint(TRUNCATE)')
      db.exec('VACUUM;')
    } catch {
      // ignore vacuum warning if inside active statement
    }
  }

  return {
    encryptedRows,
    encryptedCells,
    computedBlindIndexes,
    resealedAuditRows
  }
}
