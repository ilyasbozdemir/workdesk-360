import { computeBlindIndex } from './blindIndex'
import {
  buildFieldScope,
  decryptFieldValue,
  encryptFieldValue,
  isEncryptedEnvelope
} from './fieldCryptoCodec'
import {
  getBlindIndexSpec,
  getCanonicalColumnName,
  getSensitiveTablePolicy
} from './sensitiveFieldsRegistry'
import type { BlindIndexColumnSpec, SensitiveTablePolicy } from './sensitiveFieldsRegistry'
import type { DerivedWorkspaceKeys } from './types'

export interface TransformedSqlStatement {
  sql: string
  params: unknown[]
}

function unquoteIdentifier(raw: string): string {
  const trimmed = raw.trim()
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith('`') && trimmed.endsWith('`')) ||
    (trimmed.startsWith('[') && trimmed.endsWith(']'))
  ) {
    return trimmed.slice(1, -1).trim()
  }
  return trimmed
}

/**
 * Parantez derinliğini ve SQL tek/çift tırnak kaçışlarını dikkate alarak
 * virgülle ayrılmış SQL ifade listesini böler.
 */
function splitSqlTopLevelCommaList(segment: string): string[] {
  const items: string[] = []
  let depth = 0
  let inSingle = false
  let inDouble = false
  let start = 0

  for (let i = 0; i < segment.length; i++) {
    const ch = segment[i]!
    if (inSingle) {
      if (ch === "'") {
        if (segment[i + 1] === "'") {
          i++
        } else {
          inSingle = false
        }
      }
      continue
    }
    if (inDouble) {
      if (ch === '"') {
        if (segment[i + 1] === '"') {
          i++
        } else {
          inDouble = false
        }
      }
      continue
    }
    if (ch === "'") {
      inSingle = true
      continue
    }
    if (ch === '"') {
      inDouble = true
      continue
    }
    if (ch === '(') {
      depth++
      continue
    }
    if (ch === ')') {
      depth = Math.max(0, depth - 1)
      continue
    }
    if (ch === ',' && depth === 0) {
      items.push(segment.slice(start, i))
      start = i + 1
    }
  }
  const tail = segment.slice(start)
  if (tail.trim().length > 0) {
    items.push(tail)
  }
  return items
}

/**
 * Bir SQL metin dilimi içindeki tırnak dışı `?` yer tutucu sayısını hesaplar.
 */
function countPlaceholders(sqlChunk: string): number {
  let count = 0
  let inSingle = false
  let inDouble = false
  for (let i = 0; i < sqlChunk.length; i++) {
    const ch = sqlChunk[i]!
    if (inSingle) {
      if (ch === "'") {
        if (sqlChunk[i + 1] === "'") i++
        else inSingle = false
      }
      continue
    }
    if (inDouble) {
      if (ch === '"') {
        if (sqlChunk[i + 1] === '"') i++
        else inDouble = false
      }
      continue
    }
    if (ch === "'") {
      inSingle = true
      continue
    }
    if (ch === '"') {
      inDouble = true
      continue
    }
    if (ch === '?') {
      count++
    }
  }
  return count
}

/**
 * `openIdx` konumundaki `(` karakterine karşılık gelen kapanış `)` indeksini bulur.
 */
function findMatchingParen(sql: string, openIdx: number): number {
  let depth = 0
  let inSingle = false
  let inDouble = false
  for (let i = openIdx; i < sql.length; i++) {
    const ch = sql[i]!
    if (inSingle) {
      if (ch === "'") {
        if (sql[i + 1] === "'") i++
        else inSingle = false
      }
      continue
    }
    if (inDouble) {
      if (ch === '"') {
        if (sql[i + 1] === '"') i++
        else inDouble = false
      }
      continue
    }
    if (ch === "'") {
      inSingle = true
      continue
    }
    if (ch === '"') {
      inDouble = true
      continue
    }
    if (ch === '(') depth++
    else if (ch === ')') {
      depth--
      if (depth === 0) return i
    }
  }
  return -1
}

