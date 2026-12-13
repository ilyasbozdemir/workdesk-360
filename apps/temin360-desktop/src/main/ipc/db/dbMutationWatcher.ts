import { extractTableAndAction } from '../utils/sqlGuard'

/**
 * İzlenen kritik tablolar — bu tablolardaki tüm INSERT / UPDATE / DELETE işlemleri
 * otomatik olarak `logs/app-YYYY-MM-DD.log` dosyasına kaydedilir.
 */
export const WATCHED_MUTATION_TABLES = new Set([
  'TANIM_Personel',
  'TANIM_PersonelUnvanGecmisi',
  'DATA_TeminKomisyon',
  'DATA_TeminKalemTeklif',
  'DATA_TeminKalem',
  'DATA_TeminFirma',
  'DATA_TeminDosyasi',
  'TANIM_Roller',
  'TANIM_Birim',
  'TANIM_Kurum'
])

export interface DbMutationAuditEntry {
  timestamp: string
  source: 'db:run' | 'db:execute' | 'db:transaction'
  tableName: string
  action: 'insert' | 'update' | 'delete' | 'other'
  changes: number
  sql: string
  params: unknown[]
  alarm?: string
}

const MAX_BUFFER_SIZE = 250
const mutationBuffer: DbMutationAuditEntry[] = []

export function getRecentDbMutations(limit = 100): DbMutationAuditEntry[] {
  return mutationBuffer.slice(-Math.max(1, Math.min(limit, MAX_BUFFER_SIZE)))
}

export function clearRecentDbMutations(): void {
  mutationBuffer.length = 0
}

function compactSql(sql: string): string {
  return String(sql || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 320)
}

function sanitizeParam(value: unknown): unknown {
  if (typeof value === 'string') {
    if (value.startsWith('data:image/')) {
      return `[BASE64_IMAGE:${Math.round((value.length * 3) / 4 / 1024)}KB]`
    }
    if (value.length > 160) {
      return `${value.slice(0, 120)}...(${value.length}ch)`
    }
  }
  return value
}

function sanitizeParams(params: unknown[]): unknown[] {
  return (params || []).map(sanitizeParam)
}

export interface PreMutationSnapshot {
  tableName: string
  action: 'insert' | 'update' | 'delete' | 'other'
  watched: boolean
  personelBefore?: { id: number; ad_soyad?: string | null; unvan?: string | null }
  komisyonCountBefore?: number
  teklifCountBefore?: number
}

/**
 * Kritik tablolarda yazma işlemi ÇALIŞMADAN ÖNCE mevcut durumu yakalar.
 * Böylece unvan silinmesi veya toplu teklif/komisyon silinmesi anında tespit edilir.
 */
export function capturePreMutationSnapshot(
  db: any,
  sql: string,
  params: unknown[] = []
): PreMutationSnapshot {
  const { tableName, action } = extractTableAndAction(sql)
  const watched = WATCHED_MUTATION_TABLES.has(tableName)
  if (!watched || !db || typeof db.prepare !== 'function') {
    return { tableName, action, watched }
  }

  const snap: PreMutationSnapshot = { tableName, action, watched }

  try {
    // 1) TANIM_Personel UPDATE/DELETE öncesi unvan takibi
    if (tableName === 'TANIM_Personel' && (action === 'update' || action === 'delete')) {
      const idParam = params.length > 0 ? params[params.length - 1] : null
      if (typeof idParam === 'number' || (typeof idParam === 'string' && /^\d+$/.test(idParam))) {
        const row = db
          .prepare('SELECT id, ad_soyad, unvan FROM TANIM_Personel WHERE id = ?')
          .get(Number(idParam)) as
          | { id: number; ad_soyad?: string | null; unvan?: string | null }
          | undefined
        if (row) {
          snap.personelBefore = row
        }
      }
    }

    // 2) DATA_TeminKomisyon DELETE öncesi satır sayısı
    if (tableName === 'DATA_TeminKomisyon' && action === 'delete') {
      const dosyaId = params[0]
      if (typeof dosyaId === 'number' || (typeof dosyaId === 'string' && /^\d+$/.test(dosyaId))) {
        const row = db
          .prepare('SELECT COUNT(*) as c FROM DATA_TeminKomisyon WHERE temin_dosya_id = ?')
          .get(Number(dosyaId)) as { c?: number } | undefined
        snap.komisyonCountBefore = Number(row?.c ?? 0)
      }
    }

    // 3) DATA_TeminKalemTeklif DELETE öncesi satır sayısı
    if (tableName === 'DATA_TeminKalemTeklif' && action === 'delete') {
      const dosyaId = params[0]
      if (typeof dosyaId === 'number' || (typeof dosyaId === 'string' && /^\d+$/.test(dosyaId))) {
        const row = db
          .prepare('SELECT COUNT(*) as c FROM DATA_TeminKalemTeklif WHERE temin_dosya_id = ?')
          .get(Number(dosyaId)) as { c?: number } | undefined
        snap.teklifCountBefore = Number(row?.c ?? 0)
      }
    }
  } catch {
    // Gözlem katmanı asla asıl SQL işlemini bozmamalı
  }

  return snap
}

