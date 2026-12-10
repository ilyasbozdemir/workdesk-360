import type Database from 'better-sqlite3'
import type {
  CheckFaturaDuplicateInput,
  CreateFaturaInput,
  CreateFaturaResult,
  FaturaDuplicateCheckResult,
  FaturaDuplicateGroup,
  FaturaRecord
} from '../../../shared/types/fatura'
import {
  buildAndNormalizeFaturaNo,
  normalizeDecimalAmount,
  normalizeVkn
} from './faturaValidation'
import { parseFaturaNoParts } from '../../../shared/utils/faturaHesaplama'

export class FaturaRepository {
  constructor(private readonly db: Database.Database) {}

  /**
   * Önceden girilmiş faturaları silmeden, seri_kodu / sira_no alanları boş kalan
   * kayıtları mevcut fatura_no_normalize değerinden geriye dönük besler.
   */
  backfillSeriAndSira(): number {
    const rows = this.db
      .prepare(
        `SELECT id, fatura_no_normalize, fatura_no_orijinal, seri_kodu, sira_no
         FROM faturalar
         WHERE seri_kodu IS NULL OR seri_kodu = '' OR sira_no IS NULL OR sira_no = ''`
      )
      .all() as Array<{
      id: number
      fatura_no_normalize: string
      fatura_no_orijinal: string
      seri_kodu: string | null
      sira_no: string | null
    }>

    if (rows.length === 0) return 0

    const updateStmt = this.db.prepare(
      `UPDATE faturalar
       SET seri_kodu = COALESCE(NULLIF(seri_kodu, ''), ?),
           sira_no = COALESCE(NULLIF(sira_no, ''), ?)
       WHERE id = ?`
    )

    let updated = 0
    const tx = this.db.transaction(() => {
      for (const r of rows) {
        const parts = parseFaturaNoParts(r.fatura_no_normalize || r.fatura_no_orijinal)
        if (parts.seri && parts.sira) {
          updateStmt.run(parts.seri, parts.sira, r.id)
          updated++
        }
      }
    })
    tx()
    return updated
  }

  ensureKdvColumnsAndBackfill(): void {
    const cols = this.db.prepare(`PRAGMA table_info(faturalar)`).all() as Array<{ name: string }>
    const colNames = new Set(cols.map((c) => c.name))
    let added = false
    if (!colNames.has('kdv_durumu')) {
      this.db.exec(`ALTER TABLE faturalar ADD COLUMN kdv_durumu TEXT NOT NULL DEFAULT 'HARIC'`)
      added = true
    }
    if (!colNames.has('kdv_orani')) {
      this.db.exec(`ALTER TABLE faturalar ADD COLUMN kdv_orani REAL NOT NULL DEFAULT 20`)
      added = true
    }
    if (!added) {
      // Backfill only rows where kdv_orani is NULL or KDV=0 still has default 20
      const pending = this.db
        .prepare(
          `SELECT id, ara_toplam, kdv_toplam, genel_toplam, kdv_durumu, kdv_orani
           FROM faturalar
           WHERE kdv_durumu IS NULL OR kdv_durumu = '' OR kdv_orani IS NULL`
        )
        .all() as Array<{
        id: number
        ara_toplam: string
        kdv_toplam: string
        genel_toplam: string
        kdv_durumu: string | null
        kdv_orani: number | null
      }>
      if (pending.length === 0) return
      const upd = this.db.prepare(
        `UPDATE faturalar SET kdv_durumu = ?, kdv_orani = ? WHERE id = ?`
      )
      const tx = this.db.transaction(() => {
        for (const r of pending) {
          const ara = Number(r.ara_toplam) || 0
          const kdv = Number(r.kdv_toplam) || 0
          const genel = Number(r.genel_toplam) || 0
          let rate = 20
          if (kdv === 0 && genel > 0) rate = 0
          else if (ara > 0 && kdv > 0) rate = Math.round((kdv / ara) * 100)
          upd.run(r.kdv_durumu || 'HARIC', r.kdv_orani ?? rate, r.id)
        }
      })
      tx()
      return
    }

    const allRows = this.db
      .prepare(`SELECT id, ara_toplam, kdv_toplam, genel_toplam FROM faturalar`)
      .all() as Array<{ id: number; ara_toplam: string; kdv_toplam: string; genel_toplam: string }>
    if (allRows.length === 0) return
    const upd = this.db.prepare(`UPDATE faturalar SET kdv_durumu = ?, kdv_orani = ? WHERE id = ?`)
    const tx = this.db.transaction(() => {
      for (const r of allRows) {
        const ara = Number(r.ara_toplam) || 0
        const kdv = Number(r.kdv_toplam) || 0
        const genel = Number(r.genel_toplam) || 0
        let rate = 20
        if (kdv === 0 && genel > 0) rate = 0
        else if (ara > 0 && kdv > 0) rate = Math.round((kdv / ara) * 100)
        upd.run('HARIC', rate, r.id)
      }
    })
    tx()
  }

