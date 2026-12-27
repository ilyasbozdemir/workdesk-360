import {
  IPC_PROCUREMENT_CHANNELS,
  type IpcMainLike
} from '@temin360/direct-procurement-core'
import type { MainDb, MainSqlExecutor } from '../infrastructure/MainSqlExecutor'

export interface IhtiyacRaporuIpcDeps {
  targetIpc: IpcMainLike
  sqlExecutor: MainSqlExecutor
  getDb: () => MainDb
  handleSafeMainQuery: <T>(
    event: unknown,
    channel: string,
    fn: () => Promise<T>
  ) => Promise<any>
}

interface KalemInput {
  id?: number
  sira_no?: number | null
  kalem_adi?: string | null
  tipi?: string | null
  birim?: string | null
  miktar?: number | string | null
  kdv_orani?: number | string | null
  tasinir_kodu?: string | null
  okas_kodu?: string | null
  poz_no?: string | null
  aciklama?: string | null
  tahmini_birim_fiyat?: number | string | null
}

function sanitizeNumber(val: unknown, fallback: number, min = 0): number {
  const num = Number(val)
  if (!Number.isFinite(num)) return fallback
  return num < min ? fallback : num
}

function computeGenelToplam(kalemler: KalemInput[]): number {
  let total = 0
  for (const k of kalemler) {
    const miktar = sanitizeNumber(k.miktar, 1, 0)
    const fiyat = sanitizeNumber(k.tahmini_birim_fiyat, 0, 0)
    const kdv = sanitizeNumber(k.kdv_orani, 20, 0)
    const matrah = miktar * fiyat
    total += matrah + (matrah * kdv) / 100
  }
  return Math.round(total * 100) / 100
}

function normalizeItemKey(item: {
  kalem_adi?: string | null
  tipi?: string | null
  birim?: string | null
  tasinir_kodu?: string | null
  okas_kodu?: string | null
  poz_no?: string | null
  aciklama?: string | null
}): string {
  const name = (item.kalem_adi || '').trim().toLowerCase()
  const tipi = (item.tipi || 'Mal').trim().toLowerCase()
  const birim = (item.birim || 'Adet').trim().toLowerCase()
  const tasinir = (item.tasinir_kodu || '').trim().toLowerCase()
  const okas = (item.okas_kodu || '').trim().toLowerCase()
  const poz = (item.poz_no || '').trim().toLowerCase()
  const aciklama = (item.aciklama || '').trim().toLowerCase()
  return `${name}___${tipi}___${birim}___${tasinir}___${okas}___${poz}___${aciklama}`
}

function ensureTables(db: MainDb): void {
  const exec = (sql: string): void => {
    if (typeof db.exec === 'function') {
      db.exec(sql)
    } else {
      db.prepare(sql).run()
    }
  }

  exec(`CREATE TABLE IF NOT EXISTS DATA_IhtiyacRaporu (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    rapor_no TEXT NOT NULL UNIQUE,
    baslik TEXT NOT NULL,
    gerekce TEXT,
    birim_id INTEGER,
    birim_adi TEXT,
    talep_eden_personel_id INTEGER,
    talep_eden_personel TEXT,
    talep_eden_unvan TEXT,
    durum TEXT DEFAULT 'taslak',
    temin_dosya_id INTEGER,
    tarih DATE DEFAULT CURRENT_DATE,
    onay_tarihi DATE,
    tahmini_butce REAL DEFAULT 0,
    notlar TEXT,
    evrak_sayisi TEXT,
    belge_snapshot_json TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(temin_dosya_id) REFERENCES DATA_TeminDosyasi(id) ON DELETE SET NULL,
    FOREIGN KEY(birim_id) REFERENCES TANIM_Birim(id) ON DELETE SET NULL,
    FOREIGN KEY(talep_eden_personel_id) REFERENCES TANIM_Personel(id) ON DELETE SET NULL
  )`)

  exec(`CREATE TABLE IF NOT EXISTS DATA_IhtiyacRaporuKalem (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    rapor_id INTEGER NOT NULL,
    sira_no INTEGER,
    kalem_adi TEXT NOT NULL,
    tipi TEXT DEFAULT 'Mal',
    birim TEXT DEFAULT 'Adet',
    miktar REAL NOT NULL DEFAULT 1,
    kdv_orani REAL DEFAULT 20,
    tasinir_kodu TEXT,
    okas_kodu TEXT,
    poz_no TEXT,
    aciklama TEXT,
    tahmini_birim_fiyat REAL DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(rapor_id) REFERENCES DATA_IhtiyacRaporu(id) ON DELETE CASCADE
  )`)

  exec(`CREATE UNIQUE INDEX IF NOT EXISTS idx_ihtiyac_raporu_no ON DATA_IhtiyacRaporu(rapor_no)`)
  exec(`CREATE INDEX IF NOT EXISTS idx_ihtiyac_raporu_temin_dosya ON DATA_IhtiyacRaporu(temin_dosya_id)`)
  exec(`CREATE INDEX IF NOT EXISTS idx_ihtiyac_raporu_kalem_rapor ON DATA_IhtiyacRaporuKalem(rapor_id)`)

  const columns = db.prepare('PRAGMA table_info(DATA_IhtiyacRaporu)').all() as { name?: string }[]
  const colNames = new Set(columns.map((c) => String(c.name || '').toLowerCase()))
  if (!colNames.has('evrak_sayisi')) {
    exec('ALTER TABLE DATA_IhtiyacRaporu ADD COLUMN evrak_sayisi TEXT')
  }
  if (!colNames.has('belge_snapshot_json')) {
    exec('ALTER TABLE DATA_IhtiyacRaporu ADD COLUMN belge_snapshot_json TEXT')
  }
}

