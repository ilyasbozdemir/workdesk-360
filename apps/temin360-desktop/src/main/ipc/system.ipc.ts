import {
  IPC_PROCUREMENT_CHANNELS,
  SqliteSystemToolsRepository,
  type IpcMainLike
} from '@temin360/direct-procurement-core'
import type { MainSqlExecutor } from '../infrastructure/MainSqlExecutor'

export interface SystemIpcDeps {
  targetIpc: IpcMainLike
  sqlExecutor: MainSqlExecutor
  handleSafeMainQuery: <T>(
    event: unknown,
    channel: string,
    fn: () => Promise<T>
  ) => Promise<any>
}

export function registerSystemIpc(deps: SystemIpcDeps): void {
  const { targetIpc, sqlExecutor, handleSafeMainQuery } = deps
  const repo = new SqliteSystemToolsRepository(sqlExecutor)

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.SYSTEM_KIK_LIMIT_LIST, (event) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.SYSTEM_KIK_LIMIT_LIST, () => repo.systemKikLimitList())
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.SYSTEM_KIK_LIMIT_UPSERT, (event, payload: Record<string, any>) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.SYSTEM_KIK_LIMIT_UPSERT, () => repo.systemKikLimitUpsert(payload))
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.SYSTEM_KIK_LIMIT_DELETE, (event, payload: { id: number }) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.SYSTEM_KIK_LIMIT_DELETE, () => repo.systemKikLimitDelete(payload))
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.SYSTEM_MALI_LIST_KOD_SOZLUGU, (event) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.SYSTEM_MALI_LIST_KOD_SOZLUGU, () => repo.systemMaliListKodSozlugu())
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.SYSTEM_MALI_SAVE_KOD_SOZLUGU, (event, payload: {
        kodRows: Array<{ tur: string; kod: string; aciklama: string }>
        birimUpdates: Array<{ id: number; e_butce: string; say2000i: string }>
      }) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.SYSTEM_MALI_SAVE_KOD_SOZLUGU, () => repo.systemMaliSaveKodSozlugu(payload))
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.SYSTEM_LIST_ASAMALAR, (event) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.SYSTEM_LIST_ASAMALAR, () => repo.systemListAsamalar())
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.SYSTEM_GET_STARRED_DOCS, (event, payload: { dosyaId: number }) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.SYSTEM_GET_STARRED_DOCS, () => repo.systemGetStarredDocs(payload))
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.SYSTEM_SET_STARRED_DOCS, (event, payload: { dosyaId: number; starredDocs: string }) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.SYSTEM_SET_STARRED_DOCS, () => repo.systemSetStarredDocs(payload))
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.SYSTEM_TAKIP_UPDATE_DOSYA, (event, payload: Record<string, any>) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.SYSTEM_TAKIP_UPDATE_DOSYA, () => repo.systemTakipUpdateDosya(payload))
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.SYSTEM_TAKIP_LIST_BELGELER, (event, payload: { dosyaId: number }) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.SYSTEM_TAKIP_LIST_BELGELER, () => repo.systemTakipListBelgeler(payload))
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.SYSTEM_TAKIP_LIST_ALL_BELGELER, (event) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.SYSTEM_TAKIP_LIST_ALL_BELGELER, () => repo.systemTakipListAllBelgeler())
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.SYSTEM_TAKIP_LIST_KOMISYONLAR, (event, payload: { dosyaId: number }) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.SYSTEM_TAKIP_LIST_KOMISYONLAR, () => repo.systemTakipListKomisyonlar(payload))
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.SYSTEM_TAKIP_TOGGLE_SIGN, (event, payload: { belgeId: number; isSigned: number }) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.SYSTEM_TAKIP_TOGGLE_SIGN, () => repo.systemTakipToggleSign(payload))
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.SYSTEM_TAKIP_UPSERT_BELGE, (event, payload: { dosyaId: number; belgeAdi: string; isSigned: boolean; existingId?: number }) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.SYSTEM_TAKIP_UPSERT_BELGE, () => repo.systemTakipUpsertBelge(payload))
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.SYSTEM_TAKIP_UPDATE_BELGE, (event, payload: { belgeId: number; patch: Record<string, any> }) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.SYSTEM_TAKIP_UPDATE_BELGE, () => repo.systemTakipUpdateBelge(payload))
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.SYSTEM_TAKIP_DELETE_BELGE, (event, payload: { belgeId: number }) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.SYSTEM_TAKIP_DELETE_BELGE, () => repo.systemTakipDeleteBelge(payload))
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.SYSTEM_DOSYA_UPDATE_HESAPLAMA_ESASI, (event, payload: { dosyaId: number; hesaplamaEsasi: string }) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.SYSTEM_DOSYA_UPDATE_HESAPLAMA_ESASI, () => repo.systemDosyaUpdateHesaplamaEsasi(payload))
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.SYSTEM_DOSYA_UPDATE_KAYNAK_ID, (event, payload: { dosyaId: number; kaynakKayitId: string }) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.SYSTEM_DOSYA_UPDATE_KAYNAK_ID, () => repo.systemDosyaUpdateKaynakId(payload))
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.SYSTEM_DOSYA_UPDATE_STAGE_STATUS, (event, payload: { dosyaId: number; stageId: number; status: string }) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.SYSTEM_DOSYA_UPDATE_STAGE_STATUS, () => repo.systemDosyaUpdateStageStatus(payload))
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.SYSTEM_DOSYA_TOGGLE_LOCK, (event, payload: { dosyaId: number; isLocked: boolean; reason?: string }) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.SYSTEM_DOSYA_TOGGLE_LOCK, () => repo.systemDosyaToggleLock(payload))
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.SYSTEM_DOSYA_PERSIST_PROGRESS, (event, payload: {
        dosyaId: number
        nextChecklist: Record<string, boolean>
        targetStageId: number
        targetStatus: string
      }) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.SYSTEM_DOSYA_PERSIST_PROGRESS, () => repo.systemDosyaPersistProgress(payload))
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.SYSTEM_HIZLI_DOSYA_LIST, (event, payload: { limit?: number }) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.SYSTEM_HIZLI_DOSYA_LIST, () => repo.systemHizliDosyaList(payload))
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.SYSTEM_HIZLI_DOSYA_SOFT_DELETE, (event, payload: { id: number }) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.SYSTEM_HIZLI_DOSYA_SOFT_DELETE, () => repo.systemHizliDosyaSoftDelete(payload))
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.SYSTEM_HIZLI_DOSYA_INSERT, (event, row: Record<string, any>) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.SYSTEM_HIZLI_DOSYA_INSERT, () => repo.systemHizliDosyaInsert(row))
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.SYSTEM_HIZLI_DOSYA_UPDATE, (event, row: Record<string, any>) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.SYSTEM_HIZLI_DOSYA_UPDATE, () => repo.systemHizliDosyaUpdate(row))
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.SYSTEM_HARICI_LIST_DOSSIERS, (event) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.SYSTEM_HARICI_LIST_DOSSIERS, () => repo.systemHariciListDossiers())
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.SYSTEM_HARICI_SEARCH_DOSSIERS, (event, payload: { query?: string }) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.SYSTEM_HARICI_SEARCH_DOSSIERS, () => repo.systemHariciSearchDossiers(payload))
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.SYSTEM_HARICI_EXECUTE_TX, (event, payload: { queries: Array<{ sql: string; params?: unknown[] }> }) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.SYSTEM_HARICI_EXECUTE_TX, () => repo.systemHariciExecuteTx(payload))
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.SYSTEM_HARICI_GET_DOSSIER_LOCK, (event, payload: { id: number }) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.SYSTEM_HARICI_GET_DOSSIER_LOCK, () => repo.systemHariciGetDossierLock(payload))
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.SYSTEM_HARICI_LIST_TEMIN_NUMBERS, (event, payload: { butceYili: number }) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.SYSTEM_HARICI_LIST_TEMIN_NUMBERS, () => repo.systemHariciListTeminNumbers(payload))
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.SYSTEM_HARICI_SYNC_IHTIYAC_RAPORU, (event, payload: Parameters<typeof repo.systemHariciSyncIhtiyacRaporu>[0]) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.SYSTEM_HARICI_SYNC_IHTIYAC_RAPORU, () => repo.systemHariciSyncIhtiyacRaporu(payload))
  )
}
