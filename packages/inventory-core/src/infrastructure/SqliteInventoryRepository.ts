import {
  AMBAR_COLUMNS,
  calculateStockDelta,
  isStockIncreasingMovement,
  type Ambar,
  type AmbarHareket,
  type AmbarStok,
  type TifDurum,
  type TifKayit
} from '../domain/ambar'
import type { AmbarInput, CreateHareketInput, CreateTifInput } from '../application/dto/ambar.dto'
import type { IInventoryRepository } from '../application/ports/IInventoryRepository'
import type {
  InventorySqlExecutor,
  InventorySqlStatement
} from '../application/ports/InventorySqlExecutor'

interface ExistingStokRow {
  id: number
  toplam_miktar: number | null
  birim_fiyat: number | null
  tasinir_kodu: string | null
}

export class SqliteInventoryRepository implements IInventoryRepository {
  constructor(private readonly sqlExecutor: InventorySqlExecutor) {}

  async listAmbarlar(): Promise<Ambar[]> {
    return await this.sqlExecutor.query<Ambar>('SELECT * FROM TANIM_Ambar ORDER BY ambar_adi ASC')
  }

  async createAmbar(input: Partial<AmbarInput>): Promise<{ lastInsertRowid: number | null }> {
    const record = input as Record<string, unknown>
    const placeholders = AMBAR_COLUMNS.map(() => '?').join(', ')
    const values = AMBAR_COLUMNS.map((col) => record[col] || '')
    await this.sqlExecutor.transaction([
      {
        sql: `INSERT INTO TANIM_Ambar (${AMBAR_COLUMNS.join(', ')}) VALUES (${placeholders})`,
        params: values
      }
    ])
    const [lastRow] = await this.sqlExecutor.query<{ id: number }>('SELECT last_insert_rowid() as id')
    return { lastInsertRowid: lastRow?.id ?? null }
  }

  async updateAmbar(id: number, data: Partial<AmbarInput>): Promise<{ updated: true }> {
    const record = data as Record<string, unknown>
    const cols = AMBAR_COLUMNS.filter((col) => col in record)
    const setClause = cols.map((col) => `${col} = ?`).join(', ')
    const values = cols.map((col) => record[col] || '')
    await this.sqlExecutor.transaction([
      {
        sql: `UPDATE TANIM_Ambar SET ${setClause} WHERE id = ?`,
        params: [...values, id]
      }
    ])
    return { updated: true }
  }

  async deleteAmbar(id: number): Promise<{ deleted: true }> {
    await this.sqlExecutor.transaction([
      {
        sql: 'DELETE FROM TANIM_Ambar WHERE id = ?',
        params: [id]
      }
    ])
    return { deleted: true }
  }

  async listStoklar(ambarId?: number): Promise<AmbarStok[]> {
    let sql = `
      SELECT
        s.*,
        a.ambar_adi,
        (s.toplam_miktar * COALESCE(s.birim_fiyat, 0)) as toplam_tutar
      FROM DATA_AmbarStok s
      LEFT JOIN TANIM_Ambar a ON a.id = s.ambar_id
    `
    const params: unknown[] = []
    if (ambarId !== undefined) {
      sql += ' WHERE s.ambar_id = ?'
      params.push(ambarId)
    }
    sql += ' ORDER BY s.kalem_adi ASC'
    return await this.sqlExecutor.query<AmbarStok>(sql, params)
  }

  async listHareketler(ambarId?: number): Promise<AmbarHareket[]> {
    let sql = `
      SELECT
        h.*,
        a.ambar_adi,
        COALESCE(d.temin_no, '') as dosya_no,
        COALESCE(d.konu, '') as dosya_adi
      FROM DATA_AmbarHareket h
      LEFT JOIN TANIM_Ambar a ON a.id = h.ambar_id
      LEFT JOIN DATA_TeminDosyasi d ON d.id = h.temin_dosya_id
    `
    const params: unknown[] = []
    if (ambarId !== undefined) {
      sql += ' WHERE h.ambar_id = ?'
      params.push(ambarId)
    }
    sql += ' ORDER BY h.islem_tarihi DESC, h.id DESC'
    return await this.sqlExecutor.query<AmbarHareket>(sql, params)
  }