async function getRaporByIdInternal(
  sqlExecutor: MainSqlExecutor,
  id: number
): Promise<Record<string, unknown> | null> {
  const rows = await sqlExecutor.query<Record<string, unknown>>(
    `SELECT
       r.*,
       COUNT(k.id) AS kalem_sayisi,
       COALESCE(d.temin_no, '') AS dosya_no,
       d.konu AS dosya_konu,
       d.tur AS dosya_tur,
       d.evrak_sayisi AS dosya_evrak_sayisi
     FROM DATA_IhtiyacRaporu r
     LEFT JOIN DATA_IhtiyacRaporuKalem k ON k.rapor_id = r.id
     LEFT JOIN DATA_TeminDosyasi d ON d.id = r.temin_dosya_id
     WHERE r.id = ?
     GROUP BY r.id`,
    [id]
  )
  return rows[0] ?? null
}

async function getKalemlerInternal(
  sqlExecutor: MainSqlExecutor,
  raporId: number
): Promise<Record<string, unknown>[]> {
  return sqlExecutor.query<Record<string, unknown>>(
    `SELECT * FROM DATA_IhtiyacRaporuKalem
     WHERE rapor_id = ?
     ORDER BY COALESCE(sira_no, 999999) ASC, id ASC`,
    [raporId]
  )
}

async function getNextRaporNoInternal(
  sqlExecutor: MainSqlExecutor,
  year?: number
): Promise<string> {
  const targetYear = year || new Date().getFullYear()
  const prefix = `IR-${targetYear}/`
  const rows = await sqlExecutor.query<{ rapor_no?: string }>(
    `SELECT rapor_no FROM DATA_IhtiyacRaporu
     WHERE rapor_no LIKE ?
     ORDER BY id DESC LIMIT 1`,
    [`${prefix}%`]
  )
  const lastNo = rows[0]?.rapor_no
  if (lastNo) {
    const match = lastNo.match(/(\d+)$/)
    if (match) {
      const nextNum = parseInt(match[1], 10) + 1
      return `${prefix}${nextNum.toString().padStart(3, '0')}`
    }
  }
  return `${prefix}001`
}

