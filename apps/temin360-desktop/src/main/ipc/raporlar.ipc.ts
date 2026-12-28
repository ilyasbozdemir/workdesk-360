import {
  IPC_PROCUREMENT_CHANNELS,
  SqliteReportsRepository,
  type IpcMainLike
} from '@temin360/direct-procurement-core'
import type { MainSqlExecutor } from '../infrastructure/MainSqlExecutor'

export interface RaporlarIpcDeps {
  targetIpc: IpcMainLike
  sqlExecutor: MainSqlExecutor
  handleSafeMainQuery: <T>(
    event: unknown,
    channel: string,
    fn: () => Promise<T>
  ) => Promise<any>
}

export function registerRaporlarIpc(deps: RaporlarIpcDeps): void {
  const { targetIpc, sqlExecutor, handleSafeMainQuery } = deps
  const repo = new SqliteReportsRepository(sqlExecutor)

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.RAPORLAR_META, (event) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.RAPORLAR_META, () => repo.raporlarMeta())
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.RAPORLAR_DOSYA_LIST, (event, payload: { tarihEsasi?: 'temin' | 'acilis' }) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.RAPORLAR_DOSYA_LIST, () => repo.raporlarDosyaList(payload))
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.RAPORLAR_DOKUMAN_LIST, (event) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.RAPORLAR_DOKUMAN_LIST, () => repo.raporlarDokumanList())
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.RAPORLAR_DOKUMAN_DOSYA_OPTIONS, (event) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.RAPORLAR_DOKUMAN_DOSYA_OPTIONS, () => repo.raporlarDokumanDosyaOptions())
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.RAPORLAR_DOKUMAN_ADD, (event, payload: { dosyaId: number; belgeAdi: string; dosyaYolu: string; belgeTarihi: string }) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.RAPORLAR_DOKUMAN_ADD, () => repo.raporlarDokumanAdd(payload))
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.RAPORLAR_DOKUMAN_DELETE, (event, payload: { id: number }) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.RAPORLAR_DOKUMAN_DELETE, () => repo.raporlarDokumanDelete(payload))
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.RAPORLAR_MUHTEVIYAT_BUNDLE, (event) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.RAPORLAR_MUHTEVIYAT_BUNDLE, () => repo.raporlarMuhteviyatBundle())
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.RAPORLAR_BUTCE_ODENEK_BUNDLE, (event, payload: { yil: string }) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.RAPORLAR_BUTCE_ODENEK_BUNDLE, () => repo.raporlarButceOdenekBundle(payload))
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.RAPORLAR_BUTCE_ODENEK_SAVE, (event, payload: Record<string, any>) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.RAPORLAR_BUTCE_ODENEK_SAVE, () => repo.raporlarButceOdenekSave(payload))
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.RAPORLAR_MALZEME_HARCAMA, (event, payload: { tarihEsasi?: 'temin' | 'acilis' }) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.RAPORLAR_MALZEME_HARCAMA, () => repo.raporlarMalzemeHarcama(payload))
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.RAPORLAR_OLAY_ORGUSU, (event) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.RAPORLAR_OLAY_ORGUSU, () => repo.raporlarOlayOrgusu())
  )
}