function toEncryptedParam(
  rawParam: unknown,
  keys: DerivedWorkspaceKeys,
  tableName: string,
  canonicalCol: string
): unknown {
  if (rawParam === null || rawParam === undefined) return rawParam
  if (typeof rawParam === 'string') {
    return encryptFieldValue(rawParam, keys, buildFieldScope(tableName, canonicalCol))
  }
  if (typeof rawParam === 'number' || typeof rawParam === 'boolean') {
    return encryptFieldValue(String(rawParam), keys, buildFieldScope(tableName, canonicalCol))
  }
  return rawParam
}

function extractPlainForIndex(rawParam: unknown, keys: DerivedWorkspaceKeys): unknown {
  if (typeof rawParam === 'string' && isEncryptedEnvelope(rawParam)) {
    return decryptFieldValue(rawParam, keys, { strict: false })
  }
  return rawParam
}

/**
 * `WHERE` koşullarındaki kör indeksli alan karşılaştırmalarını (`vergi_no = ?`,
 * `TRIM(COALESCE(vergi_no, '')) = ?`, `tedarikci_vkn = ?`, `tc_kimlik_no = ?`, `iban = ?`, `sicil_no = ?`)
 * şeffaf biçimde `<indexColumn> = ?` + `HMAC-SHA256` parametresine dönüştürür.
 */
function transformWherePredicates(
  whereSql: string,
  whereParams: unknown[],
  policy: SensitiveTablePolicy,
  keys: DerivedWorkspaceKeys
): { sql: string; params: unknown[] } {
  const blindSpecs = policy.blindIndexes
  if (!blindSpecs || blindSpecs.length === 0 || whereParams.length === 0) {
    return { sql: whereSql, params: whereParams }
  }

  const specByColLower = new Map<string, BlindIndexColumnSpec>()
  for (const b of blindSpecs) {
    specByColLower.set(b.sourceColumn.toLowerCase(), b)
  }

  // Tüm `?` pozisyonlarını bul
  const qPositions: number[] = []
  let inSingle = false
  let inDouble = false
  for (let i = 0; i < whereSql.length; i++) {
    const ch = whereSql[i]!
    if (inSingle) {
      if (ch === "'") {
        if (whereSql[i + 1] === "'") i++
        else inSingle = false
      }
      continue
    }
    if (inDouble) {
      if (ch === '"') {
        if (whereSql[i + 1] === '"') i++
        else inDouble = false
      }
      continue
    }
    if (ch === "'") inSingle = true
    else if (ch === '"') inDouble = true
    else if (ch === '?') qPositions.push(i)
  }

  if (qPositions.length !== whereParams.length) {
    return { sql: whereSql, params: whereParams }
  }

  const nextParams = [...whereParams]
  // Sondan başa doğru SQL string değişimleri uygula ki önceki `?` indeksleri kaymasın
  let rewrittenSql = whereSql

  // Desen 1: TRIM(COALESCE(col, '')) = ? veya TRIM(col) = ? veya (alias.)?col = TRIM(?) / ?
  const predicateRegex =
    /(?:TRIM\s*\(\s*COALESCE\s*\(\s*(?:[A-Za-z_][A-Za-z0-9_]*\.)?"?([A-Za-z_][A-Za-z0-9_]*)"?\s*,\s*''\s*\)\s*\)|TRIM\s*\(\s*(?:[A-Za-z_][A-Za-z0-9_]*\.)?"?([A-Za-z_][A-Za-z0-9_]*)"?\s*\)|([A-Za-z_][A-Za-z0-9_]*\.)?"?([A-Za-z_][A-Za-z0-9_]*)"?)\s*(=)\s*(?:TRIM\s*\(\s*\?\s*\)|\?)/gi

  const replacements: Array<{
    start: number
    end: number
    qIndexInWhere: number
    replacementSql: string
    spec: BlindIndexColumnSpec
  }> = []

  let match: RegExpExecArray | null
  while ((match = predicateRegex.exec(whereSql)) !== null) {
    const colRaw = match[1] || match[2] || match[4]
    const aliasPrefix = match[3] || ''
    if (!colRaw) continue
    const spec = specByColLower.get(colRaw.toLowerCase())
    if (!spec) continue

    const matchStart = match.index
    const matchEnd = match.index + match[0].length
    // Bu eşleşme içindeki `?` hangi parametre indeksine denk geliyor?
    const qPosInMatch = whereSql.lastIndexOf('?', matchEnd - 1)
    if (qPosInMatch < matchStart) continue
    const paramIdx = qPositions.indexOf(qPosInMatch)
    if (paramIdx === -1) continue

    replacements.push({
      start: matchStart,
      end: matchEnd,
      qIndexInWhere: paramIdx,
      replacementSql: `${aliasPrefix}"${spec.indexColumn}" = ?`,
      spec
    })
  }

  // Ayrıca `TRIM(COALESCE(vergi_no, '')) != ''` gibi yan kontrolleri `vergi_no_bidx IS NOT NULL` yap
  for (let i = replacements.length - 1; i >= 0; i--) {
    const r = replacements[i]!
    const plainVal = extractPlainForIndex(nextParams[r.qIndexInWhere], keys)
    nextParams[r.qIndexInWhere] = computeBlindIndex(plainVal, keys, r.spec.domain)
    rewrittenSql =
      rewrittenSql.slice(0, r.start) + r.replacementSql + rewrittenSql.slice(r.end)
  }

  for (const b of blindSpecs) {
    const nonEmptyRe = new RegExp(
      `TRIM\\s*\\(\\s*COALESCE\\s*\\(\\s*(?:[A-Za-z_][A-Za-z0-9_]*\\.)?"?${b.sourceColumn}"?\\s*,\\s*''\\s*\\)\\s*\\)\\s*!=\\s*''`,
      'gi'
    )
    rewrittenSql = rewrittenSql.replace(nonEmptyRe, `"${b.indexColumn}" IS NOT NULL`)
  }

  return { sql: rewrittenSql, params: nextParams }
}

