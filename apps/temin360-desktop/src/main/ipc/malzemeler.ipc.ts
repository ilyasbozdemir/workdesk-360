import {
  IPC_PROCUREMENT_CHANNELS,
  SqliteMaterialsRepository,
  type IpcMainLike,
  type MalzemeDossierLinkFilterDto,
  type MalzemeKalemDto
} from '@temin360/direct-procurement-core'
import type { MainSqlExecutor } from '../infrastructure/MainSqlExecutor'

export interface MalzemelerIpcDeps {
  targetIpc: IpcMainLike
  sqlExecutor: MainSqlExecutor
  handleSafeMainQuery: <T>(
    event: unknown,
    channel: string,
    fn: () => Promise<T>
  ) => Promise<any>
}

export function registerMalzemelerIpc(deps: MalzemelerIpcDeps): void {
  const { targetIpc, sqlExecutor, handleSafeMainQuery } = deps
  const repo = new SqliteMaterialsRepository(sqlExecutor)

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.MALZEME_LIST, (event) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.MALZEME_LIST, () => repo.list())
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.MALZEME_GET, (event, payload: { id?: number }) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.MALZEME_GET, () =>
      repo.getById(payload?.id)
    )
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.MALZEME_LIST_POZLAR, (event) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.MALZEME_LIST_POZLAR, () =>
      repo.listPozlar()
    )
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.MALZEME_LIST_LINKED_DOSSIER_ROWS, (event) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.MALZEME_LIST_LINKED_DOSSIER_ROWS, () =>
      repo.listLinkedDossierRows()
    )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.MALZEME_COUNT_DOSSIER_LINKS,
    (event, filter: MalzemeDossierLinkFilterDto) =>
      handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.MALZEME_COUNT_DOSSIER_LINKS, () =>
        repo.countDossierLinks(filter)
      )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.MALZEME_CHECK_NAME,
    (event, payload: { excludeId?: number }) =>
      handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.MALZEME_CHECK_NAME, () =>
        repo.checkName(payload?.excludeId)
      )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.MALZEME_CHECK_BARKOD,
    (event, payload: { barkodId?: string; excludeId?: number }) =>
      handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.MALZEME_CHECK_BARKOD, () =>
        repo.checkBarkod(payload?.barkodId, payload?.excludeId)
      )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.MALZEME_ADD,
    (event, kalem: Partial<MalzemeKalemDto>) =>
      handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.MALZEME_ADD, () => repo.add(kalem))
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.MALZEME_UPDATE,
    (event, kalem: Partial<MalzemeKalemDto> & { id: number }) =>
      handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.MALZEME_UPDATE, () => repo.update(kalem))
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.MALZEME_DELETE, (event, payload: { id?: number }) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.MALZEME_DELETE, () =>
      repo.delete(payload?.id)
    )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.MALZEME_SEARCH_IN_DOSSIERS,
    (event, payload: { query?: string }) =>
      handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.MALZEME_SEARCH_IN_DOSSIERS, () =>
        repo.searchInDossiers(payload?.query)
      )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.MALZEME_LIST_DOSSIER_USAGES,
    (event, payload: { kalemAdi?: string; tasinirKodu?: string; pozNo?: string }) =>
      handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.MALZEME_LIST_DOSSIER_USAGES, () =>
        repo.listDossierUsages(payload)
      )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.MALZEME_LIST_DOSSIER_COMPANIONS,
    (event, payload: { dosyaIds?: number[] }) =>
      handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.MALZEME_LIST_DOSSIER_COMPANIONS, () =>
        repo.listDossierCompanions(payload?.dosyaIds)
      )
  )
}
