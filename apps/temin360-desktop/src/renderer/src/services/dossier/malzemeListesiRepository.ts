import { dbClient } from '../db/dbClient'

export interface MalzemeListesiBundle {
  items: any[]
  units: { ad: string }[]
  libraryItems: any[]
  snapRows: any[]
  quoteCount: number
}

export interface InsertDossierItemInput {
  dosyaId: number
  kalemAdi: string
  tipi: string
  birim: string
  miktar: number
  kdvOrani: number
  tasinirKodu?: string | null
  okasKodu?: string | null
  aciklama?: string | null
  autoAddToLibrary: boolean
}

export interface BatchInsertDossierRow {
  kalem_adi: string
  tipi?: string
  tasinir_kodu?: string
  okas_kodu?: string
  birim?: string
  kdv_orani?: number
  miktar: number
  aciklama?: string
}

export interface BatchInsertCommonData {
  tipi?: string
  tasinir_kodu_prefix?: string
  okas_kodu?: string
  birim?: string
  kdv_orani?: number
}

/**
 * Doğrudan temin dosyasına ait ihtiyaç kalemleri, ölçü birimleri,
 * kütüphane kalemleri ve evrak snapshot/teklif durumlarını tek merkezden okur.
 */
export async function fetchMalzemeListesiBundle(
  dosyaId: number
): Promise<MalzemeListesiBundle> {
  const [items, units, libraryItems, snapRows, quoteRows] = await Promise.all([
    dbClient.query<any>(
      'SELECT * FROM DATA_TeminKalem WHERE temin_dosya_id = ? ORDER BY COALESCE(sira_no, id) ASC, id ASC',
      [dosyaId]
    ),
    dbClient.query<{ ad: string }>(
      'SELECT ad FROM TANIM_OlcuBirimi WHERE aktif_mi = 1 ORDER BY ad ASC'
    ),
    dbClient.query<any>('SELECT * FROM TANIM_Kalem WHERE aktif_mi = 1 ORDER BY kalem_adi ASC'),
    dbClient.query<any>(
      `SELECT
         s.sablon_kodu,
         s.updated_at,
         s.created_at,
         t.ad AS sablon_adi,
         t.dosya_adi AS sablon_dosya_adi
       FROM DATA_TeminBelgeSnapshot s
       LEFT JOIN TANIM_Sablon t ON s.sablon_id = t.id
       WHERE s.dosya_id = ? AND (s.is_deleted = 0 OR s.is_deleted IS NULL)
       ORDER BY s.updated_at DESC, s.id DESC`,
      [dosyaId]
    ),
    dbClient.query<{ cnt: number }>(
      'SELECT COUNT(*) as cnt FROM DATA_TeminKalemTeklif WHERE temin_dosya_id = ? AND COALESCE(birim_fiyat, 0) > 0',
      [dosyaId]
    )
  ])

  return {
    items,
    units,
    libraryItems,
    snapRows,
    quoteCount: Number(quoteRows?.[0]?.cnt || 0)
  }
}

/**
 * Tekil kalemi dosyaya ve (ayar açıksa) genel kütüphaneye atomik olarak ekler.
 */
export async function insertDossierItem(input: InsertDossierItemInput): Promise<boolean> {
  const queries: { sql: string; params: unknown[] }[] = []

  if (input.autoAddToLibrary) {
    const existing = await dbClient.queryFirst<{ id: number }>(
      'SELECT id FROM TANIM_Kalem WHERE kalem_adi = ? LIMIT 1',
      [input.kalemAdi]
    )
    if (!existing) {
      queries.push({
        sql: `INSERT INTO TANIM_Kalem (kalem_adi, tipi, birim, kdv_orani, tasinir_kodu, okas_kodu, aktif_mi, barkod_id)
              VALUES (?, ?, ?, ?, ?, ?, 1, ?)`,
        params: [
          input.kalemAdi,
          input.tipi,
          input.birim,
          input.kdvOrani,
          input.tasinirKodu || null,
          input.okasKodu || null,
          Date.now().toString()
        ]
      })
    }
  }

  queries.push({
    sql: `INSERT INTO DATA_TeminKalem
          (temin_dosya_id, tasinir_kodu, okas_kodu, kalem_adi, tipi, birim, miktar, kdv_orani, aciklama)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    params: [
      input.dosyaId,
      input.tasinirKodu || null,
      input.okasKodu || null,
      input.kalemAdi,
      input.tipi,
      input.birim,
      input.miktar,
      input.kdvOrani,
      input.aciklama || null
    ]
  })

  const res = await dbClient.transaction(queries)
  return Boolean(res.success)
}

/**
 * Toplu kalemleri dosyaya ve (ayar açıksa) genel kütüphaneye atomik olarak ekler.
 */
export async function batchInsertDossierItems(
  validRows: BatchInsertDossierRow[],
  commonData: BatchInsertCommonData,
  dosyaId: number | null,
  autoAddToLibrary: boolean
): Promise<boolean> {
  const names = Array.from(new Set(validRows.map((r) => r.kalem_adi.trim())))
  const existingNames = new Set<string>()

  if (autoAddToLibrary && names.length > 0) {
    const placeholders = names.map(() => '?').join(',')
    const existingRows = await dbClient.query<{ kalem_adi: string }>(
      `SELECT kalem_adi FROM TANIM_Kalem WHERE kalem_adi IN (${placeholders})`,
      names
    )
    existingRows.forEach((row) => {
      if (row.kalem_adi) existingNames.add(String(row.kalem_adi).toLowerCase())
    })
  }

  const queries: { sql: string; params: unknown[] }[] = []

  for (const row of validRows) {
    const name = row.kalem_adi.trim()
    const rowTipi = row.tipi || commonData.tipi || 'Mal'
    const rowTasinir = row.tasinir_kodu?.trim() || commonData.tasinir_kodu_prefix || null
    const rowOkas = row.okas_kodu?.trim() || commonData.okas_kodu || null
    const rowBirim = row.birim || commonData.birim || 'Adet'
    const rowKdv = row.kdv_orani !== undefined ? row.kdv_orani : commonData.kdv_orani
    const rowMiktar = row.miktar > 0 ? row.miktar : 1
    const rowAciklama = row.aciklama?.trim() || null

    if (autoAddToLibrary && !existingNames.has(name.toLowerCase())) {
      existingNames.add(name.toLowerCase())
      queries.push({
        sql: `INSERT INTO TANIM_Kalem (kalem_adi, tipi, birim, kdv_orani, tasinir_kodu, okas_kodu, aktif_mi, barkod_id)
              VALUES (?, ?, ?, ?, ?, ?, 1, ?)`,
        params: [
          name,
          rowTipi,
          rowBirim,
          rowKdv,
          rowTasinir,
          rowOkas,
          Date.now().toString() + Math.floor(Math.random() * 1000)
        ]
      })
    }

    if (dosyaId) {
      queries.push({
        sql: `INSERT INTO DATA_TeminKalem
              (temin_dosya_id, tasinir_kodu, okas_kodu, kalem_adi, tipi, birim, miktar, kdv_orani, aciklama)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        params: [
          dosyaId,
          rowTasinir,
          rowOkas,
          name,
          rowTipi,
          rowBirim,
          rowMiktar,
          rowKdv,
          rowAciklama
        ]
      })
    }
  }

  if (queries.length === 0) return true
  const res = await dbClient.transaction(queries)
  return Boolean(res.success)
}

