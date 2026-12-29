import {
  IPC_PROCUREMENT_CHANNELS,
  SqliteFinanceManagementRepository,
  type IpcMainLike,
  type MaliYonetimDosyaLockToggleInputDto,
  type MaliYonetimFaturaDeleteInputDto,
  type MaliYonetimFaturaDurumInputDto,
  type MaliYonetimFaturaSaveInputDto,
  type MaliYonetimSozlesmeToggleInputDto
} from '@temin360/direct-procurement-core'
import type { MainSqlExecutor } from '../infrastructure/MainSqlExecutor'

export interface MaliYonetimIpcDeps {
  targetIpc: IpcMainLike
  sqlExecutor: MainSqlExecutor
  handleSafeMainQuery: <T>(
    event: unknown,
    channel: string,
    fn: () => Promise<T>
  ) => Promise<any>
}

/**
 * İnce IPC adaptörü: tüm SQL sorguları ve fatura/kilit mantığı
 * `@temin360/direct-procurement-core` içindeki `SqliteFinanceManagementRepository`'den gelir.
 */
export function registerMaliYonetimIpc(deps: MaliYonetimIpcDeps): void {
  const { targetIpc, sqlExecutor, handleSafeMainQuery } = deps
  const repo = new SqliteFinanceManagementRepository(sqlExecutor)
  const C = IPC_PROCUREMENT_CHANNELS

  targetIpc.handle(C.MALI_YONETIM_LOAD_OVERVIEW, (event) =>
    handleSafeMainQuery(event, C.MALI_YONETIM_LOAD_OVERVIEW, () => repo.loadOverview())
  )

  targetIpc.handle(
    C.MALI_YONETIM_LIST_DOSYA_FATURALAR,
    (event, payload?: { limit?: number }) =>
      handleSafeMainQuery(event, C.MALI_YONETIM_LIST_DOSYA_FATURALAR, () =>
        repo.listDosyaFaturalar(payload)
      )
  )

  targetIpc.handle(C.MALI_YONETIM_SAVE_FATURA, (event, input: MaliYonetimFaturaSaveInputDto) =>
    handleSafeMainQuery(event, C.MALI_YONETIM_SAVE_FATURA, () => repo.saveFatura(input))
  )

  targetIpc.handle(
    C.MALI_YONETIM_TOGGLE_FATURA_DURUM,
    (event, input: MaliYonetimFaturaDurumInputDto) =>
      handleSafeMainQuery(event, C.MALI_YONETIM_TOGGLE_FATURA_DURUM, () =>
        repo.toggleFaturaDurum(input)
      )
  )

  targetIpc.handle(C.MALI_YONETIM_DELETE_FATURA, (event, input: MaliYonetimFaturaDeleteInputDto) =>
    handleSafeMainQuery(event, C.MALI_YONETIM_DELETE_FATURA, () => repo.deleteFatura(input))
  )

  targetIpc.handle(
    C.MALI_YONETIM_TOGGLE_SOZLESME,
    (event, input: MaliYonetimSozlesmeToggleInputDto) =>
      handleSafeMainQuery(event, C.MALI_YONETIM_TOGGLE_SOZLESME, () => repo.toggleSozlesme(input))
  )

  targetIpc.handle(
    C.MALI_YONETIM_TOGGLE_DOSYA_LOCK,
    (event, input: MaliYonetimDosyaLockToggleInputDto) =>
      handleSafeMainQuery(event, C.MALI_YONETIM_TOGGLE_DOSYA_LOCK, () =>
        repo.toggleDosyaLock(input)
      )
  )
}