function transformInsertStatement(
  sql: string,
  params: unknown[],
  keys: DerivedWorkspaceKeys
): TransformedSqlStatement {
  const headMatch = sql.match(
    /^(\s*INSERT(?:\s+OR\s+(?:REPLACE|IGNORE|ABORT|ROLLBACK|FAIL))?\s+INTO\s+)(?:"([^"]+)"|`([^`]+)`|\[([^\]]+)\]|([A-Za-z_][A-Za-z0-9_]*))\s*\(/i
  )
  if (!headMatch) return { sql, params }

  const tableName = headMatch[2] || headMatch[3] || headMatch[4] || headMatch[5] || ''
  const policy = getSensitiveTablePolicy(tableName)
  if (!policy) return { sql, params }

  const colsOpenIdx = headMatch[0].length - 1
  const colsCloseIdx = findMatchingParen(sql, colsOpenIdx)
  if (colsCloseIdx === -1) return { sql, params }

  const rawColItems = splitSqlTopLevelCommaList(sql.slice(colsOpenIdx + 1, colsCloseIdx))
  const colNames = rawColItems.map(unquoteIdentifier)
  const existingColsLower = new Set(colNames.map((c) => c.toLowerCase()))

  // VALUES anahtar kelimesini bul
  const afterCols = sql.slice(colsCloseIdx + 1)
  const valuesKeywordMatch = afterCols.match(/^\s*VALUES\s*\(/i)
  if (!valuesKeywordMatch) {
    // INSERT INTO ... SELECT ... deseni
    return { sql, params }
  }

  let cursor = colsCloseIdx + 1 + valuesKeywordMatch[0].length - 1 // ilk '(' indeksi
  const tupleSpans: Array<{ open: number; close: number }> = []

  while (cursor < sql.length) {
    if (sql[cursor] === '(') {
      const closeIdx = findMatchingParen(sql, cursor)
      if (closeIdx === -1) return { sql, params }
      tupleSpans.push({ open: cursor, close: closeIdx })
      cursor = closeIdx + 1
      while (cursor < sql.length && /\s/.test(sql[cursor]!)) cursor++
      if (sql[cursor] === ',') {
        cursor++
        while (cursor < sql.length && /\s/.test(sql[cursor]!)) cursor++
        continue
      }
      break
    } else {
      break
    }
  }

  if (tupleSpans.length === 0) return { sql, params }

  // Eklenecek eksik kör indeks kolonlarını belirle
  const missingBlindSpecs: Array<{ colIndex: number; spec: BlindIndexColumnSpec }> = []
  for (let cIdx = 0; cIdx < colNames.length; cIdx++) {
    const bSpec = getBlindIndexSpec(policy.tableName, colNames[cIdx]!)
    if (bSpec && !existingColsLower.has(bSpec.indexColumn.toLowerCase())) {
      missingBlindSpecs.push({ colIndex: cIdx, spec: bSpec })
    }
  }

  const outParams: unknown[] = []
  let paramCursor = 0
  const rebuiltTuples: string[] = []

  for (const span of tupleSpans) {
    const rawExprs = splitSqlTopLevelCommaList(sql.slice(span.open + 1, span.close))
    if (rawExprs.length !== colNames.length) {
      return { sql, params }
    }

    const tupleOutParams: unknown[] = []
    const extraBlindParams: unknown[] = []
    const colPlainValues = new Map<number, unknown>()

    for (let cIdx = 0; cIdx < colNames.length; cIdx++) {
      const expr = rawExprs[cIdx]!
      const qCount = countPlaceholders(expr)
      const canonicalCol = getCanonicalColumnName(policy.tableName, colNames[cIdx]!)

      if (qCount === 1 && expr.trim() === '?' && paramCursor < params.length) {
        const rawParam = params[paramCursor++]
        colPlainValues.set(cIdx, rawParam)
        if (canonicalCol) {
          tupleOutParams.push(toEncryptedParam(rawParam, keys, policy.tableName, canonicalCol))
        } else {
          tupleOutParams.push(rawParam)
        }
      } else {
        for (let q = 0; q < qCount; q++) {
          if (paramCursor < params.length) {
            const p = params[paramCursor++]
            if (q === 0) colPlainValues.set(cIdx, p)
            tupleOutParams.push(
              canonicalCol ? toEncryptedParam(p, keys, policy.tableName, canonicalCol) : p
            )
          }
        }
      }
    }

    for (const mb of missingBlindSpecs) {
      const rawSourceVal = colPlainValues.get(mb.colIndex)
      const plainVal = extractPlainForIndex(rawSourceVal, keys)
      extraBlindParams.push(computeBlindIndex(plainVal, keys, mb.spec.domain))
    }

    outParams.push(...tupleOutParams, ...extraBlindParams)
    const extraPlaceholders =
      missingBlindSpecs.length > 0 ? ', ' + missingBlindSpecs.map(() => '?').join(', ') : ''
    rebuiltTuples.push(`(${rawExprs.join(',')}${extraPlaceholders})`)
  }

  // Trailing SQL (örn. ON CONFLICT / RETURNING) içindeki kalan parametreleri koru
  const lastTupleClose = tupleSpans[tupleSpans.length - 1]!.close
  const trailingSql = sql.slice(lastTupleClose + 1)
  while (paramCursor < params.length) {
    outParams.push(params[paramCursor++])
  }

  const extraColNames =
    missingBlindSpecs.length > 0
      ? ', ' + missingBlindSpecs.map((m) => `"${m.spec.indexColumn}"`).join(', ')
      : ''

  const newColsSection = `(${sql.slice(colsOpenIdx + 1, colsCloseIdx)}${extraColNames})`
  const valuesPrefix = afterCols.slice(0, valuesKeywordMatch[0].length - 1)
  const rebuiltSql =
    sql.slice(0, colsOpenIdx) +
    newColsSection +
    valuesPrefix +
    rebuiltTuples.join(', ') +
    trailingSql

  return { sql: rebuiltSql, params: outParams }
}

