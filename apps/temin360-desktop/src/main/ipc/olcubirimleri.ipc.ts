import {
  IPC_PROCUREMENT_CHANNELS,
  type BirimDonusumDto,
  type IpcMainLike,
  type OlcuBirimiDto
} from '@temin360/direct-procurement-core'
import type { MainSqlExecutor } from '../infrastructure/MainSqlExecutor'

export interface OlcuBirimleriIpcDeps {
  targetIpc: IpcMainLike
  sqlExecutor: MainSqlExecutor
  handleSafeMainQuery: <T>(
    event: unknown,
    channel: string,
    fn: () => Promise<T>
  ) => Promise<any>
}

export function registerOlcuBirimleriIpc(deps: OlcuBirimleriIpcDeps): void {
  const { targetIpc, sqlExecutor, handleSafeMainQuery } = deps

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.OLCUBIRIMI_LIST, (event) =>
    handleSafeMainQuery<OlcuBirimiDto[]>(
      event,
      IPC_PROCUREMENT_CHANNELS.OLCUBIRIMI_LIST,
      async () => {
        return await sqlExecutor.query<OlcuBirimiDto>(
          'SELECT * FROM TANIM_OlcuBirimi ORDER BY kategori ASC, temel_birim_mi DESC, ad ASC'
        )
      }
    )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.OLCUBIRIMI_SAVE,
    (event, birim: Partial<OlcuBirimiDto>) =>
      handleSafeMainQuery<{ changes: number }>(
        event,
        IPC_PROCUREMENT_CHANNELS.OLCUBIRIMI_SAVE,
        async () => {
          if (birim.id) {
            await sqlExecutor.transaction([
              {
                sql: `UPDATE TANIM_OlcuBirimi SET
                  ad = ?, kisa_ad = ?, kategori = ?, sembol = ?, donusum_faktoru = ?,
                  temel_birim_mi = ?, donusum_tipi = ?, ondalik_basamak = ?,
                  iliskili_birimler = ?, aciklama = ?, aktif_mi = ?
                WHERE id = ?`,
                params: [
                  birim.ad,
                  birim.kisa_ad || null,
                  birim.kategori || 'Adet/Miktar',
                  birim.sembol || null,
                  birim.donusum_faktoru ?? 1.0,
                  birim.temel_birim_mi ? 1 : 0,
                  birim.donusum_tipi || 'linear',
                  birim.ondalik_basamak ?? 2,
                  birim.iliskili_birimler || null,
                  birim.aciklama || null,
                  birim.aktif_mi ?? 1,
                  birim.id
                ]
              }
            ])
          } else {
            await sqlExecutor.transaction([
              {
                sql: `INSERT INTO TANIM_OlcuBirimi (
                  ad, kisa_ad, kategori, sembol, donusum_faktoru,
                  temel_birim_mi, donusum_tipi, ondalik_basamak,
                  iliskili_birimler, aciklama, aktif_mi
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                params: [
                  birim.ad,
                  birim.kisa_ad || null,
                  birim.kategori || 'Adet/Miktar',
                  birim.sembol || null,
                  birim.donusum_faktoru ?? 1.0,
                  birim.temel_birim_mi ? 1 : 0,
                  birim.donusum_tipi || 'linear',
                  birim.ondalik_basamak ?? 2,
                  birim.iliskili_birimler || null,
                  birim.aciklama || null,
                  birim.aktif_mi ?? 1
                ]
              }
            ])
          }
          return { changes: 1 }
        }
      )
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.OLCUBIRIMI_DELETE, (event, payload: { id: number }) =>
    handleSafeMainQuery<{ deleted: boolean }>(
      event,
      IPC_PROCUREMENT_CHANNELS.OLCUBIRIMI_DELETE,
      async () => {
        const birimRows = await sqlExecutor.query<{ ad: string }>(
          'SELECT ad FROM TANIM_OlcuBirimi WHERE id = ?',
          [payload.id]
        )
        if (birimRows.length > 0) {
          const countRows = await sqlExecutor.query<{ count: number }>(
            'SELECT COUNT(*) as count FROM TANIM_Kalem WHERE birim = ?',
            [birimRows[0].ad]
          )
          const count = Number(countRows[0]?.count ?? 0)
          if (count > 0) {
            throw new Error(
              'Bu ölçü birimi ' +
                count +
                ' adet malzemede kullanıldığı için silinemez! Bunun yerine "Pasif" duruma getirebilirsiniz.'
            )
          }
        }
        await sqlExecutor.transaction([
          { sql: 'DELETE FROM TANIM_OlcuBirimi WHERE id = ?', params: [payload.id] }
        ])
        return { deleted: true }
      }
    )
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.BIRIM_DONUSUM_LIST, (event) =>
    handleSafeMainQuery<BirimDonusumDto[]>(
      event,
      IPC_PROCUREMENT_CHANNELS.BIRIM_DONUSUM_LIST,
      async () => {
        return await sqlExecutor.query<BirimDonusumDto>(
          `SELECT d.*,
                  kb.ad as kaynak_ad, kb.kisa_ad as kaynak_kisa_ad,
                  hb.ad as hedef_ad, hb.kisa_ad as hedef_kisa_ad
           FROM TANIM_BirimDonusum d
           JOIN TANIM_OlcuBirimi kb ON d.kaynak_birim_id = kb.id
           JOIN TANIM_OlcuBirimi hb ON d.hedef_birim_id = hb.id
           ORDER BY d.id DESC`
        )
      }
    )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.BIRIM_DONUSUM_SAVE,
    (event, donusum: Partial<BirimDonusumDto>) =>
      handleSafeMainQuery<{ changes: number }>(
        event,
        IPC_PROCUREMENT_CHANNELS.BIRIM_DONUSUM_SAVE,
        async () => {
          if (donusum.id) {
            await sqlExecutor.transaction([
              {
                sql: `UPDATE TANIM_BirimDonusum SET
                  kaynak_birim_id = ?, hedef_birim_id = ?, donusum_faktoru = ?,
                  formul = ?, ters_formul = ?, aciklama = ?, aktif_mi = ?
                WHERE id = ?`,
                params: [
                  donusum.kaynak_birim_id,
                  donusum.hedef_birim_id,
                  donusum.donusum_faktoru ?? null,
                  donusum.formul || null,
                  donusum.ters_formul || null,
                  donusum.aciklama || null,
                  donusum.aktif_mi ?? 1,
                  donusum.id
                ]
              }
            ])
          } else {
            await sqlExecutor.transaction([
              {
                sql: `INSERT INTO TANIM_BirimDonusum (
                  kaynak_birim_id, hedef_birim_id, donusum_faktoru,
                  formul, ters_formul, aciklama, aktif_mi
                ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
                params: [
                  donusum.kaynak_birim_id,
                  donusum.hedef_birim_id,
                  donusum.donusum_faktoru ?? null,
                  donusum.formul || null,
                  donusum.ters_formul || null,
                  donusum.aciklama || null,
                  donusum.aktif_mi ?? 1
                ]
              }
            ])
          }
          return { changes: 1 }
        }
      )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.BIRIM_DONUSUM_DELETE,
    (event, payload: { id: number }) =>
      handleSafeMainQuery<{ deleted: boolean }>(
        event,
        IPC_PROCUREMENT_CHANNELS.BIRIM_DONUSUM_DELETE,
        async () => {
          await sqlExecutor.transaction([
            { sql: 'DELETE FROM TANIM_BirimDonusum WHERE id = ?', params: [payload.id] }
          ])
          return { deleted: true }
        }
      )
  )
}
