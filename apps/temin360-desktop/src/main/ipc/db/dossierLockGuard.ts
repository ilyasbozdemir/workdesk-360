/**
 * Dossier Write-Lock Guard
 *
 * `DATA_TeminDosyasi.is_locked = 1` olan dosyaların kendisinde ve bağlı alt
 * tablolarda (kalemler, teklifler, firmalar, komisyon, snapshot, belgeler,
 * faturalar vb.) INSERT / UPDATE / DELETE işlemlerini engeller.
 *
 * Kilidi açma/kapatma işleminin (`SET is_locked = ..., lock_reason = ..., updated_at = ...`)
 * kendisine her zaman izin verilir.
 */

export interface LockCheckDbLike {
  prepare: (sql: string) => {
    get?: (...params: any[]) => any
    all?: (...params: any[]) => any[]
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    run?: (...params: any[]) => any
  }
}

const DOSSIER_FK_COLUMNS: Record<string, string> = {
  data_teminkalem: 'temin_dosya_id',
  data_teminfirma: 'temin_dosya_id',
  data_teminkalemteklif: 'temin_dosya_id',
  data_teminkomisyon: 'temin_dosya_id',
  data_ihtiyacraporu: 'temin_dosya_id',
  faturalar: 'temin_dosya_id',
  data_teminbelgesnapshot: 'dosya_id',
  data_teminbelge: 'dosya_id',
  data_teminbelgerevizyon: 'dosya_id',
  data_dosyasablonveri: 'dosya_id',
  data_dosyarevizyon: 'dosya_id'
}

const ALLOWED_LOCK_UPDATE_COLUMNS = new Set([
  'is_locked',
  'lock_reason',
  'updated_at'
])

function normalizeSql(sql: string): string {
  return sql.replace(/\s+/g, ' ').trim()
}