function findTopLevelKeyword(sql: string, keyword: string, startFrom = 0): number {
  const upperKw = keyword.toUpperCase()
  let depth = 0
  let inSingle = false
  let inDouble = false

  for (let i = startFrom; i < sql.length; i++) {
    const ch = sql[i]!
    if (inSingle) {
      if (ch === "'") {
        if (sql[i + 1] === "'") i++
        else inSingle = false
      }
      continue
    }
    if (inDouble) {
      if (ch === '"') {
        if (sql[i + 1] === '"') i++
        else inDouble = false
      }
      continue
    }
    if (ch === "'") {
      inSingle = true
      continue
    }
    if (ch === '"') {
      inDouble = true
      continue
    }
    if (ch === '(') {
      depth++
      continue
    }
    if (ch === ')') {
      depth = Math.max(0, depth - 1)
      continue
    }

    if (depth === 0) {
      const prevChar = i > 0 ? sql[i - 1]! : ' '
      if (!/[A-Za-z0-9_]/.test(prevChar)) {
        const candidate = sql.slice(i, i + upperKw.length)
        const nextChar = sql[i + upperKw.length] || ' '
        if (candidate.toUpperCase() === upperKw && !/[A-Za-z0-9_]/.test(nextChar)) {
          return i
        }
      }
    }
  }
  return -1
}

