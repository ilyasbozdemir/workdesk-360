import {
  IPC_PROCUREMENT_CHANNELS,
  type IpcMainLike
} from '@temin360/direct-procurement-core'
import type { MainSqlExecutor } from '../infrastructure/MainSqlExecutor'

export interface RaporlarIpcDeps {
  targetIpc: IpcMainLike
  sqlExecutor: MainSqlExecutor
  handleSafeMainQuery: <T>(
    event: unknown,
    channel: string,
    fn: () => Promise<T>
  ) => Promise<any>
}

export function registerRaporlarIpc(deps: RaporlarIpcDeps): void {
  const { targetIpc, sqlExecutor, handleSafeMainQuery } = deps

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.RAPORLAR_META, (event) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.RAPORLAR_META, async () => {
      const yearRows = await sqlExecutor.query<{ butce_yili: string | number }>(
        'SELECT DISTINCT butce_yili FROM DATA_TeminDosyasi WHERE butce_yili IS NOT NULL ORDER BY butce_yili DESC'
      )
      const birimler = await sqlExecutor.query<{ id: number; ad: string }>(
        'SELECT id, ad FROM TANIM_Birim WHERE aktif_mi = 1 ORDER BY ad ASC'
      )
      const years =
        yearRows.length > 0
          ? yearRows.map((r) => String(r.butce_yili))
          : [new Date().getFullYear().toString(), '2025', '2024']
      return { years, birimler }
    })
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.RAPORLAR_DOSYA_LIST,
    (event, payload: { tarihEsasi?: 'temin' | 'acilis' }) =>
      handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.RAPORLAR_DOSYA_LIST, async () => {
        const dateCol =
          payload?.tarihEsasi === 'acilis'
            ? 'COALESCE(d.dosya_acilis_tarihi, substr(d.created_at, 1, 10))'
            : 'COALESCE(d.temin_tarihi, d.dosya_acilis_tarihi, substr(d.created_at, 1, 10))'

        return await sqlExecutor.query(
          `SELECT
            d.id,
            COALESCE(NULLIF(d.temin_no, ''), '#' || d.id) as dosya_no,
            d.temin_no,
            COALESCE(NULLIF(d.konu, ''), 'İsimsiz Alım') as is_adi,
            d.konu,
            d.tur,
            COALESCE(NULLIF(d.tur, ''), 'mal') as alim_turu,
            d.temin_tarihi,
            d.dosya_acilis_tarihi,
            ${dateCol} as aktif_tarih,
            d.butce_yili,
            COALESCE(d.butce_kodu, d.e_butce, '') as odenek_tertibi,
            COALESCE(b.birim_adi, b.ad, d.birim, d.harcama_birimi, '') as birim,
            d.birim_id,
            COALESCE(d.status, 'devam_ediyor') as durum,
            COALESCE(d.ihale_sekli, '4734 Sayılı Kanun Md. 22/d') as madde,
            d.created_at,
            COALESCE(d.yaklasik_maliyet, 0) as yaklasik_maliyet,
            COALESCE(d.net_odenen, 0) as net_odenen,
            COALESCE(
              (
                SELECT ROUND(f.teklif_toplami_kurus / 100.0, 2)
                FROM DATA_TeminFirma f
                WHERE f.temin_dosya_id = d.id AND f.teklif_durumu = 'Kazandı' AND COALESCE(f.aktif_mi, 1) = 1
                LIMIT 1
              ),
              d.net_odenen,
              d.yaklasik_maliyet,
              0
            ) as toplam_tutar,
            (
              SELECT COALESCE(tf.unvan, f.unvan)
              FROM DATA_TeminFirma f
              LEFT JOIN TANIM_Firma tf ON tf.id = f.firma_id
              WHERE f.temin_dosya_id = d.id AND f.teklif_durumu = 'Kazandı' AND COALESCE(f.aktif_mi, 1) = 1
              LIMIT 1
            ) as kazanan_firma,
            (
              SELECT tf.vergi_no
              FROM DATA_TeminFirma f
              LEFT JOIN TANIM_Firma tf ON tf.id = f.firma_id
              WHERE f.temin_dosya_id = d.id AND f.teklif_durumu = 'Kazandı' AND COALESCE(f.aktif_mi, 1) = 1
              LIMIT 1
            ) as kazanan_vkn
          FROM DATA_TeminDosyasi d
          LEFT JOIN TANIM_Birim b ON d.birim_id = b.id
          WHERE (d.is_deleted = 0 OR d.is_deleted IS NULL)
          ORDER BY d.id DESC`
        )
      })
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.RAPORLAR_DOKUMAN_LIST, (event) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.RAPORLAR_DOKUMAN_LIST, async () => {
      return await sqlExecutor.query(
        `SELECT
          b.id,
          b.temin_dosya_id,
          COALESCE(d.dosya_no, d.temin_no, '#' || d.id) as ihale_no,
          COALESCE(d.is_adi, d.dosya_adi, d.konu, 'İsimsiz İhale / Temin') as ihale_adi,
          b.belge_adi as dosya_adi,
          b.dosya_yolu,
          b.imzali_dosya_yolu,
          b.is_signed,
          COALESCE(b.belge_tarihi, b.created_at, d.temin_tarihi, d.created_at) as eklenme_tarihi,
          d.butce_yili,
          d.birim
        FROM DATA_TeminBelge b
        LEFT JOIN DATA_TeminDosyasi d ON (d.id = b.temin_dosya_id OR d.id = b.dosya_id)
        WHERE (d.is_deleted = 0 OR d.is_deleted IS NULL)
        ORDER BY b.id DESC`
      )
    })
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.RAPORLAR_DOKUMAN_DOSYA_OPTIONS, (event) =>
    handleSafeMainQuery(
      event,
      IPC_PROCUREMENT_CHANNELS.RAPORLAR_DOKUMAN_DOSYA_OPTIONS,
      async () => {
        return await sqlExecutor.query<{ id: number; dosya_no: string; is_adi: string }>(
          `SELECT id, COALESCE(dosya_no, temin_no, '#' || id) as dosya_no, COALESCE(is_adi, dosya_adi, konu, 'İsimsiz') as is_adi
           FROM DATA_TeminDosyasi WHERE is_deleted = 0 ORDER BY id DESC`
        )
      }
    )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.RAPORLAR_DOKUMAN_ADD,
    (
      event,
      payload: { dosyaId: number; belgeAdi: string; dosyaYolu: string; belgeTarihi: string }
    ) =>
      handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.RAPORLAR_DOKUMAN_ADD, async () => {
        await sqlExecutor.transaction([
          {
            sql: `INSERT INTO DATA_TeminBelge (temin_dosya_id, dosya_id, belge_adi, dosya_yolu, belge_tarihi)
                  VALUES (?, ?, ?, ?, ?)`,
            params: [
              Number(payload.dosyaId),
              Number(payload.dosyaId),
              payload.belgeAdi.trim(),
              payload.dosyaYolu.trim(),
              payload.belgeTarihi
            ]
          }
        ])
        return { changes: 1 }
      })
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.RAPORLAR_DOKUMAN_DELETE,
    (event, payload: { id: number }) =>
      handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.RAPORLAR_DOKUMAN_DELETE, async () => {
        await sqlExecutor.transaction([
          { sql: 'DELETE FROM DATA_TeminBelge WHERE id = ?', params: [payload.id] }
        ])
        return { deleted: true }
      })
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.RAPORLAR_MUHTEVIYAT_BUNDLE, (event) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.RAPORLAR_MUHTEVIYAT_BUNDLE, async () => {
      const dosyalar = await sqlExecutor.query(
        `SELECT
          d.id,
          COALESCE(NULLIF(d.temin_no, ''), '#' || d.id) as dosya_no,
          d.temin_no,
          COALESCE(NULLIF(d.konu, ''), 'İsimsiz Temin') as is_adi,
          d.konu,
          COALESCE(b.birim_adi, b.ad, d.birim, d.harcama_birimi, 'Genel İdare') as birim,
          d.birim_id,
          COALESCE(NULLIF(d.tur, ''), 'mal') as alim_turu,
          COALESCE(d.butce_yili, CAST(strftime('%Y', COALESCE(d.dosya_acilis_tarihi, d.created_at, 'now')) AS INTEGER)) as butce_yili,
          COALESCE(d.status, 'devam_ediyor') as durum,
          COALESCE(d.yaklasik_maliyet, 0) as yaklasik_maliyet,
          COALESCE(d.net_odenen, 0) as net_odenen,
          d.firma_id
        FROM DATA_TeminDosyasi d
        LEFT JOIN TANIM_Birim b ON d.birim_id = b.id
        WHERE (d.is_deleted = 0 OR d.is_deleted IS NULL)
        ORDER BY d.id DESC`
      )
      const kalemler = await sqlExecutor.query(
        `SELECT
          k.id,
          COALESCE(k.temin_dosya_id, k.dosya_id) as dosya_id,
          COALESCE(k.kalem_adi, 'Kalem') as kalem_adi,
          COALESCE(k.miktar, 1) as miktar,
          COALESCE(k.birim, 'Adet') as birim,
          COALESCE(
            (
              SELECT AVG(t.birim_fiyat)
              FROM DATA_TeminKalemTeklif t
              WHERE t.temin_kalem_id = k.id AND t.birim_fiyat > 0
            ),
            0
          ) as yaklasik_birim_fiyat
        FROM DATA_TeminKalem k
        ORDER BY k.id ASC`
      )
      const firmalar = await sqlExecutor.query(
        `SELECT
          f.id,
          f.firma_id,
          f.temin_dosya_id as dosya_id,
          COALESCE(tf.unvan, f.unvan, 'Firma') as unvan,
          COALESCE(tf.vergi_no, '') as vergi_no,
          ROUND(COALESCE(f.teklif_toplami_kurus, 0) / 100.0, 2) as teklif_tutari,
          CASE WHEN f.teklif_durumu = 'Kazandı' THEN 1 ELSE 0 END as kazanan
        FROM DATA_TeminFirma f
        LEFT JOIN TANIM_Firma tf ON tf.id = f.firma_id
        WHERE COALESCE(f.aktif_mi, 1) = 1
        ORDER BY f.id ASC`
      )
      return { dosyalar, kalemler, firmalar }
    })
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.RAPORLAR_BUTCE_ODENEK_BUNDLE,
    (event, payload: { yil: string }) =>
      handleSafeMainQuery(
        event,
        IPC_PROCUREMENT_CHANNELS.RAPORLAR_BUTCE_ODENEK_BUNDLE,
        async () => {
          const yil = String(payload?.yil || '2026')
          const odenekler = await sqlExecutor.query(
            'SELECT * FROM TANIM_ButceOdenek WHERE butce_yili = ? ORDER BY butce_kodu ASC',
            [parseInt(yil, 10) || 2026]
          )
          const harcamalar = await sqlExecutor.query<{ kod: string; toplam: number }>(
            `SELECT
              COALESCE(d.odenek_kalemi, d.odenek_tertibi, '03.2.1.01') as kod,
              SUM(COALESCE((SELECT SUM(miktar * birim_fiyat) FROM DATA_TeminKalem WHERE (temin_dosya_id = d.id OR dosya_id = d.id)), 0)) as toplam
             FROM DATA_TeminDosyasi d
             WHERE (d.is_deleted = 0 OR d.is_deleted IS NULL)
               AND (d.butce_yili = ? OR d.tarih LIKE ?)
             GROUP BY kod`,
            [yil, `${yil}%`]
          )
          return { odenekler, harcamalar }
        }
      )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.RAPORLAR_BUTCE_ODENEK_SAVE,
    (event, payload: Record<string, any>) =>
      handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.RAPORLAR_BUTCE_ODENEK_SAVE, async () => {
        if (payload?.id) {
          await sqlExecutor.transaction([
            {
              sql: `UPDATE TANIM_ButceOdenek SET
                      birim_adi = ?, kurumsal_kod = ?, butce_kodu = ?, butce_kalemi = ?,
                      butce_turu = ?, butce_yili = ?, yillik_odenek = ?, aciklama = ?, updated_at = CURRENT_TIMESTAMP
                    WHERE id = ?`,
              params: [
                payload.birim_adi,
                payload.kurumsal_kod,
                payload.butce_kodu,
                payload.butce_kalemi,
                payload.butce_turu,
                payload.butce_yili,
                payload.yillik_odenek,
                payload.aciklama,
                payload.id
              ]
            }
          ])
        } else {
          await sqlExecutor.transaction([
            {
              sql: `INSERT INTO TANIM_ButceOdenek (birim_adi, kurumsal_kod, butce_kodu, butce_kalemi, butce_turu, butce_yili, yillik_odenek, aciklama)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
              params: [
                payload.birim_adi,
                payload.kurumsal_kod,
                payload.butce_kodu,
                payload.butce_kalemi,
                payload.butce_turu,
                payload.butce_yili,
                payload.yillik_odenek,
                payload.aciklama
              ]
            }
          ])
        }
        return { changes: 1 }
      })
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.RAPORLAR_MALZEME_HARCAMA,
    (event, payload: { tarihEsasi?: 'temin' | 'acilis' }) =>
      handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.RAPORLAR_MALZEME_HARCAMA, async () => {
        const dateCol =
          payload?.tarihEsasi === 'acilis'
            ? 'COALESCE(d.dosya_acilis_tarihi, d.tarih)'
            : 'COALESCE(d.temin_tarihi, d.tarih)'
        return await sqlExecutor.query(
          `SELECT
            k.id,
            COALESCE(k.kalem_adi, k.poz_tanimi, 'Belirtilmemiş') as kalem_adi,
            COALESCE(k.miktar, 1) as miktar,
            COALESCE(k.birim, k.olcu_birimi, 'Adet') as birim,
            COALESCE(k.birim_fiyat, 0) as birim_fiyat,
            (COALESCE(k.miktar, 1) * COALESCE(k.birim_fiyat, 0)) as toplam_tutar,
            COALESCE(d.dosya_no, d.temin_no, '#' || d.id) as dosya_no,
            COALESCE(d.is_adi, d.dosya_adi, d.konu, '') as is_adi,
            COALESCE(d.alim_turu, d.tur, 'mal') as alim_turu,
            ${dateCol} as tarih,
            d.butce_yili,
            d.birim as harcama_birimi,
            (
              SELECT COALESCE(tf.unvan, f.unvan)
              FROM DATA_TeminFirma f
              LEFT JOIN TANIM_Firma tf ON tf.id = f.firma_id
              WHERE (f.temin_dosya_id = d.id OR f.dosya_id = d.id) AND (f.secildi = 1 OR f.kazanan = 1)
              LIMIT 1
            ) as kazanan_firma
          FROM DATA_TeminKalem k
          JOIN DATA_TeminDosyasi d ON (d.id = k.temin_dosya_id OR d.id = k.dosya_id)
          WHERE (d.is_deleted = 0 OR d.is_deleted IS NULL)
          ORDER BY k.id DESC`
        )
      })
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.RAPORLAR_OLAY_ORGUSU, (event) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.RAPORLAR_OLAY_ORGUSU, async () => {
      return await sqlExecutor.query(
        `SELECT
          d.id,
          COALESCE(NULLIF(d.temin_no, ''), '#' || d.id) as dosya_no,
          d.temin_no,
          COALESCE(NULLIF(d.konu, ''), 'İsimsiz Temin') as is_adi,
          d.konu,
          COALESCE(b.birim_adi, b.ad, d.birim, d.harcama_birimi, 'Genel İdare') as birim,
          d.birim_id,
          COALESCE(NULLIF(d.tur, ''), 'mal') as alim_turu,
          COALESCE(d.butce_yili, CAST(strftime('%Y', COALESCE(d.dosya_acilis_tarihi, d.created_at, 'now')) AS INTEGER)) as butce_yili,
          d.dosya_acilis_tarihi,
          d.temin_tarihi,
          d.teslim_tarihi,
          d.created_at,
          d.updated_at,
          COALESCE(d.status, 'devam_ediyor') as durum,
          d.status,
          COALESCE(d.yaklasik_maliyet, 0) as yaklasik_maliyet,
          COALESCE(d.net_odenen, 0) as net_odenen,
          (
            SELECT COUNT(k.id)
            FROM DATA_TeminKalem k
            WHERE k.temin_dosya_id = d.id OR k.dosya_id = d.id
          ) as kalem_sayisi,
          (
            SELECT COUNT(f.id)
            FROM DATA_TeminFirma f
            WHERE f.temin_dosya_id = d.id AND COALESCE(f.aktif_mi, 1) = 1
          ) as firma_sayisi,
          COALESCE(
            (
              SELECT COALESCE(tf.unvan, f.unvan)
              FROM DATA_TeminFirma f
              LEFT JOIN TANIM_Firma tf ON tf.id = f.firma_id
              WHERE f.temin_dosya_id = d.id AND f.teklif_durumu = 'Kazandı' AND COALESCE(f.aktif_mi, 1) = 1
              LIMIT 1
            ),
            (
              SELECT tf.unvan FROM TANIM_Firma tf WHERE tf.id = d.firma_id LIMIT 1
            )
          ) as kazanan_firma,
          COALESCE(
            (
              SELECT tf.vergi_no
              FROM DATA_TeminFirma f
              LEFT JOIN TANIM_Firma tf ON tf.id = f.firma_id
              WHERE f.temin_dosya_id = d.id AND f.teklif_durumu = 'Kazandı' AND COALESCE(f.aktif_mi, 1) = 1
              LIMIT 1
            ),
            (
              SELECT tf.vergi_no FROM TANIM_Firma tf WHERE tf.id = d.firma_id LIMIT 1
            )
          ) as kazanan_vkn,
          COALESCE(
            (
              SELECT ROUND(COALESCE(f.teklif_toplami_kurus, 0) / 100.0, 2)
              FROM DATA_TeminFirma f
              WHERE f.temin_dosya_id = d.id AND f.teklif_durumu = 'Kazandı' AND COALESCE(f.aktif_mi, 1) = 1
              LIMIT 1
            ),
            d.net_odenen,
            0
          ) as kazanan_teklif
        FROM DATA_TeminDosyasi d
        LEFT JOIN TANIM_Birim b ON d.birim_id = b.id
        WHERE (d.is_deleted = 0 OR d.is_deleted IS NULL)
        ORDER BY d.id DESC`
      )
    })
  )
}
