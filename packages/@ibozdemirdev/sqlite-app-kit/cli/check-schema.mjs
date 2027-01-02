#!/usr/bin/env node
/**
 * Generic Schema Integrity Checker (Zero-dependency)
 * tables/*.ts <-> schema-snapshot.json tutarlılığını kontrol eder.
 *
 * Kullanım:
 *   node cli/check-schema.mjs [--tables <dir>] [--snapshot <file>] [--fix]
 */
import fs from 'node:fs'
import path from 'node:path'

function getArg(name, fallback) {
  const idx = process.argv.indexOf(name)
  return idx !== -1 && process.argv[idx + 1] ? process.argv[idx + 1] : fallback
}

const tablesDir = path.resolve(getArg('--tables', 'src/tables'))
const snapshotPath = path.resolve(getArg('--snapshot', 'schema-snapshot.json'))
const isFix = process.argv.includes('--fix')

export function extractTableFromSource(source) {
  const tableNameMatch = source.match(/name:\s*['"]([a-zA-Z0-9_]+)['"]/)
  if (!tableNameMatch) return null
  const tableName = tableNameMatch[1]

  const colsSectionMatch = source.match(/columns:\s*\[([\s\S]*?)\]\s*(?:,|\n|\})/m)
  const columns = []
  if (colsSectionMatch) {
    const colRegex = /name:\s*['"]([a-zA-Z0-9_]+)['"]/g
    let m
    while ((m = colRegex.exec(colsSectionMatch[1])) !== null) {
      columns.push(m[1])
    }
  }
  return { tableName, columns: Array.from(new Set(columns)).sort() }
}

export function scanTablesDir(dir) {
  const result = {}
  if (!fs.existsSync(dir)) return result
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.ts') && !f.endsWith('.d.ts'))) {
    const parsed = extractTableFromSource(fs.readFileSync(path.join(dir, file), 'utf-8'))
    if (parsed?.tableName) result[parsed.tableName] = parsed.columns
  }
  return result
}

export function compareSchema(currentTables, snapshotTables) {
  const diffs = []
  for (const [table, cols] of Object.entries(currentTables)) {
    if (!snapshotTables[table]) {
      diffs.push(`+ Yeni Tablo: ${table}`)
      continue
    }
    const snapSet = new Set(snapshotTables[table])
    const curSet = new Set(cols)
    for (const c of cols) if (!snapSet.has(c)) diffs.push(`+ ${table}.${c} (Yeni sütun)`)
    for (const c of snapshotTables[table]) if (!curSet.has(c)) diffs.push(`- ${table}.${c} (Silinen sütun)`)
  }
  for (const table of Object.keys(snapshotTables)) {
    if (!currentTables[table]) diffs.push(`- Silinen Tablo: ${table}`)
  }
  return diffs
}

function main() {
  if (!fs.existsSync(tablesDir)) {
    console.error(`[check-schema] Tablo dizini bulunamadı: ${tablesDir}`)
    process.exit(1)
  }
  const currentTables = scanTablesDir(tablesDir)

  if (!fs.existsSync(snapshotPath)) {
    if (!isFix) {
      console.error(`[check-schema] Snapshot bulunamadı: ${snapshotPath} (--fix ile oluşturun)`)
      process.exit(1)
    }
    fs.mkdirSync(path.dirname(snapshotPath), { recursive: true })
    fs.writeFileSync(snapshotPath, JSON.stringify({ schema: 1, tables: currentTables }, null, 2) + '\n', 'utf-8')
    console.log(`✔ [check-schema] İlk snapshot oluşturuldu: ${snapshotPath}`)
    return
  }

  const snapshot = JSON.parse(fs.readFileSync(snapshotPath, 'utf-8'))
  const diffs = compareSchema(currentTables, snapshot.tables || {})

  if (diffs.length === 0) {
    console.log(`✔ [check-schema] Şema ve snapshot tutarlı (${Object.keys(currentTables).length} tablo).`)
    return
  }

  if (isFix) {
    snapshot.tables = currentTables
    fs.writeFileSync(snapshotPath, JSON.stringify(snapshot, null, 2) + '\n', 'utf-8')
    console.log('⚡ [check-schema] Snapshot güncellendi:')
    diffs.forEach((d) => console.log(`   ${d}`))
    return
  }

  console.error('✖ [check-schema] Şema uyuşmazlığı tespit edildi:')
  diffs.forEach((d) => console.error(`   ${d}`))
  console.error('>> Onaylamak için --fix bayrağını kullanın.')
  process.exit(1)
}

if (import.meta.url === `file://${process.argv[1]?.replace(/\\/g, '/')}` || process.argv[1]?.endsWith('check-schema.mjs')) {
  main()
}
