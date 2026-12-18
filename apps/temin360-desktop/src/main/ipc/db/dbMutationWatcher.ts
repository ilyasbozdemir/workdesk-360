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

/**
 * Log dosyasına (`app-YYYY-MM-DD.log`) ve bellek içi izleme tamponuna ASLA düz metin yazılmaması
 * gereken hassas kolon adları (KVKK / finansal / kimlik / şifreli zarf alanları).
 */
const REDACTED_SQL_COLUMNS_RE =
  /\b(tc_kimlik_no|vergi_no|tedarikci_vkn|iban|hesap_no|sube_kodu_adi|hesap_sahibi|dogum_tarihi|sicil_no|telefon|cep_telefonu|faks|email|eposta|kep_adresi|adres|mersis_no|ticaret_sicil_no|oda_sicil_no|notlar|not_metni|kara_liste_neden|avatar|veri_json|icerik_html|belge_snapshot_json|snapshot_data|payload_json|password|pass|token|secret|api_key)\b/i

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

function sanitizeParam(value: unknown, forceRedact = false): unknown {
  if (forceRedact && value !== null && value !== undefined && value !== '') {
    return '[REDACTED]'
  }
  if (typeof value === 'string') {
    if (value.startsWith('enc:v1:')) {
      return '[ENCRYPTED]'
    }
    if (value.startsWith('data:image/')) {
      return `[BASE64_IMAGE:${Math.round((value.length * 3) / 4 / 1024)}KB]`
    }
    // Olası IBAN, TCKN/VKN (10-11 hane), e-posta veya telefon desenlerini log'da maskele
    if (/^TR\d{24}$/i.test(value.replace(/\s+/g, ''))) {
      return '[REDACTED_IBAN]'
    }
    if (/^\d{10,11}$/.test(value.trim())) {
      return '[REDACTED_TAX_ID]'
    }
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())) {
      return '[REDACTED_EMAIL]'
    }
    if (value.length > 160) {
      return `${value.slice(0, 120)}...(${value.length}ch)`
    }
  }
  return value
}

function sanitizeParams(params: unknown[], sql?: string): unknown[] {
  const hasSensitiveColumnInSql = Boolean(sql && REDACTED_SQL_COLUMNS_RE.test(sql))
  return (params || []).map((val, idx) => {
    // Hassas kolon içeren INSERT/UPDATE ifadelerinde yalnızca son WHERE id = ? sayısal parametresini açık bırak
    const isTrailingNumericId =
      hasSensitiveColumnInSql &&
      idx === params.length - 1 &&
      /\bWHERE\s+id\s*=\s*\?/i.test(sql || '') &&
      typeof val === 'number'
    return sanitizeParam(val, hasSensitiveColumnInSql && !isTrailingNumericId)
  })
}

export interface PreMutationSnapshot {
  tableName: string
  action: 'insert' | 'update' | 'delete' | 'other'
  watched: boolean
  personelBefore?: { id: number; ad_soyad?: string | null; unvan?: string | null }
  komisyonCountBefore?: number
  teklifCountBefore?: number
  teklifPositiveCountBefore?: number
  teklifSumBefore?: number
  firmaTotalBefore?: { id: number; unvan?: string | null; toplam_teklif_tutari?: number | null }
  dosyaYmBefore?: { id: number; yaklasik_maliyet?: number | null }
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

    // 3) DATA_TeminKalemTeklif DELETE / UPDATE / INSERT OR REPLACE öncesi teklif toplamı ve adedi
    if (tableName === 'DATA_TeminKalemTeklif') {
      const row = db
        .prepare(
          'SELECT COUNT(*) as c, SUM(CASE WHEN COALESCE(birim_fiyat, 0) > 0 THEN 1 ELSE 0 END) as pos, COALESCE(SUM(COALESCE(birim_fiyat, 0)), 0) as total FROM DATA_TeminKalemTeklif'
        )
        .get() as { c?: number; pos?: number; total?: number } | undefined
      snap.teklifCountBefore = Number(row?.c ?? 0)
      snap.teklifPositiveCountBefore = Number(row?.pos ?? 0)
      snap.teklifSumBefore = Number(row?.total ?? 0)
    }

    // 4) DATA_TeminFirma UPDATE öncesi teklif toplamı takibi
    if (tableName === 'DATA_TeminFirma' && (action === 'update' || action === 'delete')) {
      const idParam = params.length > 0 ? params[params.length - 1] : null
      if (typeof idParam === 'number' || (typeof idParam === 'string' && /^\d+$/.test(idParam))) {
        const row = db
          .prepare('SELECT id, unvan, toplam_teklif_tutari FROM DATA_TeminFirma WHERE id = ?')
          .get(Number(idParam)) as
          | { id: number; unvan?: string | null; toplam_teklif_tutari?: number | null }
          | undefined
        if (row) snap.firmaTotalBefore = row
      }
    }