  list(filter?: { temin_dosya_id?: number; durum?: 'AKTIF' | 'IPTAL' }): FaturaRecord[] {
    this.ensureKdvColumnsAndBackfill()
    this.backfillSeriAndSira()
    const conditions: string[] = []
    const params: unknown[] = []

    if (filter?.temin_dosya_id !== undefined) {
      conditions.push('temin_dosya_id = ?')
      params.push(filter.temin_dosya_id)
    }
    if (filter?.durum) {
      conditions.push('durum = ?')
      params.push(filter.durum)
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : ''
    return this.db
      .prepare(`SELECT * FROM faturalar ${whereClause} ORDER BY fatura_tarihi DESC, id DESC`)
      .all(...params) as FaturaRecord[]
  }

  checkDuplicate(input: CheckFaturaDuplicateInput): FaturaDuplicateCheckResult {
    try {
      const vkn = normalizeVkn(input.tedarikci_vkn)
      const built = buildAndNormalizeFaturaNo({
        faturaTuru: input.fatura_turu,
        faturaTarihi: input.fatura_tarihi,
        seriKodu: input.seri_kodu,
        siraNo: input.sira_no,
        faturaNoOrijinal: input.fatura_no_orijinal
      })

      const hardDuplicate =
        (this.db
          .prepare(
            `SELECT * FROM faturalar
             WHERE durum = 'AKTIF' AND tedarikci_vkn = ? AND fatura_yili = ? AND fatura_no_normalize = ?
             LIMIT 1`
          )
          .get(vkn, built.faturaYili, built.normalize) as FaturaRecord | undefined) ?? null

      let similarInvoices: FaturaRecord[] = []
      if (input.genel_toplam && String(input.genel_toplam).trim() !== '') {
        const toplam = normalizeDecimalAmount(input.genel_toplam, 'Genel toplam')
        similarInvoices = this.db
          .prepare(
            `SELECT * FROM faturalar
             WHERE durum = 'AKTIF'
               AND tedarikci_vkn = ?
               AND fatura_tarihi = ?
               AND genel_toplam = ?
               AND fatura_no_normalize != ?
             ORDER BY id DESC`
          )
          .all(vkn, input.fatura_tarihi.trim(), toplam, built.normalize) as FaturaRecord[]
      }

      return {
        success: true,
        hardDuplicate,
        similarInvoices,
        normalizedNo: built.normalize,
        faturaYili: built.faturaYili
      }
    } catch (err: unknown) {
      return {
        success: false,
        hardDuplicate: null,
        similarInvoices: [],
        normalizedNo: '',
        faturaYili: 0,
        error: err instanceof Error ? err.message : String(err)
      }
    }
  }

  create(input: CreateFaturaInput): CreateFaturaResult {
    let vkn: string
    let built: ReturnType<typeof buildAndNormalizeFaturaNo>
    let araToplam: string
    let kdvToplam: string
    let genelToplam: string

    try {
      vkn = normalizeVkn(input.tedarikci_vkn)
      built = buildAndNormalizeFaturaNo({
        faturaTuru: input.fatura_turu,
        faturaTarihi: input.fatura_tarihi,
        seriKodu: input.seri_kodu,
        siraNo: input.sira_no,
        faturaNoOrijinal: input.fatura_no_orijinal
      })
      araToplam = normalizeDecimalAmount(input.ara_toplam ?? '0.00', 'Ara toplam')
      kdvToplam = normalizeDecimalAmount(input.kdv_toplam ?? '0.00', 'KDV toplamı')
      genelToplam = normalizeDecimalAmount(input.genel_toplam, 'Genel toplam')
    } catch (err: unknown) {
      return {
        success: false,
        code: 'VALIDATION_ERROR',
        error: err instanceof Error ? err.message : String(err)
      }
    }

    try {
      this.ensureKdvColumnsAndBackfill()
      const kdvDurumu = input.kdv_durumu === 'DAHIL' ? 'DAHIL' : 'HARIC'
      const kdvOrani =
        input.kdv_orani !== undefined && Number.isFinite(Number(input.kdv_orani))
          ? Number(input.kdv_orani)
          : Number(kdvToplam) === 0
            ? 0
            : Number(araToplam) > 0
              ? Math.round((Number(kdvToplam) / Number(araToplam)) * 100)
              : 20

      const tx = this.db.transaction((): CreateFaturaResult => {
        const hardDuplicate =
          (this.db
            .prepare(
              `SELECT * FROM faturalar
               WHERE durum = 'AKTIF' AND tedarikci_vkn = ? AND fatura_yili = ? AND fatura_no_normalize = ?
               LIMIT 1`
            )
            .get(vkn, built.faturaYili, built.normalize) as FaturaRecord | undefined) ?? null

        if (hardDuplicate) {
          return {
            success: false,
            code: 'DUPLICATE_INVOICE',
            hardDuplicate,
            error: `Bu tedarikçi (${vkn}) için ${built.faturaYili} yılına ait "${built.normalize}" numaralı aktif bir fatura zaten kayıtlı.`
          }
        }

        const similarInvoices = this.db
          .prepare(
            `SELECT * FROM faturalar
             WHERE durum = 'AKTIF'
               AND tedarikci_vkn = ?
               AND fatura_tarihi = ?
               AND genel_toplam = ?
               AND fatura_no_normalize != ?
             ORDER BY id DESC`
          )
          .all(vkn, input.fatura_tarihi.trim(), genelToplam, built.normalize) as FaturaRecord[]

        if (similarInvoices.length > 0 && !input.confirmSimilar) {
          return {
            success: false,
            code: 'SIMILAR_INVOICE_WARNING',
            similarInvoices,
            error: 'Aynı tedarikçi, fatura tarihi ve tutara sahip farklı numaralı aktif fatura bulundu. Devam etmek için onaylayın.'
          }
        }

        const info = this.db
          .prepare(
            `INSERT INTO faturalar (
              temin_dosya_id, firma_id, tedarikci_vkn, tedarikci_unvan,
              fatura_turu, seri_kodu, fatura_yili, sira_no,
              fatura_no_orijinal, fatura_no_normalize, fatura_tarihi,
              ara_toplam, kdv_toplam, genel_toplam, kdv_durumu, kdv_orani, aciklama, durum
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'AKTIF')`
          )
          .run(
            input.temin_dosya_id ?? null,
            input.firma_id ?? null,
            vkn,
            input.tedarikci_unvan?.trim() || null,
            input.fatura_turu,
            built.seriKodu,
            built.faturaYili,
            built.siraNo,
            built.orijinal,
            built.normalize,
            input.fatura_tarihi.trim(),
            araToplam,
            kdvToplam,
            genelToplam,
            kdvDurumu,
            kdvOrani,
            input.aciklama?.trim() || null
          )

        const created = this.db
          .prepare('SELECT * FROM faturalar WHERE id = ?')
          .get(info.lastInsertRowid) as FaturaRecord

        return {
          success: true,
          fatura: created,
          similarInvoices: similarInvoices.length > 0 ? similarInvoices : undefined
        }
      })

      return tx()
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      if (msg.includes('UNIQUE constraint failed')) {
        return {
          success: false,
          code: 'DUPLICATE_INVOICE',
          error: `Mükerrer fatura engellendi (veritabanı tekillik kısıtı): ${built.normalize}`
        }
      }
      return {
        success: false,
        code: 'DB_ERROR',
        error: msg
      }
    }
  }

  cancel(id: number, reason?: string): { success: boolean; fatura?: FaturaRecord; error?: string } {
    const info = this.db
      .prepare(
        `UPDATE faturalar
         SET durum = 'IPTAL',
             iptal_nedeni = ?,
             iptal_tarihi = datetime('now'),
             updated_at = datetime('now')
         WHERE id = ? AND durum = 'AKTIF'`
      )
      .run(reason?.trim() || 'Kullanıcı tarafından iptal edildi', id)

    if (info.changes === 0) {
      return { success: false, error: 'Aktif fatura kaydı bulunamadı veya zaten iptal edilmiş.' }
    }

    const updated = this.db
      .prepare('SELECT * FROM faturalar WHERE id = ?')
      .get(id) as FaturaRecord
    return { success: true, fatura: updated }
  }

  /**
   * Mevcut kayıtlarda mükerrer aktif fatura olup olmadığını sessizce silmeden raporlar.
   */
  scanDuplicates(): FaturaDuplicateGroup[] {
    const dupKeys = this.db
      .prepare(
        `SELECT tedarikci_vkn, fatura_yili, fatura_no_normalize, COUNT(*) as count
         FROM faturalar
         WHERE durum = 'AKTIF'
         GROUP BY tedarikci_vkn, fatura_yili, fatura_no_normalize
         HAVING COUNT(*) > 1`
      )
      .all() as Array<{
      tedarikci_vkn: string
      fatura_yili: number
      fatura_no_normalize: string
      count: number
    }>

    return dupKeys.map((k) => {
      const records = this.db
        .prepare(
          `SELECT * FROM faturalar
           WHERE durum = 'AKTIF' AND tedarikci_vkn = ? AND fatura_yili = ? AND fatura_no_normalize = ?
           ORDER BY id ASC`
        )
        .all(k.tedarikci_vkn, k.fatura_yili, k.fatura_no_normalize) as FaturaRecord[]
      return { ...k, records }
    })
  }
}
