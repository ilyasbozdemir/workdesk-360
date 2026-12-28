import {
  IPC_PROCUREMENT_CHANNELS,
  SqlitePersonnelRepository,
  type IpcMainLike,
  type PersonelUnvanGecmisiDto,
  type PersonelWithRolesInputDto
} from '@temin360/direct-procurement-core'
import type { MainSqlExecutor } from '../infrastructure/MainSqlExecutor'

export interface PersonelIpcDeps {
  targetIpc: IpcMainLike
  sqlExecutor: MainSqlExecutor
  handleSafeMainQuery: <T>(
    event: unknown,
    channel: string,
    fn: () => Promise<T>
  ) => Promise<any>
}

export function registerPersonelIpc(deps: PersonelIpcDeps): void {
  const { targetIpc, sqlExecutor, handleSafeMainQuery } = deps
  const repo = new SqlitePersonnelRepository(sqlExecutor)

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.PERSONEL_LIST, (event) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.PERSONEL_LIST, () => repo.list())
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.PERSONEL_LIST_ROLLER, (event) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.PERSONEL_LIST_ROLLER, () =>
      repo.listRoller()
    )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.PERSONEL_LIST_UNVAN_GECMISI,
    (event, payload: { personelId?: number }) =>
      handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.PERSONEL_LIST_UNVAN_GECMISI, () =>
        repo.listUnvanGecmisi(payload?.personelId)
      )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.PERSONEL_GET_UNVAN_AT_DATE,
    (event, payload: { personelId: number; targetDate?: string | null }) =>
      handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.PERSONEL_GET_UNVAN_AT_DATE, () =>
        repo.getUnvanAtDate(payload.personelId, payload.targetDate)
      )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.PERSONEL_ADD,
    (event, personel: PersonelWithRolesInputDto) =>
      handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.PERSONEL_ADD, () => repo.add(personel))
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.PERSONEL_UPDATE,
    (event, personel: PersonelWithRolesInputDto & { id: number }) =>
      handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.PERSONEL_UPDATE, () =>
        repo.update(personel)
      )
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.PERSONEL_DELETE, (event, payload: { id: number }) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.PERSONEL_DELETE, () =>
      repo.delete(payload.id)
    )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.PERSONEL_ADD_UNVAN_GECMISI,
    (event, item: Omit<PersonelUnvanGecmisiDto, 'id' | 'created_at' | 'updated_at'>) =>
      handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.PERSONEL_ADD_UNVAN_GECMISI, () =>
        repo.addUnvanGecmisi(item)
      )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.PERSONEL_UPDATE_UNVAN_GECMISI,
    (event, item: Partial<PersonelUnvanGecmisiDto> & { id: number }) =>
      handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.PERSONEL_UPDATE_UNVAN_GECMISI, () =>
        repo.updateUnvanGecmisi(item)
      )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.PERSONEL_DELETE_UNVAN_GECMISI,
    (event, payload: { id: number }) =>
      handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.PERSONEL_DELETE_UNVAN_GECMISI, () =>
        repo.deleteUnvanGecmisi(payload.id)
      )
  )
}
