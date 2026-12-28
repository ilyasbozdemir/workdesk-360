import {
  IPC_PROCUREMENT_CHANNELS,
  type IpcMainLike,
  type PozItemDto
} from '@temin360/direct-procurement-core'
import type { MainSqlExecutor } from '../infrastructure/MainSqlExecutor'

export interface PozlarIpcDeps {
  targetIpc: IpcMainLike
  sqlExecutor: MainSqlExecutor
  handleSafeMainQuery: <T>(
    event: unknown,
    channel: string,
    fn: () => Promise<T>
  ) => Promise<any>
}

function buildPozInsertParams(kayit: Omit<PozItemDto, 'id'>): unknown[] {
  const year = new Date().getFullYear()
  const barkod = kayit.barkod_id || `POZ-${Date.now()}-${Math.floor(Math.random() * 10000)}`
  return [
    barkod,
    kayit.kalem_adi || kayit.poz_tanimi || kayit.poz_no,
    'Yapım',
    kayit.birim || 'm²',
    kayit.birim || 'm²',
    kayit.poz_no,
    kayit.eski_poz_no || null,
    kayit.fasikul || null,
    kayit.poz_tipi || 'Analiz',
    kayit.poz_yili || year,
    kayit.poz_tanimi || kayit.kalem_adi || '',
    kayit.poz_grubu_ref_id || null,
    kayit.yapi_sinifi || null,
    kayit.fiyat_donemi || `${year}/1`,
    kayit.okas_kodu || null,
    kayit.poz_kurumu || kayit.kategori || 'ÇŞB',
    kayit.ozelligi || kayit.poz_tanimi || null,
    kayit.notlar || null,
    Number(kayit.birim_fiyat) || 0,
    typeof kayit.birim_fiyatlar === 'string'
      ? kayit.birim_fiyatlar
      : kayit.birim_fiyatlar
        ? JSON.stringify(kayit.birim_fiyatlar)
        : null,
    kayit.kdv_orani ?? 20,
    kayit.aktif_mi ?? 1
  ]
}

const INSERT_POZ_SQL = `
  INSERT INTO TANIM_Kalem (
    barkod_id, kalem_adi, tipi, birim, olcu_birimi,
    poz_no, eski_poz_no, fasikul, poz_tipi, poz_yili, poz_tanimi, poz_grubu_ref_id,
    yapi_sinifi, fiyat_donemi, okas_kodu, kategori,
    ozelligi, notlar, birim_fiyat, birim_fiyatlar, kdv_orani, aktif_mi
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`

export function registerPozlarIpc(deps: PozlarIpcDeps): void {
  const { targetIpc, sqlExecutor, handleSafeMainQuery } = deps

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.POZ_LIST, (event) =>
    handleSafeMainQuery<PozItemDto[]>(
      event,
      IPC_PROCUREMENT_CHANNELS.POZ_LIST,
      async () => {
        return await sqlExecutor.query<PozItemDto>(
          "SELECT * FROM TANIM_Kalem WHERE tipi = 'Yapım' OR (poz_no IS NOT NULL AND poz_no != '') ORDER BY poz_no ASC"
        )
      }
    )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.POZ_ADD,
    (event, kayit: Omit<PozItemDto, 'id'>) =>
      handleSafeMainQuery<{ changes: number }>(
        event,
        IPC_PROCUREMENT_CHANNELS.POZ_ADD,
        async () => {
          await sqlExecutor.transaction([
            { sql: INSERT_POZ_SQL, params: buildPozInsertParams(kayit) }
          ])
          return { changes: 1 }
        }
      )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.POZ_UPDATE,
    (event, payload: { id: number; data: Partial<PozItemDto> }) =>
      handleSafeMainQuery<{ changes: number }>(
        event,
        IPC_PROCUREMENT_CHANNELS.POZ_UPDATE,
        async () => {
          const { id, data } = payload
          const year = new Date().getFullYear()
          await sqlExecutor.transaction([
            {
              sql: `UPDATE TANIM_Kalem SET
                kalem_adi = ?, birim = ?, olcu_birimi = ?,
                poz_no = ?, eski_poz_no = ?, fasikul = ?, poz_tipi = ?,
                poz_yili = ?, poz_tanimi = ?, poz_grubu_ref_id = ?,
                yapi_sinifi = ?, fiyat_donemi = ?, okas_kodu = ?, kategori = ?,
                ozelligi = ?, notlar = ?, birim_fiyat = ?, birim_fiyatlar = ?,
                kdv_orani = ?, aktif_mi = ?
              WHERE id = ?`,
              params: [
                data.kalem_adi || data.poz_tanimi || data.poz_no,
                data.birim || 'm²',
                data.birim || 'm²',
                data.poz_no,
                data.eski_poz_no || null,
                data.fasikul || null,
                data.poz_tipi || 'Analiz',
                data.poz_yili || year,
                data.poz_tanimi || data.kalem_adi || '',
                data.poz_grubu_ref_id || null,
                data.yapi_sinifi || null,
                data.fiyat_donemi || `${year}/1`,
                data.okas_kodu || null,
                data.poz_kurumu || data.kategori || 'ÇŞB',
                data.ozelligi || data.poz_tanimi || null,
                data.notlar || null,
                Number(data.birim_fiyat) || 0,
                data.birim_fiyatlar || null,
                data.kdv_orani ?? 20,
                data.aktif_mi ?? 1,
                id
              ]
            }
          ])
          return { changes: 1 }
        }
      )
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.POZ_DELETE, (event, payload: { id: number }) =>
    handleSafeMainQuery<{ deleted: boolean }>(
      event,
      IPC_PROCUREMENT_CHANNELS.POZ_DELETE,
      async () => {
        await sqlExecutor.transaction([
          { sql: 'DELETE FROM TANIM_Kalem WHERE id = ?', params: [payload.id] }
        ])
        return { deleted: true }
      }
    )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.POZ_BULK_ADD,
    (event, payload: { items: Array<Omit<PozItemDto, 'id'>> }) =>
      handleSafeMainQuery<{ successCount: number; total: number }>(
        event,
        IPC_PROCUREMENT_CHANNELS.POZ_BULK_ADD,
        async () => {
          const items = Array.isArray(payload?.items) ? payload.items : []
          const statements = items
            .filter((k) => Boolean(k?.poz_no?.trim() || k?.kalem_adi?.trim()))
            .map((k) => ({ sql: INSERT_POZ_SQL, params: buildPozInsertParams(k) }))
          if (statements.length > 0) {
            await sqlExecutor.transaction(statements)
          }
          return { successCount: statements.length, total: items.length }
        }
      )
  )
}
