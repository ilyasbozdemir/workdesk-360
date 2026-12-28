import {
  IPC_PROCUREMENT_CHANNELS,
  type IpcMainLike,
  type OkasKodDto
} from '@temin360/direct-procurement-core'
import type { MainSqlExecutor } from '../infrastructure/MainSqlExecutor'

export interface OkasKodIpcDeps {
  targetIpc: IpcMainLike
  sqlExecutor: MainSqlExecutor
  handleSafeMainQuery: <T>(
    event: unknown,
    channel: string,
    fn: () => Promise<T>
  ) => Promise<any>
}

export function registerOkasKodIpc(deps: OkasKodIpcDeps): void {
  const { targetIpc, sqlExecutor, handleSafeMainQuery } = deps

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.OKASKOD_LIST, (event) =>
    handleSafeMainQuery<OkasKodDto[]>(
      event,
      IPC_PROCUREMENT_CHANNELS.OKASKOD_LIST,
      async () => {
        return await sqlExecutor.query<OkasKodDto>(
          'SELECT * FROM TANIM_OkasKod ORDER BY kod ASC'
        )
      }
    )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.OKASKOD_ADD,
    (event, kayit: Omit<OkasKodDto, 'id'>) =>
      handleSafeMainQuery<{ changes: number }>(
        event,
        IPC_PROCUREMENT_CHANNELS.OKASKOD_ADD,
        async () => {
          await sqlExecutor.transaction([
            {
              sql: 'INSERT INTO TANIM_OkasKod (kod, bolum, grup, sinif, aciklama) VALUES (?, ?, ?, ?, ?)',
              params: [kayit.kod, kayit.bolum, kayit.grup, kayit.sinif, kayit.aciklama]
            }
          ])
          return { changes: 1 }
        }
      )
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.OKASKOD_DELETE, (event, payload: { id: number }) =>
    handleSafeMainQuery<{ deleted: boolean }>(
      event,
      IPC_PROCUREMENT_CHANNELS.OKASKOD_DELETE,
      async () => {
        await sqlExecutor.transaction([
          { sql: 'DELETE FROM TANIM_OkasKod WHERE id = ?', params: [payload.id] }
        ])
        return { deleted: true }
      }
    )
  )
}