    // 5) DATA_TeminDosyasi UPDATE öncesi yaklaşık maliyet takibi
    if (tableName === 'DATA_TeminDosyasi' && action === 'update') {
      const idParam = params.length > 0 ? params[params.length - 1] : null
      if (typeof idParam === 'number' || (typeof idParam === 'string' && /^\d+$/.test(idParam))) {
        const row = db
          .prepare('SELECT id, yaklasik_maliyet FROM DATA_TeminDosyasi WHERE id = ?')
          .get(Number(idParam)) as { id: number; yaklasik_maliyet?: number | null } | undefined
        if (row) snap.dosyaYmBefore = row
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
  const safeParams = sanitizeParams(params, sql)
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

    if (pre.tableName === 'DATA_TeminKalemTeklif' && changes > 0) {
      if (pre.action === 'delete') {
        alarm = `DATA_TeminKalemTeklif SILINDI: changes=${changes}, oncekiSayi=${pre.teklifCountBefore ?? '?'}, oncekiPozitif=${pre.teklifPositiveCountBefore ?? '?'}`
      } else if (db && typeof db.prepare === 'function' && (pre.teklifPositiveCountBefore ?? 0) > 0) {
        const afterRow = db
          .prepare(
            'SELECT SUM(CASE WHEN COALESCE(birim_fiyat, 0) > 0 THEN 1 ELSE 0 END) as pos, COALESCE(SUM(COALESCE(birim_fiyat, 0)), 0) as total FROM DATA_TeminKalemTeklif'
          )
          .get() as { pos?: number; total?: number } | undefined
        const nextPos = Number(afterRow?.pos ?? 0)
        if (nextPos < (pre.teklifPositiveCountBefore ?? 0)) {
          alarm = `DATA_TeminKalemTeklif FIYAT SIFIRLANDI/AZALDI! pozitifTeklif: ${pre.teklifPositiveCountBefore} -> ${nextPos}, toplamBirimFiyat: ${pre.teklifSumBefore} -> ${Number(afterRow?.total ?? 0)}`
        }
      }
    }

    if (
      pre.tableName === 'DATA_TeminFirma' &&
      pre.firmaTotalBefore &&
      Number(pre.firmaTotalBefore.toplam_teklif_tutari ?? 0) > 0 &&
      db &&
      typeof db.prepare === 'function'
    ) {
      if (pre.action === 'delete') {
        alarm = `DATA_TeminFirma SILINDI: id=${pre.firmaTotalBefore.id}, unvan="${pre.firmaTotalBefore.unvan || ''}", oncekiTeklif=${pre.firmaTotalBefore.toplam_teklif_tutari}`
      } else if (pre.action === 'update') {
        const afterRow = db
          .prepare('SELECT toplam_teklif_tutari FROM DATA_TeminFirma WHERE id = ?')
          .get(pre.firmaTotalBefore.id) as { toplam_teklif_tutari?: number | null } | undefined
        const nextTotal = Number(afterRow?.toplam_teklif_tutari ?? 0)
        if (nextTotal === 0) {
          alarm = `DATA_TeminFirma.toplam_teklif_tutari SIFIRLANDI! id=${pre.firmaTotalBefore.id}, unvan="${pre.firmaTotalBefore.unvan || ''}", onceki=${pre.firmaTotalBefore.toplam_teklif_tutari} -> 0`
        }
      }
    }

    if (
      pre.tableName === 'DATA_TeminDosyasi' &&
      pre.dosyaYmBefore &&
      Number(pre.dosyaYmBefore.yaklasik_maliyet ?? 0) > 0 &&
      db &&
      typeof db.prepare === 'function'
    ) {
      const afterRow = db
        .prepare('SELECT yaklasik_maliyet FROM DATA_TeminDosyasi WHERE id = ?')
        .get(pre.dosyaYmBefore.id) as { yaklasik_maliyet?: number | null } | undefined
      const nextYm = Number(afterRow?.yaklasik_maliyet ?? 0)
      if (nextYm === 0) {
        alarm = `DATA_TeminDosyasi.yaklasik_maliyet SIFIRLANDI! dosyaId=${pre.dosyaYmBefore.id}, onceki=${pre.dosyaYmBefore.yaklasik_maliyet} -> 0`
      }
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
