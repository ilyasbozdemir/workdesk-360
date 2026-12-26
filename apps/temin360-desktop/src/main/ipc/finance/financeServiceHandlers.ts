import { ipcMain } from 'electron'
import { decryptQueryResultRows } from '@dt/database'
import { workspaceManager } from '../../database/workspace'
import { workspaceKeyring } from '../../security/workspaceKeyring'
import { validateIpcSender } from '../utils/senderGuard'

export interface IncomingProcurementItem {
  id: number
  dosyaNo: string
  konu: string
  harcamaBirimi: string
  aliciTur: string
  kazananFirma: string
  kazananVergiNo: string
  kazananIban: string
  brutTutar: number
  damgaVergisi: number
  kararPulu: number
  kdvTevkifati: number
  netOdenecek: number
  butceTertibi: string
  durumAsamaId: number
  status: string
  tarih: string
  notlar: string
  sozlesmeYapilacakMi: number
}

export interface DirectPaymentPayload {
  dosyaId: number
  faturaNo: string
  faturaTarihi: string
  brutTutar: number
  damgaVergisi: number
  kararPulu: number
  kdvTevkifat: number
  netTutar: number
  maliNot?: string
}

export function registerFinanceServiceHandlers(): void {
  /**
   * Gelen Doğrudan Temin Dosyaları Listesi (`finance:get-incoming-procurements`)
   */
  ipcMain.handle('finance:get-incoming-procurements', async (event): Promise<IncomingProcurementItem[]> => {
    validateIpcSender(event, 'finance:get-incoming-procurements')
    try {
      const db = workspaceManager.getDb()
      const sql = `
        SELECT 
          d.id,
          COALESCE(d.temin_no, '#' || d.id) as dosyaNo,
          COALESCE(d.konu, 'Doğrudan Temin Dosyası') as konu,
          COALESCE(d.harcama_birimi, b.ad, 'Harcama Birimi') as harcamaBirimi,
          COALESCE(d.tur, 'mal') as aliciTur,
          COALESCE(
            f.unvan,
            (SELECT tf.unvan FROM DATA_TeminFirma tf WHERE tf.temin_dosya_id = d.id AND tf.teklif_durumu = 'Kazandı' LIMIT 1),
            (SELECT tf2.unvan FROM DATA_TeminFirma tf2 WHERE tf2.temin_dosya_id = d.id AND COALESCE(tf2.teklif_toplami_kurus, 0) > 0 ORDER BY tf2.teklif_toplami_kurus ASC, tf2.id ASC LIMIT 1),
            'Yüklenici Belirlenmedi'
          ) as kazananFirma,
          COALESCE(
            f.vergi_no,
            (SELECT f2.vergi_no FROM DATA_TeminFirma tf JOIN TANIM_Firma f2 ON f2.id = tf.firma_id WHERE tf.temin_dosya_id = d.id AND tf.teklif_durumu = 'Kazandı' LIMIT 1),
            (SELECT f3.vergi_no FROM DATA_TeminFirma tf2 JOIN TANIM_Firma f3 ON f3.id = tf2.firma_id WHERE tf2.temin_dosya_id = d.id AND COALESCE(tf2.teklif_toplami_kurus, 0) > 0 ORDER BY tf2.teklif_toplami_kurus ASC, tf2.id ASC LIMIT 1),
            '-'
          ) as kazananVergiNo,
          COALESCE(
            (SELECT bh.iban FROM TANIM_FirmaBankaHesabi bh WHERE bh.firma_id = f.id AND bh.varsayilan_mi = 1 AND bh.aktif_mi = 1 LIMIT 1),
            f.iban,
            f.hesap_no,
            '-'
          ) as kazananIban,
          COALESCE(
            NULLIF(d.yaklasik_maliyet, 0),
            (SELECT ROUND(tf.teklif_toplami_kurus / 100.0, 2) FROM DATA_TeminFirma tf WHERE tf.temin_dosya_id = d.id AND tf.teklif_durumu = 'Kazandı' LIMIT 1),
            (SELECT ROUND(MIN(tf2.teklif_toplami_kurus) / 100.0, 2) FROM DATA_TeminFirma tf2 WHERE tf2.temin_dosya_id = d.id AND COALESCE(tf2.teklif_toplami_kurus, 0) > 0),
            0
          ) as brutTutar,
          COALESCE(d.kesinti_damga, 0) as damgaVergisi,
          0 as kararPulu,
          COALESCE(d.kesinti_kdv_tevkifat, 0) as kdvTevkifati,
          COALESCE(d.net_odenen, 0) as netOdenecek,
          COALESCE(d.butce_kodu, '03.2.1.01') as butceTertibi,
          COALESCE(d.durum_asama_id, 1) as durumAsamaId,
          d.status,
          COALESCE(d.temin_tarihi, d.tarih, d.dosya_acilis_tarihi, DATE('now')) as tarih,
          COALESCE(d.notlar, '') as notlar,
          COALESCE(d.sozlesme_yapilacak_mi, 0) as sozlesmeYapilacakMi
        FROM DATA_TeminDosyasi d
        LEFT JOIN TANIM_Firma f ON d.firma_id = f.id
        LEFT JOIN TANIM_Birim b ON d.birim_id = b.id
        WHERE (d.is_deleted = 0 OR d.is_deleted IS NULL)
        ORDER BY d.id DESC
      `
      const rows = db.prepare(sql).all() as Record<string, unknown>[]
      return decryptQueryResultRows(rows, workspaceKeyring.getActiveKeys()) as unknown as IncomingProcurementItem[]
    } catch (err: any) {
      console.warn('[FinanceService] get-incoming-procurements error:', err?.message || err)
      return []
    }
  })

  /**
   * Bütçe Ödenek Özeti (`finance:get-budget-summary`)
   */
  ipcMain.handle('finance:get-budget-summary', async (event) => {
    validateIpcSender(event, 'finance:get-budget-summary')
    try {
      const db = workspaceManager.getDb()
      const sql = `
        SELECT 
          o.id,
          COALESCE(o.butce_kodu, '03.2.1.01') as kod,
          COALESCE(o.butce_kalemi, o.aciklama, 'Genel Bütçe Tertibi') as ad,
          COALESCE(o.yillik_odenek, 0) as baslangicOdenegi,
          COALESCE((
            SELECT SUM(CASE WHEN d.status = 'tamamlandi' OR d.durum_asama_id = 4 THEN COALESCE(d.net_odenen, d.yaklasik_maliyet) ELSE 0 END)
            FROM DATA_TeminDosyasi d
            WHERE (d.is_deleted = 0 OR d.is_deleted IS NULL)
              AND (d.odenek_kalemi LIKE '%' || o.butce_kodu || '%' OR d.odenek_tertibi LIKE '%' || o.butce_kodu || '%')
          ), 0) as harcanan,
          COALESCE((
            SELECT SUM(CASE WHEN (d.status != 'tamamlandi' OR d.status IS NULL) AND (d.durum_asama_id < 4 OR d.durum_asama_id IS NULL) THEN COALESCE(d.yaklasik_maliyet, 0) ELSE 0 END)
            FROM DATA_TeminDosyasi d
            WHERE (d.is_deleted = 0 OR d.is_deleted IS NULL)
              AND (d.odenek_kalemi LIKE '%' || o.butce_kodu || '%' OR d.odenek_tertibi LIKE '%' || o.butce_kodu || '%')
          ), 0) as bloke
        FROM TANIM_ButceOdenek o
        ORDER BY o.butce_kodu ASC
      `
      return db.prepare(sql).all()
    } catch (err: any) {
      console.warn('[FinanceService] get-budget-summary error:', err?.message || err)
      return []
    }
  })

  /**
   * Re'sen Ödeme Onaylama ve Tamamlama (`finance:execute-direct-payment`)
   */
  ipcMain.handle('finance:execute-direct-payment', async (event, payload: DirectPaymentPayload) => {
    validateIpcSender(event, 'finance:execute-direct-payment')
    try {
      const db = workspaceManager.getDb()
      if (!payload.dosyaId) throw new Error('Geçersiz dosya ID')

      const updateSql = `
        UPDATE DATA_TeminDosyasi 
        SET 
          status = 'tamamlandi',
          durum_asama_id = 4,
          net_odenen = ?,
          kesinti_damga = ?,
          kesinti_karar_pulu = ?,
          kesinti_kdv_tevkifat = ?,
          notlar = CASE 
            WHEN notlar IS NULL OR notlar = '' THEN ? 
            ELSE notlar || CHAR(10) || ? 
          END,
          updated_at = datetime('now')
        WHERE id = ?
      `
      const maliNotFull = `[5018 Mali Onay ${new Date().toLocaleDateString('tr-TR')}]: Fatura No: ${payload.faturaNo || '-'}, Tutar: ${payload.netTutar} TL${payload.maliNot ? ` - Not: ${payload.maliNot}` : ''}`

      const info = db.prepare(updateSql).run(
        payload.netTutar,
        payload.damgaVergisi,
        payload.kararPulu,
        payload.kdvTevkifat,
        maliNotFull,
        maliNotFull,
        payload.dosyaId
      )

      workspaceManager.recordMutation('DATA_TeminDosyasi', 'update', info.changes)
      if (workspaceManager.isDirty()) {
        workspaceManager.saveDebounced(500)
      }

      return { success: true, changes: info.changes }
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) }
    }
  })

  /**
   * MİF Taslakları Listesi (`accounting:get-mif-drafts`)
   */
  ipcMain.handle('accounting:get-mif-drafts', async (event) => {
    validateIpcSender(event, 'accounting:get-mif-drafts')
    try {
      const db = workspaceManager.getDb()
      const sql = `
        SELECT 
          d.id as dosyaId,
          COALESCE(d.temin_no, '#' || d.id) as dosyaNo,
          COALESCE(d.konu, 'Doğrudan Temin Hak Sahibi Ödemesi') as konu,
          COALESCE(
            f.unvan,
            (SELECT tf.unvan FROM DATA_TeminFirma tf WHERE tf.temin_dosya_id = d.id AND tf.teklif_durumu = 'Kazandı' LIMIT 1),
            (SELECT tf2.unvan FROM DATA_TeminFirma tf2 WHERE tf2.temin_dosya_id = d.id AND COALESCE(tf2.teklif_toplami_kurus, 0) > 0 ORDER BY tf2.teklif_toplami_kurus ASC, tf2.id ASC LIMIT 1),
            'Yüklenici Belirlenmedi'
          ) as alacakliUnvan,
          COALESCE(
            f.vergi_no,
            (SELECT f2.vergi_no FROM DATA_TeminFirma tf JOIN TANIM_Firma f2 ON f2.id = tf.firma_id WHERE tf.temin_dosya_id = d.id AND tf.teklif_durumu = 'Kazandı' LIMIT 1),
            (SELECT f3.vergi_no FROM DATA_TeminFirma tf2 JOIN TANIM_Firma f3 ON f3.id = tf2.firma_id WHERE tf2.temin_dosya_id = d.id AND COALESCE(tf2.teklif_toplami_kurus, 0) > 0 ORDER BY tf2.teklif_toplami_kurus ASC, tf2.id ASC LIMIT 1),
            '-'
          ) as alacakliVkn,
          COALESCE(
            (SELECT bh.iban FROM TANIM_FirmaBankaHesabi bh WHERE bh.firma_id = f.id AND bh.varsayilan_mi = 1 AND bh.aktif_mi = 1 LIMIT 1),
            f.iban,
            f.hesap_no,
            '-'
          ) as alacakliIban,
          COALESCE(
            NULLIF(d.yaklasik_maliyet, 0),
            (SELECT ROUND(tf.teklif_toplami_kurus / 100.0, 2) FROM DATA_TeminFirma tf WHERE tf.temin_dosya_id = d.id AND tf.teklif_durumu = 'Kazandı' LIMIT 1),
            (SELECT ROUND(MIN(tf2.teklif_toplami_kurus) / 100.0, 2) FROM DATA_TeminFirma tf2 WHERE tf2.temin_dosya_id = d.id AND COALESCE(tf2.teklif_toplami_kurus, 0) > 0),
            0
          ) as brutTutar,
          COALESCE(d.kesinti_damga, 0) as damgaVergisi,
          0 as kararPulu,
          COALESCE(d.kesinti_kdv_tevkifat, 0) as kdvTevkifat,
          COALESCE(d.net_odenen, 0) as netOdenecekTutar,
          COALESCE(d.butce_kodu, '03.2.1.01') as butceTertibi,
          d.status,
          COALESCE(d.temin_tarihi, d.tarih, d.dosya_acilis_tarihi, DATE('now')) as tarih
        FROM DATA_TeminDosyasi d
        LEFT JOIN TANIM_Firma f ON d.firma_id = f.id
        WHERE (d.is_deleted = 0 OR d.is_deleted IS NULL)
        ORDER BY d.id DESC
      `
      const rows = db.prepare(sql).all() as Record<string, unknown>[]
      return decryptQueryResultRows(rows, workspaceKeyring.getActiveKeys())
    } catch (err: any) {
      console.warn('[AccountingService] get-mif-drafts error:', err?.message || err)
      return []
    }
  })

  /**
   * ÖEB Taslakları Listesi (`accounting:get-oeb-drafts`)
   */
  ipcMain.handle('accounting:get-oeb-drafts', async (event) => {
    validateIpcSender(event, 'accounting:get-oeb-drafts')
    try {
      const db = workspaceManager.getDb()
      const sql = `
        SELECT 
          d.id as dosyaId,
          COALESCE(d.temin_no, '#' || d.id) as dosyaNo,
          COALESCE(d.harcama_birimi, b.ad, 'Harcama Birimi') as harcamaBirimi,
          COALESCE(
            f.unvan,
            (SELECT tf.unvan FROM DATA_TeminFirma tf WHERE tf.temin_dosya_id = d.id AND tf.teklif_durumu = 'Kazandı' LIMIT 1),
            (SELECT tf2.unvan FROM DATA_TeminFirma tf2 WHERE tf2.temin_dosya_id = d.id AND COALESCE(tf2.teklif_toplami_kurus, 0) > 0 ORDER BY tf2.teklif_toplami_kurus ASC, tf2.id ASC LIMIT 1),
            'Yüklenici Belirlenmedi'
          ) as hakSahibiAdi,
          COALESCE(
            f.vergi_no,
            (SELECT f2.vergi_no FROM DATA_TeminFirma tf JOIN TANIM_Firma f2 ON f2.id = tf.firma_id WHERE tf.temin_dosya_id = d.id AND tf.teklif_durumu = 'Kazandı' LIMIT 1),
            (SELECT f3.vergi_no FROM DATA_TeminFirma tf2 JOIN TANIM_Firma f3 ON f3.id = tf2.firma_id WHERE tf2.temin_dosya_id = d.id AND COALESCE(tf2.teklif_toplami_kurus, 0) > 0 ORDER BY tf2.teklif_toplami_kurus ASC, tf2.id ASC LIMIT 1),
            '-'
          ) as hakSahibiVkn,
          COALESCE(
            (SELECT bh.iban FROM TANIM_FirmaBankaHesabi bh WHERE bh.firma_id = f.id AND bh.varsayilan_mi = 1 AND bh.aktif_mi = 1 LIMIT 1),
            f.iban,
            f.hesap_no,
            '-'
          ) as hakSahibiIban,
          COALESCE(
            NULLIF(d.yaklasik_maliyet, 0),
            (SELECT ROUND(tf.teklif_toplami_kurus / 100.0, 2) FROM DATA_TeminFirma tf WHERE tf.temin_dosya_id = d.id AND tf.teklif_durumu = 'Kazandı' LIMIT 1),
            (SELECT ROUND(MIN(tf2.teklif_toplami_kurus) / 100.0, 2) FROM DATA_TeminFirma tf2 WHERE tf2.temin_dosya_id = d.id AND COALESCE(tf2.teklif_toplami_kurus, 0) > 0),
            0
          ) as brutTutar,
          COALESCE(d.kesinti_damga, 0) as damgaVergisi,
          0 as kararPulu,
          COALESCE(d.kesinti_kdv_tevkifat, 0) as kdvTevkifat,
          COALESCE(d.net_odenen, 0) as netOdenecekTutar,
          COALESCE(d.butce_kodu, '03.2.1.01') as butceTertibi,
          d.status,
          COALESCE(d.temin_tarihi, d.tarih, d.dosya_acilis_tarihi, DATE('now')) as tarih
        FROM DATA_TeminDosyasi d
        LEFT JOIN TANIM_Firma f ON d.firma_id = f.id
        LEFT JOIN TANIM_Birim b ON d.birim_id = b.id
        WHERE (d.is_deleted = 0 OR d.is_deleted IS NULL)
        ORDER BY d.id DESC
      `
      const rows = db.prepare(sql).all() as Record<string, unknown>[]
      return decryptQueryResultRows(rows, workspaceKeyring.getActiveKeys())
    } catch (err: any) {
      console.warn('[AccountingService] get-oeb-drafts error:', err?.message || err)
      return []
    }
  })
}