  async createHareket(input: CreateHareketInput): Promise<{ lastInsertRowid: number | null }> {
    const miktar = Number(input.miktar) || 0
    const birimFiyat = Number(input.birim_fiyat) || 0
    const toplamTutar = miktar * birimFiyat
    const isIncrease = isStockIncreasingMovement(input.hareket_turu)
    const delta = calculateStockDelta(input.hareket_turu, miktar)

    const existingRows = await this.sqlExecutor.query<ExistingStokRow>(
      'SELECT * FROM DATA_AmbarStok WHERE ambar_id = ? AND kalem_adi = ?',
      [input.ambar_id, input.kalem_adi]
    )

    const statements: InventorySqlStatement[] = [
      {
        sql: `INSERT INTO DATA_AmbarHareket (
          ambar_id, stok_id, temin_dosya_id, hareket_turu, tasinir_kodu, kalem_adi,
          miktar, olcu_birimi, birim_fiyat, toplam_tutar, belge_turu, belge_no,
          kisi_veya_birim, raf_lokasyon, lot_no, son_kullanma_tarihi, aciklama
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        params: [
          input.ambar_id,
          input.stok_id || null,
          input.temin_dosya_id || null,
          input.hareket_turu,
          input.tasinir_kodu || '',
          input.kalem_adi,
          miktar,
          input.olcu_birimi || '',
          birimFiyat,
          toplamTutar,
          input.belge_turu || '',
          input.belge_no || '',
          input.kisi_veya_birim || '',
          input.raf_lokasyon || '',
          input.lot_no || '',
          input.son_kullanma_tarihi || null,
          input.aciklama || ''
        ]
      }
    ]

    if (existingRows.length > 0) {
      const existing = existingRows[0]
      const newMiktar = Math.max(0, (existing.toplam_miktar || 0) + delta)
      statements.push({
        sql: `UPDATE DATA_AmbarStok
              SET toplam_miktar = ?,
                  birim_fiyat = ?,
                  tasinir_kodu = COALESCE(NULLIF(?, ''), tasinir_kodu),
                  son_guncelleme = CURRENT_TIMESTAMP
              WHERE id = ?`,
        params: [
          newMiktar,
          birimFiyat || existing.birim_fiyat || 0,
          input.tasinir_kodu || '',
          existing.id
        ]
      })
    } else {
      const initialMiktar = isIncrease ? miktar : 0
      statements.push({
        sql: `INSERT INTO DATA_AmbarStok (
                ambar_id, tasinir_kodu, kalem_adi, olcu_birimi, toplam_miktar, birim_fiyat
              ) VALUES (?, ?, ?, ?, ?, ?)`,
        params: [
          input.ambar_id,
          input.tasinir_kodu || '',
          input.kalem_adi,
          input.olcu_birimi || '',
          initialMiktar,
          birimFiyat
        ]
      })
    }

    await this.sqlExecutor.transaction(statements)
    const [lastHareket] = await this.sqlExecutor.query<{ id: number }>(
      'SELECT id FROM DATA_AmbarHareket WHERE ambar_id = ? AND kalem_adi = ? ORDER BY id DESC LIMIT 1',
      [input.ambar_id, input.kalem_adi]
    )
    return { lastInsertRowid: lastHareket?.id ?? null }
  }

  async listTifler(teminDosyaId?: number): Promise<TifKayit[]> {
    let sql = `
      SELECT
        t.*,
        a.ambar_adi,
        COALESCE(d.temin_no, '') as dosya_no,
        COALESCE(d.konu, '') as dosya_adi,
        (SELECT COUNT(*) FROM DATA_TIF_Kalem k WHERE k.tif_id = t.id) as kalem_sayisi,
        (SELECT SUM(k.miktar * COALESCE(k.birim_fiyat, 0)) FROM DATA_TIF_Kalem k WHERE k.tif_id = t.id) as toplam_tutar
      FROM DATA_TIF t
      LEFT JOIN TANIM_Ambar a ON a.id = t.ambar_id
      LEFT JOIN DATA_TeminDosyasi d ON d.id = t.temin_dosya_id
    `
    const params: unknown[] = []
    if (teminDosyaId !== undefined) {
      sql += ' WHERE t.temin_dosya_id = ?'
      params.push(teminDosyaId)
    }
    sql += ' ORDER BY t.created_at DESC, t.id DESC'
    return await this.sqlExecutor.query<TifKayit>(sql, params)
  }

  async getDosyaProcurementType(teminDosyaId: number): Promise<string | null> {
    const rows = await this.sqlExecutor.query<{ tur: string | null }>(
      'SELECT tur FROM DATA_TeminDosyasi WHERE id = ? LIMIT 1',
      [teminDosyaId]
    )
    if (rows.length === 0) return null
    return rows[0].tur ?? 'mal'
  }

  async getKalemTipi(teminKalemId: number): Promise<string | null> {
    const rows = await this.sqlExecutor.query<{ tipi: string | null }>(
      'SELECT tipi FROM DATA_TeminKalem WHERE id = ? LIMIT 1',
      [teminKalemId]
    )
    if (rows.length === 0) return null
    return rows[0].tipi ?? null
  }

  async createTif(input: CreateTifInput): Promise<{ tifId: number | null }> {
    const fisTuru = input.fis_turu || 'giris'
    const durum = input.durum || 'onaylandi'
    const kalemler = Array.isArray(input.kalemler) ? input.kalemler : []
    if (kalemler.length === 0) {
      throw new Error('TİF için en az bir malzeme kalemi bulunmalıdır.')
    }
    for (let i = 0; i < kalemler.length; i++) {
      const item = kalemler[i]
      if (!item?.kalem_adi || !String(item.kalem_adi).trim()) {
        throw new Error(`${i + 1}. satırda malzeme adı boş bırakılamaz.`)
      }
      const qty = Number(item.miktar)
      if (!Number.isFinite(qty) || qty <= 0) {
        throw new Error(`${i + 1}. satırda miktar 0'dan büyük olmalıdır.`)
      }
      if (!item.tasinir_kodu || !String(item.tasinir_kodu).trim()) {
        throw new Error(`${i + 1}. satırda taşınır kodu eksiktir.`)
      }
    }

    const statements: InventorySqlStatement[] = [
      {
        sql: `INSERT INTO DATA_TIF (temin_dosya_id, dosya_id, ambar_id, fis_no, fis_tarihi, fis_turu, aciklama, durum)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        params: [
          input.temin_dosya_id,
          input.temin_dosya_id,
          input.ambar_id,
          input.fis_no,
          input.fis_tarihi,
          fisTuru,
          input.aciklama || '',
          durum
        ]
      }
    ]

    const stokState = new Map<
      string,
      { id?: number; toplam_miktar: number; birim_fiyat: number; existsInDb: boolean; insertedInTx: boolean }
    >()

    for (const item of kalemler) {
      if (!item?.kalem_adi) continue

      const miktar = Number(item.miktar) || 0
      const birimFiyat = Number(item.birim_fiyat) || 0
      const toplamTutar = miktar * birimFiyat

      statements.push({
        sql: `INSERT INTO DATA_TIF_Kalem (tif_id, temin_kalem_id, kalem_adi, miktar, olcu_birimi, birim_fiyat, tasinir_kodu)
              VALUES (?, ?, ?, ?, ?, ?, ?)`,
        params: [
          { __txRef: 'ROOT_ID' },
          item.temin_kalem_id || null,
          item.kalem_adi,
          miktar,
          item.olcu_birimi || '',
          birimFiyat,
          item.tasinir_kodu || ''
        ]
      })

      statements.push({
        sql: `INSERT INTO DATA_AmbarHareket (
                ambar_id, temin_dosya_id, hareket_turu, tasinir_kodu, kalem_adi,
                miktar, olcu_birimi, birim_fiyat, toplam_tutar, belge_turu,
                belge_no, kisi_veya_birim, raf_lokasyon, lot_no, son_kullanma_tarihi, aciklama
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        params: [
          input.ambar_id,
          input.temin_dosya_id,
          fisTuru,
          item.tasinir_kodu || '',
          item.kalem_adi,
          miktar,
          item.olcu_birimi || '',
          birimFiyat,
          toplamTutar,
          fisTuru === 'cikis' ? 'TIF_CIKIS' : 'TIF_GIRIS',
          input.fis_no,
          input.kisi_veya_birim || '',
          input.raf_lokasyon || '',
          input.lot_no || '',
          input.son_kullanma_tarihi || null,
          input.aciklama || 'Temin dosyasından otomatik TİF aktarımı'
        ]
      })

      let current = stokState.get(item.kalem_adi)
      if (!current) {
        const existingRows = await this.sqlExecutor.query<ExistingStokRow>(
          'SELECT * FROM DATA_AmbarStok WHERE ambar_id = ? AND kalem_adi = ?',
          [input.ambar_id, item.kalem_adi]
        )
        if (existingRows.length > 0) {
          current = {
            id: existingRows[0].id,
            toplam_miktar: existingRows[0].toplam_miktar || 0,
            birim_fiyat: existingRows[0].birim_fiyat || 0,
            existsInDb: true,
            insertedInTx: false
          }
        } else {
          current = {
            toplam_miktar: 0,
            birim_fiyat: 0,
            existsInDb: false,
            insertedInTx: false
          }
        }
        stokState.set(item.kalem_adi, current)
      }

      if (current.existsInDb && current.id !== undefined) {
        current.toplam_miktar += miktar
        current.birim_fiyat = birimFiyat || current.birim_fiyat || 0
        statements.push({
          sql: `UPDATE DATA_AmbarStok
                SET toplam_miktar = ?,
                    birim_fiyat = ?,
                    tasinir_kodu = COALESCE(NULLIF(?, ''), tasinir_kodu),
                    son_guncelleme = CURRENT_TIMESTAMP
                WHERE id = ?`,
          params: [current.toplam_miktar, current.birim_fiyat, item.tasinir_kodu || '', current.id]
        })
      } else if (!current.insertedInTx) {
        current.toplam_miktar = miktar
        current.birim_fiyat = birimFiyat
        current.insertedInTx = true
        statements.push({
          sql: `INSERT INTO DATA_AmbarStok (
                  ambar_id, tasinir_kodu, kalem_adi, olcu_birimi, toplam_miktar, birim_fiyat
                ) VALUES (?, ?, ?, ?, ?, ?)`,
          params: [
            input.ambar_id,
            item.tasinir_kodu || '',
            item.kalem_adi,
            item.olcu_birimi || '',
            miktar,
            birimFiyat
          ]
        })
      } else {
        current.toplam_miktar += miktar
        current.birim_fiyat = birimFiyat || current.birim_fiyat || 0
        statements.push({
          sql: `UPDATE DATA_AmbarStok
                SET toplam_miktar = ?,
                    birim_fiyat = ?,
                    tasinir_kodu = COALESCE(NULLIF(?, ''), tasinir_kodu),
                    son_guncelleme = CURRENT_TIMESTAMP
                WHERE ambar_id = ? AND kalem_adi = ?`,
          params: [
            current.toplam_miktar,
            current.birim_fiyat,
            item.tasinir_kodu || '',
            input.ambar_id,
            item.kalem_adi
          ]
        })
      }
    }

    await this.sqlExecutor.transaction(statements)
    const [createdTif] = await this.sqlExecutor.query<{ id: number }>(
      'SELECT id FROM DATA_TIF WHERE temin_dosya_id = ? AND ambar_id = ? AND fis_no = ? ORDER BY id DESC LIMIT 1',
      [input.temin_dosya_id, input.ambar_id, input.fis_no]
    )
    return { tifId: createdTif?.id ?? null }
  }

  async deleteTif(tifId: number): Promise<{ deleted: true }> {
    await this.sqlExecutor.transaction([
      {
        sql: 'DELETE FROM DATA_TIF_Kalem WHERE tif_id = ?',
        params: [tifId]
      },
      {
        sql: 'DELETE FROM DATA_TIF WHERE id = ?',
        params: [tifId]
      }
    ])
    return { deleted: true }
  }

  async updateTifDurum(id: number, durum: TifDurum): Promise<{ updated: true }> {
    await this.sqlExecutor.transaction([
      {
        sql: 'UPDATE DATA_TIF SET durum = ? WHERE id = ?',
        params: [durum, id]
      }
    ])
    return { updated: true }
  }
}

