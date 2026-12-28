import {
  IPC_PROCUREMENT_CHANNELS,
  SqliteMeasureUnitRepository,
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
  const repo = new SqliteMeasureUnitRepository(sqlExecutor)

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.OLCUBIRIMI_LIST, (event) =>
    handleSafeMainQuery<OlcuBirimiDto[]>(event, IPC_PROCUREMENT_CHANNELS.OLCUBIRIMI_LIST, () =>
      repo.listUnits()
    )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.OLCUBIRIMI_SAVE,
    (event, birim: Partial<OlcuBirimiDto>) =>
      handleSafeMainQuery<{ changes: number }>(
        event,
        IPC_PROCUREMENT_CHANNELS.OLCUBIRIMI_SAVE,
        () => repo.saveUnit(birim)
      )
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.OLCUBIRIMI_DELETE, (event, payload: { id: number }) =>
    handleSafeMainQuery<{ deleted: boolean }>(
      event,
      IPC_PROCUREMENT_CHANNELS.OLCUBIRIMI_DELETE,
      () => repo.deleteUnit(payload.id)
    )
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.BIRIM_DONUSUM_LIST, (event) =>
    handleSafeMainQuery<BirimDonusumDto[]>(
      event,
      IPC_PROCUREMENT_CHANNELS.BIRIM_DONUSUM_LIST,
      () => repo.listConversions()
    )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.BIRIM_DONUSUM_SAVE,
    (event, donusum: Partial<BirimDonusumDto>) =>
      handleSafeMainQuery<{ changes: number }>(
        event,
        IPC_PROCUREMENT_CHANNELS.BIRIM_DONUSUM_SAVE,
        () => repo.saveConversion(donusum)
      )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.BIRIM_DONUSUM_DELETE,
    (event, payload: { id: number }) =>
      handleSafeMainQuery<{ deleted: boolean }>(
        event,
        IPC_PROCUREMENT_CHANNELS.BIRIM_DONUSUM_DELETE,
        () => repo.deleteConversion(payload.id)
      )
  )
}