/**
 * Seçilen dosya kalemlerini aynı dosya içine "(Kopya)" olarak çoğaltır.
 */
export async function duplicateDossierItems(
  dosyaId: number,
  selectedItems: any[]
): Promise<boolean> {
  if (selectedItems.length === 0) return true
  const queries = selectedItems.map((item) => ({
    sql: `INSERT INTO DATA_TeminKalem
          (temin_dosya_id, tasinir_kodu, okas_kodu, kalem_adi, tipi, birim, miktar, kdv_orani, aciklama)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    params: [
      dosyaId,
      item.tasinir_kodu || null,
      item.okas_kodu || null,
      `${item.kalem_adi} (Kopya)`,
      item.tipi || 'Mal',
      item.birim || 'Adet',
      Number(item.miktar) || 1,
      Number(item.kdv_orani) ?? 20,
      item.aciklama || null
    ]
  }))
  const res = await dbClient.transaction(queries)
  return Boolean(res.success)
}

let hasAutoSyncedDossierItems = false

/**
 * Tüm dosyalarda (DATA_TeminKalem) kayıtlı olup genel kütüphanede (TANIM_Kalem)
 * bulunmayan malzemeleri toplu ve atomik olarak genel kütüphaneye ekler.
 */
export async function syncAllDossierItemsToLibrary(force = false): Promise<number> {
  if (!force && hasAutoSyncedDossierItems) return 0
  hasAutoSyncedDossierItems = true

  const [dossierItems, existingLib] = await Promise.all([
    dbClient.query<{
      kalem_adi: string
      tipi?: string
      birim?: string
      kdv_orani?: number
      tasinir_kodu?: string | null
      okas_kodu?: string | null
      aciklama?: string | null
    }>(
      `SELECT kalem_adi, tipi, birim, kdv_orani, tasinir_kodu, okas_kodu, aciklama
       FROM DATA_TeminKalem
       WHERE TRIM(COALESCE(kalem_adi, '')) != ''
       ORDER BY id DESC`
    ),
    dbClient.query<{ kalem_adi: string }>(
      `SELECT kalem_adi FROM TANIM_Kalem WHERE TRIM(COALESCE(kalem_adi, '')) != ''`
    )
  ])

  const known = new Set(
    existingLib.map((r) => String(r.kalem_adi || '').trim().toLocaleLowerCase('tr-TR'))
  )

  const queries: { sql: string; params: unknown[] }[] = []
  const nowBase = Date.now()
  let seq = 0

  for (const row of dossierItems) {
    const cleanName = String(row.kalem_adi || '').trim()
    if (!cleanName) continue
    const key = cleanName.toLocaleLowerCase('tr-TR')
    if (known.has(key)) continue
    known.add(key)

    seq += 1
    queries.push({
      sql: `INSERT INTO TANIM_Kalem
            (kalem_adi, tipi, birim, kdv_orani, tasinir_kodu, okas_kodu, ozelligi, aktif_mi, barkod_id)
            VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)`,
      params: [
        cleanName,
        row.tipi || 'Mal',
        row.birim || 'Adet',
        row.kdv_orani ?? 20,
        row.tasinir_kodu || null,
        row.okas_kodu || null,
        row.aciklama || null,
        `${nowBase}-${seq}`
      ]
    })
  }

  if (queries.length === 0) return 0
  await dbClient.transaction(queries)
  return queries.length
}