function buildSaveKalemlerStatements(
  raporId: number,
  kalemler: KalemInput[]
): { sql: string; params: unknown[] }[] {
  const statements: { sql: string; params: unknown[] }[] = [
    {
      sql: `DELETE FROM DATA_IhtiyacRaporuKalem WHERE rapor_id = ?`,
      params: [raporId]
    }
  ]

  for (let i = 0; i < kalemler.length; i++) {
    const k = kalemler[i]
    statements.push({
      sql: `INSERT INTO DATA_IhtiyacRaporuKalem (
              rapor_id, sira_no, kalem_adi, tipi, birim,
              miktar, kdv_orani, tasinir_kodu, okas_kodu,
              poz_no, aciklama, tahmini_birim_fiyat,
              created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
      params: [
        raporId,
        k.sira_no || i + 1,
        String(k.kalem_adi || '').trim(),
        k.tipi || 'Mal',
        k.birim || 'Adet',
        sanitizeNumber(k.miktar, 1, 0),
        sanitizeNumber(k.kdv_orani, 20, 0),
        k.tasinir_kodu || null,
        k.okas_kodu || null,
        k.poz_no || null,
        k.aciklama || null,
        sanitizeNumber(k.tahmini_birim_fiyat, 0, 0)
      ]
    })
  }
  return statements
}

function buildUpdateRaporStatement(
  id: number,
  rapor: Record<string, unknown>
): { sql: string; params: unknown[] } | null {
  const allowedFields = [
    'rapor_no',
    'baslik',
    'gerekce',
    'birim_id',
    'birim_adi',
    'talep_eden_personel_id',
    'talep_eden_personel',
    'talep_eden_unvan',
    'durum',
    'temin_dosya_id',
    'tarih',
    'onay_tarihi',
    'tahmini_butce',
    'notlar',
    'evrak_sayisi',
    'belge_snapshot_json'
  ] as const

  const sets: string[] = []
  const params: unknown[] = []
  for (const field of allowedFields) {
    if (rapor[field] !== undefined) {
      sets.push(`${field} = ?`)
      params.push(rapor[field] as unknown)
    }
  }
  if (sets.length === 0) return null
  sets.push('updated_at = CURRENT_TIMESTAMP')
  params.push(id)
  return {
    sql: `UPDATE DATA_IhtiyacRaporu SET ${sets.join(', ')} WHERE id = ?`,
    params
  }
}

export function registerIhtiyacRaporuIpc(deps: IhtiyacRaporuIpcDeps): void {
  const { targetIpc, sqlExecutor, getDb, handleSafeMainQuery } = deps
  const ensure = () => ensureTables(getDb())

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.IHTIYAC_RAPORU_LIST,
    (event, filters?: Record<string, unknown>) =>
      handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.IHTIYAC_RAPORU_LIST, async () => {
        ensure()
        let sql = `
          SELECT
            r.*,
            COUNT(k.id) AS kalem_sayisi,
            COALESCE(d.temin_no, '') AS dosya_no,
            d.konu AS dosya_konu,
            d.tur AS dosya_tur
          FROM DATA_IhtiyacRaporu r
          LEFT JOIN DATA_IhtiyacRaporuKalem k ON k.rapor_id = r.id
          LEFT JOIN DATA_TeminDosyasi d ON d.id = r.temin_dosya_id
          WHERE 1=1
        `
        const params: unknown[] = []

        if (filters?.durum && filters.durum !== 'all') {
          sql += ` AND r.durum = ?`
          params.push(String(filters.durum))
        }
        if (filters?.temin_dosya_id != null) {
          sql += ` AND r.temin_dosya_id = ?`
          params.push(Number(filters.temin_dosya_id))
        } else if (filters?.baglantiDurumu === 'bagli') {
          sql += ` AND r.temin_dosya_id IS NOT NULL`
        } else if (filters?.baglantiDurumu === 'bagimsiz') {
          sql += ` AND r.temin_dosya_id IS NULL`
        }
        if (typeof filters?.search === 'string' && filters.search.trim()) {
          const q = `%${filters.search.trim()}%`
          sql += ` AND (
            r.rapor_no LIKE ?
            OR r.baslik LIKE ?
            OR r.gerekce LIKE ?
            OR r.birim_adi LIKE ?
            OR d.temin_no LIKE ?
            OR d.konu LIKE ?
          )`
          params.push(q, q, q, q, q, q)
        }
        sql += ` GROUP BY r.id ORDER BY r.id DESC`
        return sqlExecutor.query(sql, params)
      })
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.IHTIYAC_RAPORU_GET,
    (event, params: { id: number }) =>
      handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.IHTIYAC_RAPORU_GET, async () => {
        ensure()
        return getRaporByIdInternal(sqlExecutor, Number(params?.id || 0))
      })
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.IHTIYAC_RAPORU_GET_KALEMLER,
    (event, params: { raporId: number }) =>
      handleSafeMainQuery(
        event,
        IPC_PROCUREMENT_CHANNELS.IHTIYAC_RAPORU_GET_KALEMLER,
        async () => {
          ensure()
          return getKalemlerInternal(sqlExecutor, Number(params?.raporId || 0))
        }
      )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.IHTIYAC_RAPORU_NEXT_NO,
    (event, params?: { year?: number }) =>
      handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.IHTIYAC_RAPORU_NEXT_NO, async () => {
        ensure()
        return getNextRaporNoInternal(sqlExecutor, params?.year)
      })
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.IHTIYAC_RAPORU_CREATE,
    (event, params: { rapor: Record<string, unknown>; kalemler?: KalemInput[] }) =>
      handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.IHTIYAC_RAPORU_CREATE, async () => {
        ensure()
        const rapor = params?.rapor || {}
        const kalemler = Array.isArray(params?.kalemler) ? params.kalemler : []
        const targetDosyaId =
          rapor.temin_dosya_id && Number(rapor.temin_dosya_id) > 0
            ? Number(rapor.temin_dosya_id)
            : null

        if (targetDosyaId) {
          const existing = await sqlExecutor.query<{ id: number }>(
            `SELECT id FROM DATA_IhtiyacRaporu WHERE temin_dosya_id = ? LIMIT 1`,
            [targetDosyaId]
          )
          if (existing[0]?.id) {
            const stmts: { sql: string; params: unknown[] }[] = []
            const upd = buildUpdateRaporStatement(existing[0].id, rapor)
            if (upd) stmts.push(upd)
            stmts.push(...buildSaveKalemlerStatements(existing[0].id, kalemler))
            await sqlExecutor.transaction(stmts)
            return existing[0].id
          }
        }

        const raporNo = String(rapor.rapor_no || '')
        const tahminiButce =
          rapor.tahmini_butce !== undefined ? rapor.tahmini_butce : computeGenelToplam(kalemler)

        await sqlExecutor.transaction([
          {
            sql: `INSERT INTO DATA_IhtiyacRaporu (
                    rapor_no, baslik, gerekce, birim_id, birim_adi,
                    talep_eden_personel_id, talep_eden_personel, talep_eden_unvan,
                    durum, temin_dosya_id, tarih, onay_tarihi,
                    tahmini_butce, notlar, evrak_sayisi, created_at, updated_at
                  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
            params: [
              raporNo,
              String(rapor.baslik || ''),
              rapor.gerekce ?? null,
              rapor.birim_id ?? null,
              rapor.birim_adi ?? null,
              rapor.talep_eden_personel_id ?? null,
              rapor.talep_eden_personel ?? null,
              rapor.talep_eden_unvan ?? null,
              rapor.durum || 'taslak',
              targetDosyaId,
              rapor.tarih || new Date().toISOString().split('T')[0],
              rapor.onay_tarihi ?? null,
              tahminiButce,
              rapor.notlar ?? null,
              rapor.evrak_sayisi ?? null
            ]
          }
        ])

        const created = await sqlExecutor.query<{ id: number }>(
          `SELECT id FROM DATA_IhtiyacRaporu WHERE rapor_no = ? LIMIT 1`,
          [raporNo]
        )
        const newId = Number(created[0]?.id || 0)
        if (newId > 0 && kalemler.length > 0) {
          await sqlExecutor.transaction(buildSaveKalemlerStatements(newId, kalemler))
        }
        return newId
      })
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.IHTIYAC_RAPORU_UPDATE,
    (event, params: { id: number; rapor: Record<string, unknown>; kalemler?: KalemInput[] }) =>
      handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.IHTIYAC_RAPORU_UPDATE, async () => {
        const id = Number(params?.id || 0)
        if (id <= 0) throw new Error('Geçersiz ihtiyaç raporu ID.')
        const stmts: { sql: string; params: unknown[] }[] = []
        const upd = buildUpdateRaporStatement(id, params?.rapor || {})
        if (upd) stmts.push(upd)
        if (Array.isArray(params?.kalemler)) {
          stmts.push(...buildSaveKalemlerStatements(id, params.kalemler))
        }
        if (stmts.length > 0) {
          await sqlExecutor.transaction(stmts)
        }
      })
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.IHTIYAC_RAPORU_SAVE_KALEMLER,
    (event, params: { raporId: number; kalemler: KalemInput[] }) =>
      handleSafeMainQuery(
        event,
        IPC_PROCUREMENT_CHANNELS.IHTIYAC_RAPORU_SAVE_KALEMLER,
        async () => {
          const raporId = Number(params?.raporId || 0)
          if (raporId <= 0) {
            throw new Error('Geçersiz ihtiyaç raporu ID: Kalemler kaydedilemez.')
          }
          await sqlExecutor.transaction(
            buildSaveKalemlerStatements(raporId, Array.isArray(params?.kalemler) ? params.kalemler : [])
          )
        }
      )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.IHTIYAC_RAPORU_DELETE,
    (event, params: { id: number }) =>
      handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.IHTIYAC_RAPORU_DELETE, async () => {
        const id = Number(params?.id || 0)
        await sqlExecutor.transaction([
          { sql: `DELETE FROM DATA_IhtiyacRaporu WHERE id = ?`, params: [id] }
        ])
      })
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.IHTIYAC_RAPORU_DUPLICATE,
    (event, params: { id: number }) =>
      handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.IHTIYAC_RAPORU_DUPLICATE, async () => {
        ensure()
        const id = Number(params?.id || 0)
        const source = await getRaporByIdInternal(sqlExecutor, id)
        if (!source) {
          throw new Error(`Kopyalanacak rapor bulunamadı (ID: ${id})`)
        }
        const sourceKalemler = (await getKalemlerInternal(sqlExecutor, id)) as KalemInput[]
        const newNo = await getNextRaporNoInternal(sqlExecutor, new Date().getFullYear())
        const notes = source.notlar
          ? `[${String(source.rapor_no)} raporundan kopyalandı] ${String(source.notlar)}`
          : `[${String(source.rapor_no)} raporundan kopyalandı]`

        await sqlExecutor.transaction([
          {
            sql: `INSERT INTO DATA_IhtiyacRaporu (
                    rapor_no, baslik, gerekce, birim_id, birim_adi,
                    talep_eden_personel_id, talep_eden_personel, talep_eden_unvan,
                    durum, temin_dosya_id, tarih, onay_tarihi,
                    tahmini_butce, notlar, evrak_sayisi, created_at, updated_at
                  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'taslak', NULL, ?, NULL, ?, ?, NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
            params: [
              newNo,
              `${String(source.baslik || '')} (Kopya)`,
              source.gerekce ?? null,
              source.birim_id ?? null,
              source.birim_adi ?? null,
              source.talep_eden_personel_id ?? null,
              source.talep_eden_personel ?? null,
              source.talep_eden_unvan ?? null,
              new Date().toISOString().split('T')[0],
              source.tahmini_butce ?? 0,
              notes
            ]
          }
        ])

        const created = await sqlExecutor.query<{ id: number }>(
          `SELECT id FROM DATA_IhtiyacRaporu WHERE rapor_no = ? LIMIT 1`,
          [newNo]
        )
        const newId = Number(created[0]?.id || 0)
        if (newId > 0 && sourceKalemler.length > 0) {
          await sqlExecutor.transaction(buildSaveKalemlerStatements(newId, sourceKalemler))
        }
        return newId
      })
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.IHTIYAC_RAPORU_SAVE_SNAPSHOT,
    (event, params: { raporId: number; templateId: string; data: Record<string, unknown> }) =>
      handleSafeMainQuery(
        event,
        IPC_PROCUREMENT_CHANNELS.IHTIYAC_RAPORU_SAVE_SNAPSHOT,
        async () => {
          ensure()
          const raporId = Number(params?.raporId || 0)
          const existing = await getRaporByIdInternal(sqlExecutor, raporId)
          if (!existing) {
            throw new Error(`Kaydedilecek İhtiyaç Raporu bulunamadı (ID: ${raporId})`)
          }

          let snapshotMap: Record<string, unknown> = {}
          if (typeof existing.belge_snapshot_json === 'string' && existing.belge_snapshot_json) {
            try {
              const parsed = JSON.parse(existing.belge_snapshot_json)
              if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
                snapshotMap = parsed as Record<string, unknown>
              }
            } catch {
              snapshotMap = {}
            }
          }

          const data = params?.data || {}
          snapshotMap[String(params?.templateId || 'default')] = data

          const updatePayload: Record<string, unknown> = {
            belge_snapshot_json: JSON.stringify(snapshotMap)
          }
          const updatedBaslik =
            typeof data.dosyaKonusu === 'string' && data.dosyaKonusu.trim()
              ? data.dosyaKonusu.trim()
              : typeof data.isinAdi === 'string' && data.isinAdi.trim()
                ? data.isinAdi.trim()
                : undefined
          if (updatedBaslik !== undefined) updatePayload.baslik = updatedBaslik
          if (typeof data.gerekce === 'string') {
            updatePayload.gerekce = data.gerekce
          } else if (typeof data.isinAciklamasi === 'string') {
            updatePayload.gerekce = data.isinAciklamasi
          }
          if (typeof data.ihtiyacYeri === 'string') updatePayload.birim_adi = data.ihtiyacYeri

          const talepEdenAdi =
            typeof data.talepEdenPersonelAdi === 'string' && data.talepEdenPersonelAdi.trim()
              ? data.talepEdenPersonelAdi.trim()
              : typeof data.hazirlayanPersonelAdi === 'string' && data.hazirlayanPersonelAdi.trim()
                ? data.hazirlayanPersonelAdi.trim()
                : undefined
          if (talepEdenAdi !== undefined) updatePayload.talep_eden_personel = talepEdenAdi

          const talepEdenUnvan =
            typeof data.talepEdenPersonelUnvan === 'string' && data.talepEdenPersonelUnvan.trim()
              ? data.talepEdenPersonelUnvan.trim()
              : typeof data.hazirlayanPersonelUnvan === 'string' && data.hazirlayanPersonelUnvan.trim()
                ? data.hazirlayanPersonelUnvan.trim()
                : undefined
          if (talepEdenUnvan !== undefined) updatePayload.talep_eden_unvan = talepEdenUnvan

          if (typeof data.evrakSayisi === 'string') updatePayload.evrak_sayisi = data.evrakSayisi
          if (typeof data.notlar === 'string') updatePayload.notlar = data.notlar

          let mappedKalemler: KalemInput[] | undefined
          if (Array.isArray(data.ihtiyacKalemleri) && data.ihtiyacKalemleri.length > 0) {
            mappedKalemler = data.ihtiyacKalemleri.map((item: any, idx: number) => ({
              sira_no: Number(item.siraNo ?? item.sira_no ?? idx + 1),
              kalem_adi:
                String(item.malzemeAdi ?? item.kalem_adi ?? item.adi ?? '').trim() ||
                `Kalem ${idx + 1}`,
              tipi: String(item.tipi || 'Mal'),
              birim: String(item.birimi ?? item.birim ?? 'Adet'),
              miktar: sanitizeNumber(item.miktar, 1, 0),
              kdv_orani: sanitizeNumber(item.kdvOrani ?? item.kdv_orani, 20, 0),
              tasinir_kodu: item.tasinirKodu ?? item.tasinir_kodu ?? item.kodu ?? null,
              okas_kodu: item.okasKodu ?? item.okas_kodu ?? null,
              poz_no: item.pozNo ?? item.poz_no ?? null,
              aciklama: item.ozelligi ?? item.aciklama ?? null,
              tahmini_birim_fiyat: sanitizeNumber(
                item.tahminiBirimFiyat ?? item.tahmini_birim_fiyat,
                0,
                0
              )
            }))
            updatePayload.tahmini_butce = computeGenelToplam(mappedKalemler)
          }

          const stmts: { sql: string; params: unknown[] }[] = []
          const upd = buildUpdateRaporStatement(raporId, updatePayload)
          if (upd) stmts.push(upd)
          if (mappedKalemler) stmts.push(...buildSaveKalemlerStatements(raporId, mappedKalemler))
          if (stmts.length > 0) await sqlExecutor.transaction(stmts)

          const updatedRapor = (await getRaporByIdInternal(sqlExecutor, raporId)) || existing
          const linkedDosyaId =
            updatedRapor.temin_dosya_id && Number(updatedRapor.temin_dosya_id) > 0
              ? Number(updatedRapor.temin_dosya_id)
              : null
          return { rapor: updatedRapor, linkedDosyaId }
        }
      )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.IHTIYAC_RAPORU_LINK_TO_DOSYA,
    (
      event,
      params: {
        raporId: number
        dosyaId: number
        options?: { copyItemsToDosya?: boolean; transferMode?: string }
      }
    ) =>
      handleSafeMainQuery(
        event,
        IPC_PROCUREMENT_CHANNELS.IHTIYAC_RAPORU_LINK_TO_DOSYA,
        async () => {
          const raporId = Number(params?.raporId || 0)
          const dosyaId = Number(params?.dosyaId || 0)
          const copyItems = params?.options?.copyItemsToDosya !== false
          const mode = params?.options?.transferMode || 'append_if_missing'

          const dosyaRows = await sqlExecutor.query<{
            id: number
            talep_eden_personel_id?: number | null
            ihtiyac_yeri?: string | null
            isin_aciklamasi?: string | null
          }>(
            `SELECT id, talep_eden_personel_id, ihtiyac_yeri, isin_aciklamasi FROM DATA_TeminDosyasi WHERE id = ?`,
            [dosyaId]
          )
          const targetDosya = dosyaRows[0]
          if (!targetDosya) {
            throw new Error(`Hedef alım dosyası bulunamadı (ID: ${dosyaId})`)
          }

          const rapor = await getRaporByIdInternal(sqlExecutor, raporId)
          if (!rapor) {
            throw new Error(`İhtiyaç raporu bulunamadı (ID: ${raporId})`)
          }

          const kalemler = (await getKalemlerInternal(sqlExecutor, raporId)) as KalemInput[]
          const txStatements: { sql: string; params?: unknown[] }[] = [
            {
              sql: `UPDATE DATA_IhtiyacRaporu SET temin_dosya_id = ?, durum = 'dosyaya_aktarildi', updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
              params: [dosyaId, raporId]
            }
          ]

          let transferredCount = 0
          let skippedCount = 0

          if (copyItems && kalemler.length > 0) {
            const existingItems = await sqlExecutor.query<{
              sira_no: number
              kalem_adi: string
              tipi?: string | null
              birim: string
              tasinir_kodu?: string | null
              okas_kodu?: string | null
              poz_no?: string | null
              aciklama?: string | null
            }>(
              `SELECT sira_no, kalem_adi, tipi, birim, tasinir_kodu, okas_kodu, poz_no, aciklama FROM DATA_TeminKalem WHERE temin_dosya_id = ? ORDER BY sira_no ASC`,
              [dosyaId]
            )

            const pushInsert = (k: KalemInput, siraNo: number) => {
              txStatements.push({
                sql: `INSERT INTO DATA_TeminKalem (
                        temin_dosya_id, sira_no, kalem_adi, tipi, birim,
                        miktar, kdv_orani, tasinir_kodu, okas_kodu,
                        poz_no, aciklama, created_at, updated_at
                      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
                params: [
                  dosyaId,
                  siraNo,
                  String(k.kalem_adi || '').trim(),
                  k.tipi || 'Mal',
                  k.birim || 'Adet',
                  sanitizeNumber(k.miktar, 1, 0),
                  sanitizeNumber(k.kdv_orani, 20, 0),
                  k.tasinir_kodu || null,
                  k.okas_kodu || null,
                  k.poz_no || null,
                  k.aciklama || null
                ]
              })
            }

            if (mode === 'replace_all') {
              txStatements.push({
                sql: `DELETE FROM DATA_TeminKalem WHERE temin_dosya_id = ?`,
                params: [dosyaId]
              })
              let curSira = 1
              for (const k of kalemler) {
                pushInsert(k, curSira++)
                transferredCount++
              }
            } else if (mode === 'append_if_missing') {
              const existingSet = new Set(existingItems.map((i) => normalizeItemKey(i)))
              let curSira =
                existingItems.reduce((max, i) => Math.max(max, i.sira_no || 0), 0) + 1
              for (const k of kalemler) {
                const key = normalizeItemKey(k)
                if (existingSet.has(key)) {
                  skippedCount++
                } else {
                  existingSet.add(key)
                  pushInsert(k, curSira++)
                  transferredCount++
                }
              }
            } else {
              let curSira =
                existingItems.reduce((max, i) => Math.max(max, i.sira_no || 0), 0) + 1
              for (const k of kalemler) {
                pushInsert(k, curSira++)
                transferredCount++
              }
            }
          }

          const dosyaUpdates: string[] = []
          const dosyaParams: unknown[] = []
          if (!targetDosya.talep_eden_personel_id && rapor.talep_eden_personel_id) {
            dosyaUpdates.push('talep_eden_personel_id = ?')
            dosyaParams.push(rapor.talep_eden_personel_id)
          }
          if (!targetDosya.ihtiyac_yeri && rapor.birim_adi) {
            dosyaUpdates.push('ihtiyac_yeri = ?')
            dosyaParams.push(rapor.birim_adi)
          }
          if (!targetDosya.isin_aciklamasi && (rapor.gerekce || rapor.baslik)) {
            dosyaUpdates.push('isin_aciklamasi = ?')
            dosyaParams.push(rapor.gerekce || rapor.baslik)
          }
          if (dosyaUpdates.length > 0) {
            dosyaParams.push(dosyaId)
            txStatements.push({
              sql: `UPDATE DATA_TeminDosyasi SET ${dosyaUpdates.join(', ')} WHERE id = ?`,
              params: dosyaParams
            })
          }

          await sqlExecutor.transaction(txStatements)
          return {
            success: true,
            transferredCount,
            skippedCount,
            totalRaporKalemCount: kalemler.length
          }
        }
      )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.IHTIYAC_RAPORU_UNLINK_FROM_DOSYA,
    (event, params: { raporId: number }) =>
      handleSafeMainQuery(
        event,
        IPC_PROCUREMENT_CHANNELS.IHTIYAC_RAPORU_UNLINK_FROM_DOSYA,
        async () => {
          const raporId = Number(params?.raporId || 0)
          await sqlExecutor.transaction([
            {
              sql: `UPDATE DATA_IhtiyacRaporu SET temin_dosya_id = NULL, durum = 'taslak', updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
              params: [raporId]
            }
          ])
        }
      )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.IHTIYAC_RAPORU_DOSYA_OPTIONS,
    (event) =>
      handleSafeMainQuery(
        event,
        IPC_PROCUREMENT_CHANNELS.IHTIYAC_RAPORU_DOSYA_OPTIONS,
        async () => {
          return sqlExecutor.query(
            `SELECT id, temin_no, temin_no AS dosya_no, konu, tur, tarih, status
             FROM DATA_TeminDosyasi
             ORDER BY id DESC`
          )
        }
      )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.IHTIYAC_RAPORU_LINKED_FOR_DOSYA,
    (event, params: { dosyaId: number }) =>
      handleSafeMainQuery(
        event,
        IPC_PROCUREMENT_CHANNELS.IHTIYAC_RAPORU_LINKED_FOR_DOSYA,
        async () => {
          ensure()
          const dosyaId = Number(params?.dosyaId || 0)
          const rows = await sqlExecutor.query<Record<string, unknown>>(
            `SELECT
               r.*,
               COUNT(k.id) AS kalem_sayisi,
               COALESCE(d.temin_no, '') AS dosya_no,
               d.konu AS dosya_konu,
               d.tur AS dosya_tur
             FROM DATA_IhtiyacRaporu r
             LEFT JOIN DATA_IhtiyacRaporuKalem k ON k.rapor_id = r.id
             LEFT JOIN DATA_TeminDosyasi d ON d.id = r.temin_dosya_id
             WHERE r.temin_dosya_id = ?
             GROUP BY r.id
             LIMIT 1`,
            [dosyaId]
          )
          return rows[0] ?? null
        }
      )
  )
}