function transformUpdateStatement(
  sql: string,
  params: unknown[],
  keys: DerivedWorkspaceKeys
): TransformedSqlStatement {
  const headMatch = sql.match(
    /^(\s*UPDATE(?:\s+OR\s+(?:REPLACE|IGNORE|ABORT|ROLLBACK|FAIL))?\s+)(?:"([^"]+)"|`([^`]+)`|\[([^\]]+)\]|([A-Za-z_][A-Za-z0-9_]*))\s+SET\s+/i
  )
  if (!headMatch) return { sql, params }

  const tableName = headMatch[2] || headMatch[3] || headMatch[4] || headMatch[5] || ''
  const policy = getSensitiveTablePolicy(tableName)
  if (!policy) return { sql, params }

  const setStartIdx = headMatch[0].length
  const whereIdx = findTopLevelKeyword(sql, 'WHERE', setStartIdx)
  const setSegment = whereIdx !== -1 ? sql.slice(setStartIdx, whereIdx) : sql.slice(setStartIdx)
  const whereSegment = whereIdx !== -1 ? sql.slice(whereIdx) : ''

  const assignments = splitSqlTopLevelCommaList(setSegment)
  const assignedColsLower = new Set<string>()
  for (const a of assignments) {
    const eqIdx = a.indexOf('=')
    if (eqIdx !== -1) {
      assignedColsLower.add(unquoteIdentifier(a.slice(0, eqIdx)).toLowerCase())
    }
  }

  const outSetAssignments: string[] = []
  const outSetParams: unknown[] = []
  let paramCursor = 0

  for (const assign of assignments) {
    const eqIdx = assign.indexOf('=')
    if (eqIdx === -1) {
      outSetAssignments.push(assign)
      const qCount = countPlaceholders(assign)
      for (let q = 0; q < qCount && paramCursor < params.length; q++) {
        outSetParams.push(params[paramCursor++])
      }
      continue
    }

    const lhsRaw = assign.slice(0, eqIdx)
    const rhsRaw = assign.slice(eqIdx + 1)
    const colName = unquoteIdentifier(lhsRaw)
    const canonicalCol = getCanonicalColumnName(policy.tableName, colName)
    const blindSpec = getBlindIndexSpec(policy.tableName, colName)
    const qCount = countPlaceholders(rhsRaw)

    outSetAssignments.push(assign)

    if (qCount === 1 && rhsRaw.trim() === '?' && paramCursor < params.length) {
      const rawVal = params[paramCursor++]
      if (canonicalCol) {
        outSetParams.push(toEncryptedParam(rawVal, keys, policy.tableName, canonicalCol))
      } else {
        outSetParams.push(rawVal)
      }
      if (blindSpec && !assignedColsLower.has(blindSpec.indexColumn.toLowerCase())) {
        const plainVal = extractPlainForIndex(rawVal, keys)
        outSetAssignments.push(` "${blindSpec.indexColumn}" = ?`)
        outSetParams.push(computeBlindIndex(plainVal, keys, blindSpec.domain))
        assignedColsLower.add(blindSpec.indexColumn.toLowerCase())
      }
    } else {
      for (let q = 0; q < qCount && paramCursor < params.length; q++) {
        const p = params[paramCursor++]
        outSetParams.push(
          canonicalCol ? toEncryptedParam(p, keys, policy.tableName, canonicalCol) : p
        )
      }
    }
  }

  const remainingParams = params.slice(paramCursor)
  let finalWhereSegment = whereSegment
  let finalWhereParams = remainingParams

  if (whereSegment && remainingParams.length > 0) {
    const transformedWhere = transformWherePredicates(whereSegment, remainingParams, policy, keys)
    finalWhereSegment = transformedWhere.sql
    finalWhereParams = transformedWhere.params
  }

  const rebuiltSql =
    sql.slice(0, setStartIdx) +
    outSetAssignments.join(',') +
    (finalWhereSegment ? ` ${finalWhereSegment.trimStart()}` : '')

  return {
    sql: rebuiltSql,
    params: [...outSetParams, ...finalWhereParams]
  }
}

