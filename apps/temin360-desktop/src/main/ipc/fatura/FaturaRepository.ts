import type Database from 'better-sqlite3'
import {
  decryptQueryResultRow,
  decryptQueryResultRows,
  rewriteParameterizedSqlForCrypto
} from '@dt/database'
import { workspaceKeyring } from '../../security/workspaceKeyring'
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

  private runStmt(sql: string, params: unknown[]) {
    const keys = workspaceKeyring.getActiveKeys()
    const t = rewriteParameterizedSqlForCrypto(sql, params, keys)
    return this.db.prepare(t.sql).run(...t.params)
  }

  private getRow<T = Record<string, unknown>>(sql: string, params: unknown[]): T | undefined {
    const keys = workspaceKeyring.getActiveKeys()
    const t = rewriteParameterizedSqlForCrypto(sql, params, keys)
    const row = this.db.prepare(t.sql).get(...t.params) as Record<string, unknown> | undefined
    return row ? (decryptQueryResultRow(row, keys) as T) : undefined
  }

  private getAll<T = Record<string, unknown>>(sql: string, params: unknown[] = []): T[] {
    const keys = workspaceKeyring.getActiveKeys()
    const t = rewriteParameterizedSqlForCrypto(sql, params, keys)
    const rows = this.db.prepare(t.sql).all(...t.params) as Record<string, unknown>[]
    return decryptQueryResultRows(rows, keys) as T[]
  }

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

  /**
   * Mevcut çalışma alanlarında yalnızca DATA_TeminDosyasi.sablon_tercihleri
   * (kabulTutanaklari / faturalar) içine kaydedilmiş faturaları, mükerrer kayıt
   * oluşturmadan merkezi `faturalar` tablosuna senkronize eder.
   */
  syncFromDosyaSablonTercihleri(): number {
    const hasTable = (name: string): boolean => {
      try {
        const row = this.db
          .prepare(`SELECT name FROM sqlite_master WHERE type = 'table' AND name = ? LIMIT 1`)
          .get(name) as { name?: string } | undefined
        return Boolean(row?.name)
      } catch {
        return false
      }
    }

    if (!hasTable('DATA_TeminDosyasi') || !hasTable('TANIM_Firma')) {
      return 0
    }

    const hasTeminFirma = hasTable('DATA_TeminFirma')

    const toIsoDate = (raw: unknown): string | null => {
      const s = String(raw ?? '').trim()
      if (!s) return null
      if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10)
      const tr = s.match(/^(\d{2})[./-](\d{2})[./-](\d{4})$/)
      if (tr) return `${tr[3]}-${tr[2]}-${tr[1]}`
      return null
    }

    const dossiers = this.db
      .prepare(
        `SELECT id, firma_id, sablon_tercihleri, created_at
         FROM DATA_TeminDosyasi
         WHERE (is_deleted = 0 OR is_deleted IS NULL)
           AND sablon_tercihleri IS NOT NULL
           AND sablon_tercihleri != ''`
      )
      .all() as Array<{
      id: number
      firma_id: number | null
      sablon_tercihleri: string
      created_at: string | null
    }>

    if (dossiers.length === 0) return 0

    let inserted = 0
    const stats = {
      dossiersScanned: dossiers.length,
      dossiersWithPrefs: 0,
      skippedNoWinnerVkn: 0,
      usedPlaceholderVkn: 0,
      upgradedPlaceholderVkn: 0,
      skippedInvalidVkn: 0,
      skippedNoDate: 0,
      skippedInvalidNo: 0,
      skippedAlreadyExists: 0
    }
    const tx = this.db.transaction(() => {
      for (const d of dossiers) {
        let prefs: Record<string, any> | null = null
        try {
          const parsed = JSON.parse(d.sablon_tercihleri)
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
            prefs = parsed
          }
        } catch (err) {
          console.warn(`[FaturaSync] dosyaId=${d.id} sablon_tercihleri JSON parse hatası:`, err)
          continue
        }
        if (!prefs) continue

        const prefsFaturalar = Array.isArray(prefs.faturalar) ? prefs.faturalar : []
        const prefsTutanaklar = Array.isArray(prefs.kabulTutanaklari) ? prefs.kabulTutanaklari : []
        if (prefsFaturalar.length === 0 && prefsTutanaklar.length === 0) continue
        stats.dossiersWithPrefs++

        const winner =
          (hasTeminFirma
            ? this.getRow<{ firma_id?: number | null; vergi_no?: string | null; unvan?: string | null }>(
                `SELECT tf.firma_id, f.vergi_no, COALESCE(NULLIF(tf.unvan, ''), f.unvan) AS unvan
                 FROM DATA_TeminFirma tf
                 LEFT JOIN TANIM_Firma f ON f.id = tf.firma_id
                 WHERE tf.temin_dosya_id = ? AND tf.teklif_durumu = 'Kazandı'
                 ORDER BY tf.id DESC
                 LIMIT 1`,
                [d.id]
              )
            : undefined) ||
          (d.firma_id
            ? this.getRow<{ firma_id?: number | null; vergi_no?: string | null; unvan?: string | null }>(
                `SELECT id AS firma_id, vergi_no, unvan FROM TANIM_Firma WHERE id = ? LIMIT 1`,
                [d.firma_id]
              )
            : undefined)

        const resolvedFirmaId = winner?.firma_id ?? d.firma_id ?? null
        let vkn: string
        if (!winner?.vergi_no) {
          if (resolvedFirmaId) {
            vkn = `FIRMA-${resolvedFirmaId}`
            stats.usedPlaceholderVkn++
          } else {
            stats.skippedNoWinnerVkn++
            console.info(
              `[FaturaSync] ATLANDI dosyaId=${d.id}: kazanan firma ve vergi_no bulunamadı (prefs.faturalar=${prefsFaturalar.length}, prefs.kabulTutanaklari=${prefsTutanaklar.length})`
            )
            continue
          }
        } else {
          try {
            vkn = normalizeVkn(winner.vergi_no)
            if (resolvedFirmaId) {
              const upd = this.runStmt(
                `UPDATE OR IGNORE faturalar
                 SET tedarikci_vkn = ?, updated_at = datetime('now')
                 WHERE firma_id = ? AND tedarikci_vkn = ?`,
                [vkn, resolvedFirmaId, `FIRMA-${resolvedFirmaId}`]
              )
              if (upd.changes > 0) {
                stats.upgradedPlaceholderVkn += upd.changes
                console.info(
                  `[FaturaSync] VKN GÜNCELLENDİ firmaId=${resolvedFirmaId} -> ${vkn} (${upd.changes} kayıt)`
                )
              }
            }
          } catch (err) {
            stats.skippedInvalidVkn++
            console.warn(
              `[FaturaSync] ATLANDI dosyaId=${d.id}: geçersiz VKN "${winner.vergi_no}" ->`,
              err instanceof Error ? err.message : String(err)
            )
            continue
          }
        }

        const seenNorm = new Set<string>()
        const candidates: Array<{
          faturaNo: string
          faturaTarihi: string | null
          araToplam: unknown
          kdvToplam: unknown
          genelToplam: unknown
          kdvOrani: unknown
          aciklama: string
        }> = []

        for (const f of prefsFaturalar) {
          const fatNo = String(f?.faturaNo ?? '').trim()
          if (!fatNo) continue
          const key = fatNo.replace(/[\s\-/.\\_]+/g, '').toUpperCase()
          if (seenNorm.has(key)) continue
          seenNorm.add(key)
          candidates.push({
            faturaNo: fatNo,
            faturaTarihi: toIsoDate(f?.faturaTarihi),
            araToplam: f?.matrah ?? 0,
            kdvToplam: f?.kdvTutari ?? 0,
            genelToplam: f?.firmaTutar ?? f?.toplam ?? 0,
            kdvOrani: f?.kdvOrani ?? 20,
            aciklama: 'Dosya fatura kaydından otomatik senkronize edildi'
          })
        }

        for (const t of prefsTutanaklar) {
          const fatNo = String(t?.faturaNo ?? '').trim()
          if (!fatNo) continue
          const key = fatNo.replace(/[\s\-/.\\_]+/g, '').toUpperCase()
          if (seenNorm.has(key)) continue
          seenNorm.add(key)
          candidates.push({
            faturaNo: fatNo,
            faturaTarihi: toIsoDate(t?.faturaTarihi || t?.tarih),
            araToplam: t?.matrah ?? 0,
            kdvToplam: t?.kdvTutari ?? 0,
            genelToplam: t?.tutar ?? 0,
            kdvOrani: 20,
            aciklama: 'Kabul tutanağından otomatik senkronize edildi'
          })
        }

        for (const c of candidates) {
          const fatTarihi = c.faturaTarihi || toIsoDate(d.created_at)
          if (!fatTarihi) {
            stats.skippedNoDate++
            console.info(
              `[FaturaSync] ATLANDI dosyaId=${d.id} faturaNo="${c.faturaNo}": fatura tarihi çözümlenemedi`
            )
            continue
          }

          const cleanedNo = c.faturaNo.replace(/[\s\-/.\\_]+/g, '').toUpperCase()
          const isEInvoice = /^[A-Z0-9]{3}\d{4}\d{1,9}$/.test(cleanedNo)
          const faturaTuru = isEInvoice
            ? cleanedNo.startsWith('EAR')
              ? 'E_ARSIV'
              : 'E_FATURA'
            : 'KAGIT'

          let built: ReturnType<typeof buildAndNormalizeFaturaNo>
          try {
            built = buildAndNormalizeFaturaNo({
              faturaTuru,
              faturaTarihi: fatTarihi,
              faturaNoOrijinal: c.faturaNo
            })
          } catch (err) {
            stats.skippedInvalidNo++
            console.warn(
              `[FaturaSync] ATLANDI dosyaId=${d.id} faturaNo="${c.faturaNo}" tur=${faturaTuru} tarih=${fatTarihi}:`,
              err instanceof Error ? err.message : String(err)
            )
            continue
          }

          const existing = this.getRow<{ id: number; temin_dosya_id: number | null; durum: string }>(
            `SELECT id, temin_dosya_id, durum FROM faturalar
             WHERE durum = 'AKTIF' AND tedarikci_vkn = ? AND fatura_yili = ? AND fatura_no_normalize = ?
             LIMIT 1`,
            [vkn, built.faturaYili, built.normalize]
          )
          if (existing) {
            stats.skippedAlreadyExists++
            if (existing.temin_dosya_id !== d.id) {
              console.info(
                `[FaturaSync] MEVCUT (FARKLI DOSYA) dosyaId=${d.id} vkn=${vkn} yil=${built.faturaYili} no=${built.normalize} -> faturalar.id=${existing.id} (temin_dosya_id=${existing.temin_dosya_id ?? 'null'})`
              )
            }
            continue
          }

          let araToplam = '0.00'
          let kdvToplam = '0.00'
          let genelToplam = '0.00'
          try {
            araToplam = normalizeDecimalAmount(c.araToplam as any, 'Ara toplam')
            kdvToplam = normalizeDecimalAmount(c.kdvToplam as any, 'KDV toplamı')
            genelToplam = normalizeDecimalAmount(c.genelToplam as any, 'Genel toplam')
          } catch {
            // default 0.00
          }

          const kdvOrani = Number.isFinite(Number(c.kdvOrani)) ? Number(c.kdvOrani) : 20

          const info = this.runStmt(
            `INSERT OR IGNORE INTO faturalar (
              temin_dosya_id, firma_id, tedarikci_vkn, tedarikci_unvan,
              fatura_turu, seri_kodu, fatura_yili, sira_no,
              fatura_no_orijinal, fatura_no_normalize, fatura_tarihi,
              ara_toplam, kdv_toplam, genel_toplam, kdv_durumu, kdv_orani, aciklama, durum
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'AKTIF')`,
            [
              d.id,
              resolvedFirmaId,
              vkn,
              winner?.unvan?.trim() || null,
              faturaTuru,
              built.seriKodu,
              built.faturaYili,
              built.siraNo,
              built.orijinal,
              built.normalize,
              fatTarihi,
              araToplam,
              kdvToplam,
              genelToplam,
              'HARIC',
              kdvOrani,
              c.aciklama
            ]
          )
          if (info.changes > 0) {
            inserted++
            console.info(
              `[FaturaSync] EKLENDİ dosyaId=${d.id} vkn=${vkn} yil=${built.faturaYili} no=${built.normalize} tutar=${genelToplam}`
            )
          }
        }
      }
    })

    tx()
    if (
      inserted > 0 ||
      stats.skippedNoWinnerVkn > 0 ||
      stats.skippedInvalidVkn > 0 ||
      stats.skippedNoDate > 0 ||
      stats.skippedInvalidNo > 0 ||
      stats.skippedAlreadyExists > 0
    ) {
      console.info('[FaturaSync] Özet:', { ...stats, inserted })
    }
    return inserted
  }

  list(filter?: { temin_dosya_id?: number; durum?: 'AKTIF' | 'IPTAL' }): FaturaRecord[] {
    this.ensureKdvColumnsAndBackfill()
    const synced = this.syncFromDosyaSablonTercihleri()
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
    const rows = this.getAll<FaturaRecord>(
      `SELECT * FROM faturalar ${whereClause} ORDER BY fatura_tarihi DESC, id DESC`,
      params
    )

    if (rows.length === 0) {
      const totalRow = this.db
        .prepare(`SELECT COUNT(*) AS total FROM faturalar`)
        .get() as { total: number } | undefined
      console.info('[FaturaRepository.list] 0 kayıt döndü', {
        filter: filter ?? {},
        syncedFromPrefs: synced,
        totalInFaturalarTable: totalRow?.total ?? 0
      })
    } else {
      console.info('[FaturaRepository.list] Sonuç:', {
        filter: filter ?? {},
        syncedFromPrefs: synced,
        count: rows.length
      })
    }

    return rows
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
        this.getRow<FaturaRecord>(
          `SELECT * FROM faturalar
           WHERE durum = 'AKTIF' AND tedarikci_vkn = ? AND fatura_yili = ? AND fatura_no_normalize = ?
           LIMIT 1`,
          [vkn, built.faturaYili, built.normalize]
        ) ?? null

      let similarInvoices: FaturaRecord[] = []
      if (input.genel_toplam && String(input.genel_toplam).trim() !== '') {
        const toplam = normalizeDecimalAmount(input.genel_toplam, 'Genel toplam')
        similarInvoices = this.getAll<FaturaRecord>(
          `SELECT * FROM faturalar
           WHERE durum = 'AKTIF'
             AND tedarikci_vkn = ?
             AND fatura_tarihi = ?
             AND genel_toplam = ?
             AND fatura_no_normalize != ?
           ORDER BY id DESC`,
          [vkn, input.fatura_tarihi.trim(), toplam, built.normalize]
        )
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
          this.getRow<FaturaRecord>(
            `SELECT * FROM faturalar
             WHERE durum = 'AKTIF' AND tedarikci_vkn = ? AND fatura_yili = ? AND fatura_no_normalize = ?
             LIMIT 1`,
            [vkn, built.faturaYili, built.normalize]
          ) ?? null

        if (hardDuplicate) {
          return {
            success: false,
            code: 'DUPLICATE_INVOICE',
            hardDuplicate,
            error: `Bu tedarikçi (${vkn}) için ${built.faturaYili} yılına ait "${built.normalize}" numaralı aktif bir fatura zaten kayıtlı.`
          }
        }

        const similarInvoices = this.getAll<FaturaRecord>(
          `SELECT * FROM faturalar
           WHERE durum = 'AKTIF'
             AND tedarikci_vkn = ?
             AND fatura_tarihi = ?
             AND genel_toplam = ?
             AND fatura_no_normalize != ?
           ORDER BY id DESC`,
          [vkn, input.fatura_tarihi.trim(), genelToplam, built.normalize]
        )

        if (similarInvoices.length > 0 && !input.confirmSimilar) {
          return {
            success: false,
            code: 'SIMILAR_INVOICE_WARNING',
            similarInvoices,
            error: 'Aynı tedarikçi, fatura tarihi ve tutara sahip farklı numaralı aktif fatura bulundu. Devam etmek için onaylayın.'
          }
        }

        const info = this.runStmt(
          `INSERT INTO faturalar (
            temin_dosya_id, firma_id, tedarikci_vkn, tedarikci_unvan,
            fatura_turu, seri_kodu, fatura_yili, sira_no,
            fatura_no_orijinal, fatura_no_normalize, fatura_tarihi,
            ara_toplam, kdv_toplam, genel_toplam, kdv_durumu, kdv_orani, aciklama, durum
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'AKTIF')`,
          [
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
          ]
        )

        const created = this.getRow<FaturaRecord>('SELECT * FROM faturalar WHERE id = ?', [
          info.lastInsertRowid
        ])!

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

    const updated = this.getRow<FaturaRecord>('SELECT * FROM faturalar WHERE id = ?', [id])!
    return { success: true, fatura: updated }
  }

  /**
   * Mevcut kayıtlarda mükerrer aktif fatura olup olmadığını sessizce silmeden raporlar.
   */
  scanDuplicates(): FaturaDuplicateGroup[] {
    const dupKeys = this.getAll<{
      group_key: string
      tedarikci_vkn: string
      fatura_yili: number
      fatura_no_normalize: string
      count: number
    }>(
      `SELECT COALESCE(tedarikci_vkn_bidx, tedarikci_vkn) AS group_key,
              MIN(tedarikci_vkn) AS tedarikci_vkn,
              fatura_yili,
              fatura_no_normalize,
              COUNT(*) as count
       FROM faturalar
       WHERE durum = 'AKTIF'
       GROUP BY COALESCE(tedarikci_vkn_bidx, tedarikci_vkn), fatura_yili, fatura_no_normalize
       HAVING COUNT(*) > 1`
    )

    return dupKeys.map((k) => {
      const records = this.getAll<FaturaRecord>(
        `SELECT * FROM faturalar
         WHERE durum = 'AKTIF'
           AND COALESCE(tedarikci_vkn_bidx, tedarikci_vkn) = ?
           AND fatura_yili = ?
           AND fatura_no_normalize = ?
         ORDER BY id ASC`,
        [k.group_key, k.fatura_yili, k.fatura_no_normalize]
      )
      return {
        tedarikci_vkn: k.tedarikci_vkn,
        fatura_yili: k.fatura_yili,
        fatura_no_normalize: k.fatura_no_normalize,
        count: k.count,
        records
      }
    })
  }
}
