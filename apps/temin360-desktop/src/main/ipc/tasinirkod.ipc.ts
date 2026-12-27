import {
  IPC_PROCUREMENT_CHANNELS,
  type IpcMainLike
} from '@temin360/direct-procurement-core'
import type { MainSqlExecutor } from '../infrastructure/MainSqlExecutor'

export interface TasinirKodIpcDeps {
  targetIpc: IpcMainLike
  sqlExecutor: MainSqlExecutor
  handleSafeMainQuery: <T>(
    event: unknown,
    channel: string,
    fn: () => Promise<T>
  ) => Promise<any>
}

export function registerTasinirKodIpc(deps: TasinirKodIpcDeps): void {
  const { targetIpc, sqlExecutor, handleSafeMainQuery } = deps

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.TASINIRKOD_LIST, (event) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.TASINIRKOD_LIST, async () => {
      return await sqlExecutor.query('SELECT * FROM TANIM_TasinirKod ORDER BY tam_kod ASC')
    })
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.TASINIRKOD_ADD,
    (event, kod: Record<string, any>) =>
      handleSafeMainQuery<{ changes: number }>(
        event,
        IPC_PROCUREMENT_CHANNELS.TASINIRKOD_ADD,
        async () => {
          await sqlExecutor.transaction([
            {
              sql: 'INSERT INTO TANIM_TasinirKod (hesap_kodu, duzey_1, duzey_2, duzey_3, duzey_4, duzey_5, tam_kod, aciklama) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
              params: [
                kod.hesap_kodu,
                kod.duzey_1 || null,
                kod.duzey_2 || null,
                kod.duzey_3 || null,
                kod.duzey_4 || null,
                kod.duzey_5 || null,
                kod.tam_kod,
                kod.aciklama
              ]
            }
          ])
          return { changes: 1 }
        }
      )
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.TASINIRKOD_DELETE, (event, payload: { id: number }) =>
    handleSafeMainQuery<{ deleted: boolean }>(
      event,
      IPC_PROCUREMENT_CHANNELS.TASINIRKOD_DELETE,
      async () => {
        await sqlExecutor.transaction([
          { sql: 'DELETE FROM TANIM_TasinirKod WHERE id = ?', params: [payload.id] }
        ])
        return { deleted: true }
      }
    )
  )
}