function isLockToggleUpdateOnDossier(normalizedSql: string): boolean {
  const setMatch = normalizedSql.match(/^UPDATE\s+["`\[]?DATA_TeminDosyasi["`\]]?\s+SET\s+(.+?)\s+WHERE\b/i)
  if (!setMatch) return false
  const setClause = setMatch[1]
  const assignments = setClause.split(',')
  if (assignments.length === 0) return false
  for (const assignment of assignments) {
    const colMatch = assignment.trim().match(/^["`\[]?([a-zA-Z0-9_]+)["`\]]?\s*=/)
    if (!colMatch) return false
    const colName = colMatch[1].toLowerCase()
    if (!ALLOWED_LOCK_UPDATE_COLUMNS.has(colName)) return false
  }
  return true
}

function extractNumericParamForColumn(
  normalizedSql: string,
  params: unknown[],
  columnName: string
): number | null {
  const colRegex = new RegExp(`\\b${columnName}\\s*=\\s*(\\?|\\d+)`, 'i')
  const match = normalizedSql.match(colRegex)
  if (!match || match.index === undefined) return null

  const token = match[1]
  if (token !== '?') {
    const num = Number(token)
    return Number.isInteger(num) && num > 0 ? num : null
  }

  // Kaçıncı `?` olduğunu bul
  const prefix = normalizedSql.slice(0, match.index + match[0].length - 1)
  const qCount = (prefix.match(/\?/g) || []).length
  const val = params[qCount]
  const num = Number(val)
  return Number.isInteger(num) && num > 0 ? num : null
}

function extractInsertDosyaId(
  normalizedSql: string,
  params: unknown[],
  fkColumn: string
): number | null {
  const insertMatch = normalizedSql.match(/^INSERT(?:\s+OR\s+\w+)?\s+INTO\s+\S+\s*\(([^)]+)\)\s*VALUES\s*\(([^)]+)\)/i)
  if (!insertMatch) return null

  const columns = insertMatch[1]
    .split(',')
    .map((c) => c.trim().replace(/^["`\[]|["`\]]$/g, '').toLowerCase())
  const colIdx = columns.indexOf(fkColumn.toLowerCase())
  if (colIdx < 0) return null

  const values = insertMatch[2].split(',').map((v) => v.trim())
  const rawVal = values[colIdx]
  if (!rawVal) return null

  if (rawVal === '?') {
    let qIdx = 0
    for (let i = 0; i < colIdx; i++) {
      if (values[i] === '?') qIdx++
    }
    const num = Number(params[qIdx])
    return Number.isInteger(num) && num > 0 ? num : null
  }

  const num = Number(rawVal)
  return Number.isInteger(num) && num > 0 ? num : null
}

function extractTargetDosyaId(
  normalizedSql: string,
  params: unknown[]
): number | null {
  const actionMatch = normalizedSql.match(
    /^(INSERT(?:\s+OR\s+\w+)?\s+INTO|UPDATE(?:\s+OR\s+\w+)?|DELETE\s+FROM)\s+["`\[]?([a-zA-Z0-9_]+)["`\]]?/i
  )
  if (!actionMatch) return null

  const action = actionMatch[1].toUpperCase()
  const tableLower = actionMatch[2].toLowerCase()

  if (tableLower === 'data_temindosyasi') {
    if (action.startsWith('INSERT')) return null
    if (action.startsWith('UPDATE') && isLockToggleUpdateOnDossier(normalizedSql)) {
      return null
    }
    const whereIdx = normalizedSql.search(/\bWHERE\b/i)
    if (whereIdx < 0) return null
    const whereSlice = normalizedSql.slice(whereIdx)
    const offsetQ = (normalizedSql.slice(0, whereIdx).match(/\?/g) || []).length
    return extractNumericParamForColumn(whereSlice, params.slice(offsetQ), 'id')
  }

  const fkColumn = DOSSIER_FK_COLUMNS[tableLower]
  if (!fkColumn) return null

  if (action.startsWith('INSERT')) {
    return extractInsertDosyaId(normalizedSql, params, fkColumn)
  }

  const whereIdx = normalizedSql.search(/\bWHERE\b/i)
  if (whereIdx < 0) return null
  const whereSlice = normalizedSql.slice(whereIdx)
  const offsetQ = (normalizedSql.slice(0, whereIdx).match(/\?/g) || []).length
  return extractNumericParamForColumn(whereSlice, params.slice(offsetQ), fkColumn)
}

/**
 * Sorgunun hedeflediği dosya kilitliyse (`is_locked = 1`) hata fırlatır.
 */
export function assertDossierNotLocked(
  db: LockCheckDbLike | null | undefined,
  sql: string,
  params: unknown[] = []
): void {
  if (!db || typeof sql !== 'string') return

  const normalized = normalizeSql(sql)
  if (!/^(INSERT|UPDATE|DELETE)\b/i.test(normalized)) return

  const dosyaId = extractTargetDosyaId(normalized, params)
  if (!dosyaId) return

  let row: { is_locked?: number; lock_reason?: string | null; temin_no?: string | null } | undefined
  try {
    const stmt = db.prepare(
      'SELECT is_locked, lock_reason, temin_no FROM DATA_TeminDosyasi WHERE id = ? LIMIT 1'
    )
    if (typeof stmt.get === 'function') {
      row = stmt.get(dosyaId)
    } else if (typeof stmt.all === 'function') {
      row = stmt.all(dosyaId)?.[0]
    }
  } catch {
    // Şema henüz hazır değilse (ilk kurulum / migration öncesi) yazmayı engelleme
    return
  }

  if (row && Number(row.is_locked) === 1) {
    const label = row.temin_no ? ` (${row.temin_no})` : ` (#${dosyaId})`
    const reason = row.lock_reason?.trim() ? ` Neden: ${row.lock_reason.trim()}.` : ''
    throw new Error(
      `[dossierLockGuard] Bu dosya${label} kilitli olduğu için veri değişikliği yapılamaz.${reason} Değişiklik yapmak için önce dosya kilidini açın.`
    )
  }
}