function transformSelectOrDeleteWhere(
  sql: string,
  params: unknown[],
  keys: DerivedWorkspaceKeys
): TransformedSqlStatement {
  if (!params || params.length === 0) return { sql, params }

  // Sorgudaki FROM / JOIN tablolarından kör indeksli olanları tespit et
  const tableMatches = Array.from(
    sql.matchAll(/\b(?:FROM|JOIN)\s+(?:"([^"]+)"|`([^`]+)`|\[([^\]]+)\]|([A-Za-z_][A-Za-z0-9_]*))/gi)
  )
  if (tableMatches.length === 0) return { sql, params }

  const activePolicies: SensitiveTablePolicy[] = []
  for (const m of tableMatches) {
    const tName = m[1] || m[2] || m[3] || m[4] || ''
    const p = getSensitiveTablePolicy(tName)
    if (p && p.blindIndexes && p.blindIndexes.length > 0) {
      activePolicies.push(p)
    }
  }
  if (activePolicies.length === 0) return { sql, params }

  const whereIdx = findTopLevelKeyword(sql, 'WHERE', 0)
  if (whereIdx === -1) return { sql, params }

  const beforeWhere = sql.slice(0, whereIdx)
  const whereAndAfter = sql.slice(whereIdx)
  const preParamCount = countPlaceholders(beforeWhere)
  const whereParamCount = countPlaceholders(whereAndAfter)

  if (preParamCount + whereParamCount !== params.length || whereParamCount === 0) {
    return { sql, params }
  }

  const preParams = params.slice(0, preParamCount)
  let currentWhereSql = whereAndAfter
  let currentWhereParams = params.slice(preParamCount)

  for (const policy of activePolicies) {
    const res = transformWherePredicates(currentWhereSql, currentWhereParams, policy, keys)
    currentWhereSql = res.sql
    currentWhereParams = res.params
  }

  return {
    sql: beforeWhere + currentWhereSql,
    params: [...preParams, ...currentWhereParams]
  }
}

/**
 * Parametreli SQL ifadelerini (`INSERT`, `UPDATE`, `SELECT`, `DELETE`) alan bazlı şifreleme
 * ve HMAC-SHA256 kör indeks politikasına göre şeffaf olarak dönüştürür.
 */
export function rewriteParameterizedSqlForCrypto(
  sql: string,
  params: readonly unknown[] = [],
  keys: DerivedWorkspaceKeys | null | undefined
): TransformedSqlStatement {
  const mutableParams = Array.isArray(params) ? [...params] : []
  if (!keys || !sql || typeof sql !== 'string') {
    return { sql, params: mutableParams }
  }

  const trimmedLeading = sql.trimStart()
  if (/^INSERT\b/i.test(trimmedLeading)) {
    return transformInsertStatement(sql, mutableParams, keys)
  }
  if (/^UPDATE\b/i.test(trimmedLeading)) {
    return transformUpdateStatement(sql, mutableParams, keys)
  }
  if (/^(?:SELECT|WITH|DELETE)\b/i.test(trimmedLeading)) {
    return transformSelectOrDeleteWhere(sql, mutableParams, keys)
  }

  return { sql, params: mutableParams }
}