/**
 * Yazma işlemi TAMAMLANDIKTAN SONRA log dosyasına (`logs/app-YYYY-MM-DD.log`) yazar.
 * Özellikle personel unvanının silinmesi veya toplu silme durumlarında `[DB-ALARM]` üretir.
 */
export function logPostMutation(
  db: any,
  source: 'db:run' | 'db:execute' | 'db:transaction',
  sql: string,
  params: unknown[],
  changes: number,
  pre: PreMutationSnapshot
): void {
  if (!pre.watched) return

  const cleanSql = compactSql(sql)
  const safeParams = sanitizeParams(params)
  let alarm: string | undefined

  try {
    if (pre.tableName === 'TANIM_Personel' && pre.personelBefore) {
      const prevUnvan = String(pre.personelBefore.unvan ?? '').trim()
      if (pre.action === 'delete') {
        alarm = `TANIM_Personel SILINDI -> id=${pre.personelBefore.id}, ad="${pre.personelBefore.ad_soyad || ''}", oncekiUnvan="${prevUnvan}"`
      } else if (pre.action === 'update' && prevUnvan && db && typeof db.prepare === 'function') {
        const afterRow = db
          .prepare('SELECT id, ad_soyad, unvan FROM TANIM_Personel WHERE id = ?')
          .get(pre.personelBefore.id) as
          | { id: number; ad_soyad?: string | null; unvan?: string | null }
          | undefined
        const nextUnvan = String(afterRow?.unvan ?? '').trim()
        if (!nextUnvan) {
          alarm = `TANIM_Personel.unvan SILINDI! id=${pre.personelBefore.id}, ad="${pre.personelBefore.ad_soyad || ''}", oncekiUnvan="${prevUnvan}" -> yeniUnvan=""`
        } else if (nextUnvan !== prevUnvan) {
          alarm = `TANIM_Personel.unvan DEGISTI: id=${pre.personelBefore.id}, ad="${pre.personelBefore.ad_soyad || ''}", "${prevUnvan}" -> "${nextUnvan}"`
        }
      }
    }

    if (
      pre.tableName === 'DATA_TeminKomisyon' &&
      pre.action === 'delete' &&
      changes > 0
    ) {
      alarm = `DATA_TeminKomisyon SILINDI: changes=${changes}, oncekiSayi=${pre.komisyonCountBefore ?? '?'}`
    }

    if (
      pre.tableName === 'DATA_TeminKalemTeklif' &&
      pre.action === 'delete' &&
      changes > 0
    ) {
      alarm = `DATA_TeminKalemTeklif SILINDI: changes=${changes}, oncekiSayi=${pre.teklifCountBefore ?? '?'}`
    }
  } catch {
    // ignore observer errors
  }

  const entry: DbMutationAuditEntry = {
    timestamp: new Date().toISOString(),
    source,
    tableName: pre.tableName,
    action: pre.action,
    changes,
    sql: cleanSql,
    params: safeParams,
    ...(alarm ? { alarm } : {})
  }

  mutationBuffer.push(entry)
  if (mutationBuffer.length > MAX_BUFFER_SIZE) {
    mutationBuffer.shift()
  }

  const serializedParams = JSON.stringify(safeParams)
  if (alarm) {
    console.warn(
      `[DB-ALARM] ${alarm} | source=${source} | sql=${cleanSql} | params=${serializedParams}`
    )
  } else if (changes > 0) {
    console.info(
      `[DB-WATCH] ${source} | ${pre.action.toUpperCase()} ${pre.tableName} (changes=${changes}) | sql=${cleanSql} | params=${serializedParams}`
    )
  }
}
