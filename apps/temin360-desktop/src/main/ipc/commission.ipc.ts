import {
  IPC_PROCUREMENT_CHANNELS,
  SqliteCommissionCatalogRepository,
  type CommissionHizliKadroSaveInputDto,
  type CommissionTaskSaveInputDto,
  type IpcMainLike
} from '@temin360/direct-procurement-core'
import type { MainSqlExecutor } from '../infrastructure/MainSqlExecutor'

export interface CommissionIpcDeps {
  targetIpc: IpcMainLike
  sqlExecutor: MainSqlExecutor
  handleSafeMainQuery: <T>(
    event: unknown,
    channel: string,
    fn: () => Promise<T>
  ) => Promise<any>
}

/**
 * İnce IPC adaptörü: tüm SQL sorguları ve doğrulamalar
 * `@temin360/direct-procurement-core` içindeki `SqliteCommissionRepository`'den gelir.
 */
export function registerCommissionIpc(deps: CommissionIpcDeps): void {
  const { targetIpc, sqlExecutor, handleSafeMainQuery } = deps
  const repo = new SqliteCommissionCatalogRepository(sqlExecutor)
  const C = IPC_PROCUREMENT_CHANNELS

  targetIpc.handle(
    C.COMMISSION_LIST_TASKS,
    (event, input?: { includeInactive?: boolean; withUsage?: boolean }) =>
      handleSafeMainQuery(event, C.COMMISSION_LIST_TASKS, () => repo.listTasks(input))
  )

  targetIpc.handle(C.COMMISSION_SAVE_TASK, (event, input: CommissionTaskSaveInputDto) =>
    handleSafeMainQuery(event, C.COMMISSION_SAVE_TASK, () => repo.saveTask(input))
  )

  targetIpc.handle(C.COMMISSION_DELETE_TASK, (event, input: { id: number }) =>
    handleSafeMainQuery(event, C.COMMISSION_DELETE_TASK, () => repo.deleteTask(input))
  )

  targetIpc.handle(C.COMMISSION_GET_DETAIL, (event, input: { komisyonId: number }) =>
    handleSafeMainQuery(event, C.COMMISSION_GET_DETAIL, () => repo.getDetail(input))
  )

  targetIpc.handle(
    C.COMMISSION_ADD_MEMBER_SLOT,
    (event, input: { komisyonId: number; gorevId: number; asilMi: number }) =>
      handleSafeMainQuery(event, C.COMMISSION_ADD_MEMBER_SLOT, () => repo.addMemberSlot(input))
  )

  targetIpc.handle(C.COMMISSION_DELETE_MEMBER_SLOT, (event, input: { roleId: number }) =>
    handleSafeMainQuery(event, C.COMMISSION_DELETE_MEMBER_SLOT, () => repo.deleteMemberSlot(input))
  )

  targetIpc.handle(
    C.COMMISSION_ASSIGN_MEMBER_PERSONNEL,
    (event, input: { roleId: number; personelId: number | null }) =>
      handleSafeMainQuery(event, C.COMMISSION_ASSIGN_MEMBER_PERSONNEL, () =>
        repo.assignMemberPersonnel(input)
      )
  )

  targetIpc.handle(C.COMMISSION_GET_ROLE_DETAIL, (event, input: { roleId: number }) =>
    handleSafeMainQuery(event, C.COMMISSION_GET_ROLE_DETAIL, () => repo.getRoleDetail(input))
  )

  targetIpc.handle(C.COMMISSION_LIST_ACTIVE_PERSONNEL, (event) =>
    handleSafeMainQuery(event, C.COMMISSION_LIST_ACTIVE_PERSONNEL, () => repo.listActivePersonnel())
  )

  targetIpc.handle(C.COMMISSION_LIST_TEMPLATES, (event) =>
    handleSafeMainQuery(event, C.COMMISSION_LIST_TEMPLATES, () => repo.listTemplates())
  )

  targetIpc.handle(C.COMMISSION_LIST_DOSSIER_OVERVIEW, (event) =>
    handleSafeMainQuery(event, C.COMMISSION_LIST_DOSSIER_OVERVIEW, () => repo.listDossierOverview())
  )

  targetIpc.handle(
    C.COMMISSION_LIST_HISTORY,
    (event, input?: { dosyaId?: number | null; limit?: number }) =>
      handleSafeMainQuery(event, C.COMMISSION_LIST_HISTORY, () => repo.listHistory(input))
  )

  targetIpc.handle(
    C.COMMISSION_GET_HIZLI_KADRO_BUNDLE,
    (event, input: { komisyonId: number; komisyonAdi: string; activeDosyaId?: number | null }) =>
      handleSafeMainQuery(event, C.COMMISSION_GET_HIZLI_KADRO_BUNDLE, () =>
        repo.getHizliKadroBundle(input)
      )
  )

  targetIpc.handle(
    C.COMMISSION_SAVE_HIZLI_KADRO,
    (event, input: CommissionHizliKadroSaveInputDto) =>
      handleSafeMainQuery(event, C.COMMISSION_SAVE_HIZLI_KADRO, () => repo.saveHizliKadro(input))
  )
}
