import {
  IPC_PROCUREMENT_CHANNELS,
  type IpcMainLike
} from '@temin360/direct-procurement-core'
import type { MainSqlExecutor } from '../infrastructure/MainSqlExecutor'

export interface RotaYonetimiIpcDeps {
  targetIpc: IpcMainLike
  sqlExecutor: MainSqlExecutor
  handleSafeMainQuery: <T>(
    event: unknown,
    channel: string,
    fn: () => Promise<T>
  ) => Promise<any>
}

export function registerRotaYonetimiIpc(deps: RotaYonetimiIpcDeps): void {
  const { targetIpc, sqlExecutor, handleSafeMainQuery } = deps

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.ROTA_GET_BOOTSTRAP_DATA,
    (event, payload: { dosyaId?: number | null }) =>
      handleSafeMainQuery(
        event,
        IPC_PROCUREMENT_CHANNELS.ROTA_GET_BOOTSTRAP_DATA,
        async () => {
          const [personel, birimler, kurumRows] = await Promise.all([
            sqlExecutor.query('SELECT * FROM TANIM_Personel WHERE aktif_mi = 1 ORDER BY ad_soyad ASC'),
            sqlExecutor.query('SELECT * FROM TANIM_Birim WHERE aktif_mi = 1 ORDER BY birim_adi ASC'),
            sqlExecutor.query('SELECT * FROM TANIM_Kurum LIMIT 1')
          ])

          let dosya: Record<string, any> | null = null
          let komisyonlar: Array<Record<string, any>> = []

          const dosyaId = payload?.dosyaId ? Number(payload.dosyaId) : null
          if (dosyaId && Number.isFinite(dosyaId)) {
            const dRows = await sqlExecutor.query(
              'SELECT * FROM DATA_TeminDosyasi WHERE id = ?',
              [dosyaId]
            )
            dosya = (dRows[0] as Record<string, any>) ?? null
            if (dosya) {
              try {
                komisyonlar = await sqlExecutor.query(
                  `SELECT tk.*,
                          COALESCE(NULLIF(tk.ad_soyad, ''), NULLIF(p.ad_soyad, ''), '') as resolved_ad_soyad,
                          p.unvan as personel_unvan,
                          COALESCE(NULLIF(tk.birim, ''), NULLIF(p.birim, ''), '') as resolved_birim
                   FROM DATA_TeminKomisyon tk
                   LEFT JOIN TANIM_Personel p ON (
                     (tk.personel_id IS NOT NULL AND tk.personel_id > 0 AND tk.personel_id = p.id)
                     OR
                     ((tk.personel_id IS NULL OR tk.personel_id = 0) AND LOWER(TRIM(tk.ad_soyad)) = LOWER(TRIM(p.ad_soyad)))
                   )
                   WHERE tk.temin_dosya_id = ? AND (tk.belgede_goster = 1 OR tk.belgede_goster IS NULL)
                   ORDER BY tk.id ASC`,
                  [dosyaId]
                )
              } catch (err) {
                console.warn('Dosya komisyon üyeleri yüklenemedi:', err)
              }
            }
          }

          return {
            personel,
            birimler,
            kurum: (kurumRows[0] as Record<string, any>) ?? null,
            dosya,
            komisyonlar
          }
        }
      )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.ROTA_AUTO_LINK_DOSYA_BIRIM,
    (
      event,
      payload: {
        dosyaId: number
        birimAdi: string
        antetEkSatir: string
        sunumMakami: string
        ihtiyacYeriEki: string
      }
    ) =>
      handleSafeMainQuery(
        event,
        IPC_PROCUREMENT_CHANNELS.ROTA_AUTO_LINK_DOSYA_BIRIM,
        async () => {
          await sqlExecutor.transaction([
            {
              sql: `INSERT INTO TANIM_Birim (ad, birim_adi, antet_ek_satir, sunum_makami, ihtiyac_yeri_eki, aktif_mi)
                    VALUES (?, ?, ?, ?, ?, 1)`,
              params: [
                payload.birimAdi,
                payload.birimAdi,
                payload.antetEkSatir,
                payload.sunumMakami,
                payload.ihtiyacYeriEki
              ]
            }
          ])
          const idRows = await sqlExecutor.query<{ id: number }>(
            'SELECT last_insert_rowid() as id'
          )
          const newBirimId = Number(idRows[0]?.id ?? 0)
          if (newBirimId <= 0) return { birim: null }

          await sqlExecutor.transaction([
            {
              sql: 'UPDATE DATA_TeminDosyasi SET birim_id = ? WHERE id = ? AND (birim_id IS NULL OR birim_id = 0)',
              params: [newBirimId, payload.dosyaId]
            }
          ])

          return {
            birim: {
              id: newBirimId,
              birim_adi: payload.birimAdi,
              antet_ek_satir: payload.antetEkSatir,
              sunum_makami: payload.sunumMakami,
              ihtiyac_yeri_eki: payload.ihtiyacYeriEki,
              aktif_mi: 1
            }
          }
        }
      )
  )
}
