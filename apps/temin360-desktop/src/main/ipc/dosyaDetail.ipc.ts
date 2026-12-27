import {
  IPC_PROCUREMENT_CHANNELS,
  SqliteDosyaDetailRepository,
  type DosyaDetailUpdateFieldsInputDto,
  type InsertSignedDocInputDto,
  type IpcMainLike,
  type MarkDocsSignedBulkInputDto,
  type SyncKalemFromCatalogInputDto,
  type UpsertKanbanBelgeInputDto
} from '@temin360/direct-procurement-core'
import type { MainSqlExecutor } from '../infrastructure/MainSqlExecutor'

export interface DosyaDetailIpcDeps {
  targetIpc: IpcMainLike
  sqlExecutor: MainSqlExecutor
  handleSafeMainQuery: <T>(
    event: unknown,
    channel: string,
    fn: () => Promise<T>
  ) => Promise<any>
}

/**
 * İnce IPC adaptörü: tüm SQL sorguları, validasyon ve DTO sözleşmeleri
 * `@temin360/direct-procurement-core` içindeki `SqliteDosyaDetailRepository`'den gelir.
 */
export function registerDosyaDetailIpc(deps: DosyaDetailIpcDeps): void {
  const { targetIpc, sqlExecutor, handleSafeMainQuery } = deps
  const repo = new SqliteDosyaDetailRepository(sqlExecutor)
  const C = IPC_PROCUREMENT_CHANNELS

  targetIpc.handle(C.DOSYA_DETAIL_GET_SUMMARY_FIELDS, (e, p: { dosyaId: number }) =>
    handleSafeMainQuery(e, C.DOSYA_DETAIL_GET_SUMMARY_FIELDS, () =>
      repo.getSummaryFields(p?.dosyaId)
    )
  )

  targetIpc.handle(C.DOSYA_DETAIL_UPDATE_FIELDS, (e, p: DosyaDetailUpdateFieldsInputDto) =>
    handleSafeMainQuery(e, C.DOSYA_DETAIL_UPDATE_FIELDS, () => repo.updateFields(p))
  )

  targetIpc.handle(C.DOSYA_DETAIL_LIST_GUARD_FIRMS, (e, p: { dosyaId: number }) =>
    handleSafeMainQuery(e, C.DOSYA_DETAIL_LIST_GUARD_FIRMS, () =>
      repo.listGuardFirms(p?.dosyaId)
    )
  )

  targetIpc.handle(C.DOSYA_DETAIL_LIST_AMBAR_OPTIONS, (e) =>
    handleSafeMainQuery(e, C.DOSYA_DETAIL_LIST_AMBAR_OPTIONS, () => repo.listAmbarOptions())
  )

  targetIpc.handle(C.DOSYA_DETAIL_GET_READY_SNAPSHOT_COUNT, (e, p?: { dosyaId?: number }) =>
    handleSafeMainQuery(e, C.DOSYA_DETAIL_GET_READY_SNAPSHOT_COUNT, () =>
      repo.getReadySnapshotCount(p?.dosyaId)
    )
  )

  targetIpc.handle(C.DOSYA_DETAIL_LIST_OVERVIEW_SUMMARIES, (e) =>
    handleSafeMainQuery(e, C.DOSYA_DETAIL_LIST_OVERVIEW_SUMMARIES, () =>
      repo.listOverviewSummaries()
    )
  )

  targetIpc.handle(C.DOSYA_DETAIL_LIST_ATTACHMENTS, (e, p: { dosyaId: number }) =>
    handleSafeMainQuery(e, C.DOSYA_DETAIL_LIST_ATTACHMENTS, () =>
      repo.listAttachments(p?.dosyaId)
    )
  )

  targetIpc.handle(C.DOSYA_DETAIL_LIST_SIGNED_DOCS, (e, p: { dosyaId: number }) =>
    handleSafeMainQuery(e, C.DOSYA_DETAIL_LIST_SIGNED_DOCS, () => repo.listSignedDocs(p?.dosyaId))
  )

  targetIpc.handle(
    C.DOSYA_DETAIL_UPDATE_SIGNED_DOC_JSON,
    (e, p: { docId: number; veriJson: string }) =>
      handleSafeMainQuery(e, C.DOSYA_DETAIL_UPDATE_SIGNED_DOC_JSON, () =>
        repo.updateSignedDocJson(p?.docId, p?.veriJson)
      )
  )

  targetIpc.handle(C.DOSYA_DETAIL_DELETE_SIGNED_DOC, (e, p: { docId: number }) =>
    handleSafeMainQuery(e, C.DOSYA_DETAIL_DELETE_SIGNED_DOC, () =>
      repo.deleteSignedDoc(p?.docId)
    )
  )

  targetIpc.handle(
    C.DOSYA_DETAIL_RECORD_CALCULATION_REVISION,
    (e, p: { dosyaId: number; baslik: string; snapshotJson: string }) =>
      handleSafeMainQuery(e, C.DOSYA_DETAIL_RECORD_CALCULATION_REVISION, () =>
        repo.recordCalculationRevision(p?.dosyaId, p?.baslik, p?.snapshotJson)
      )
  )

  targetIpc.handle(
    C.DOSYA_DETAIL_GET_BELGE_ADAPTER_DATA,
    (e, p: { dosyaId: number; birimId?: number | null }) =>
      handleSafeMainQuery(e, C.DOSYA_DETAIL_GET_BELGE_ADAPTER_DATA, () =>
        repo.getBelgeAdapterData(p?.dosyaId, p?.birimId)
      )
  )

  targetIpc.handle(C.DOSYA_DETAIL_GET_TEKLIF_MEKTUBU_DATA, (e, p: { dosyaId: number }) =>
    handleSafeMainQuery(e, C.DOSYA_DETAIL_GET_TEKLIF_MEKTUBU_DATA, () =>
      repo.getTeklifMektubuData(p?.dosyaId)
    )
  )

  targetIpc.handle(C.DOSYA_DETAIL_LIST_CATALOG_FOR_SYNC, (e) =>
    handleSafeMainQuery(e, C.DOSYA_DETAIL_LIST_CATALOG_FOR_SYNC, () =>
      repo.listCatalogForSync()
    )
  )

  targetIpc.handle(
    C.DOSYA_DETAIL_SYNC_KALEM_FROM_CATALOG,
    (e, p: SyncKalemFromCatalogInputDto) =>
      handleSafeMainQuery(e, C.DOSYA_DETAIL_SYNC_KALEM_FROM_CATALOG, () =>
        repo.syncKalemFromCatalog(p)
      )
  )

  targetIpc.handle(C.DOSYA_DETAIL_LIST_EVRAK_AKISI_DOSSIERS, (e) =>
    handleSafeMainQuery(e, C.DOSYA_DETAIL_LIST_EVRAK_AKISI_DOSSIERS, () =>
      repo.listEvrakAkisiDossiers()
    )
  )

  targetIpc.handle(
    C.DOSYA_DETAIL_RESOLVE_EVRAK_AKISI_DOSSIER,
    (e, p?: { dosyaId?: string | number | null }) =>
      handleSafeMainQuery(e, C.DOSYA_DETAIL_RESOLVE_EVRAK_AKISI_DOSSIER, () =>
        repo.resolveEvrakAkisiDossier(p?.dosyaId)
      )
  )

  targetIpc.handle(C.DOSYA_DETAIL_GET_EVRAK_AKISI_CONTEXT, (e, p: { dosyaId: number }) =>
    handleSafeMainQuery(e, C.DOSYA_DETAIL_GET_EVRAK_AKISI_CONTEXT, () =>
      repo.getEvrakAkisiContext(p?.dosyaId)
    )
  )

  targetIpc.handle(C.DOSYA_DETAIL_INSERT_SIGNED_DOC, (e, p: InsertSignedDocInputDto) =>
    handleSafeMainQuery(e, C.DOSYA_DETAIL_INSERT_SIGNED_DOC, () => repo.insertSignedDoc(p))
  )

  targetIpc.handle(C.DOSYA_DETAIL_GET_CIKTI_MERKEZI_STATUS, (e, p: { dosyaId: number }) =>
    handleSafeMainQuery(e, C.DOSYA_DETAIL_GET_CIKTI_MERKEZI_STATUS, () =>
      repo.getCiktiMerkeziStatus(p?.dosyaId)
    )
  )

  targetIpc.handle(C.DOSYA_DETAIL_GET_EXCEL_EXPORT_BUNDLE, (e, p: { dosyaId: number }) =>
    handleSafeMainQuery(e, C.DOSYA_DETAIL_GET_EXCEL_EXPORT_BUNDLE, () =>
      repo.getExcelExportBundle(p?.dosyaId)
    )
  )

  targetIpc.handle(C.DOSYA_DETAIL_UPSERT_KANBAN_BELGE, (e, p: UpsertKanbanBelgeInputDto) =>
    handleSafeMainQuery(e, C.DOSYA_DETAIL_UPSERT_KANBAN_BELGE, () =>
      repo.upsertKanbanBelge(p)
    )
  )

  targetIpc.handle(C.DOSYA_DETAIL_MARK_DOCS_SIGNED_BULK, (e, p: MarkDocsSignedBulkInputDto) =>
    handleSafeMainQuery(e, C.DOSYA_DETAIL_MARK_DOCS_SIGNED_BULK, () =>
      repo.markDocsSignedBulk(p)
    )
  )

  // --- Wave 3 & 4 ---

  targetIpc.handle(
    C.DOSYA_DETAIL_DELETE_KALEM_WITH_BIDS,
    (e, p: { kalemId: number; dosyaId?: number | null }) =>
      handleSafeMainQuery(e, C.DOSYA_DETAIL_DELETE_KALEM_WITH_BIDS, () =>
        repo.deleteKalemWithBids(p?.kalemId, p?.dosyaId)
      )
  )

  targetIpc.handle(C.DOSYA_DETAIL_INSERT_TEMIN_KALEM, (e, p: any) =>
    handleSafeMainQuery(e, C.DOSYA_DETAIL_INSERT_TEMIN_KALEM, () => repo.insertTeminKalem(p))
  )

  targetIpc.handle(C.DOSYA_DETAIL_LIST_LIBRARY_KALEM_KEYS, (e) =>
    handleSafeMainQuery(e, C.DOSYA_DETAIL_LIST_LIBRARY_KALEM_KEYS, () =>
      repo.listLibraryKalemKeys()
    )
  )

  targetIpc.handle(C.DOSYA_DETAIL_INSERT_LIBRARY_KALEM, (e, p: any) =>
    handleSafeMainQuery(e, C.DOSYA_DETAIL_INSERT_LIBRARY_KALEM, () =>
      repo.insertLibraryKalem(p)
    )
  )

  targetIpc.handle(C.DOSYA_DETAIL_LIST_KOMISYON_WITH_SABLONS, (e) =>
    handleSafeMainQuery(e, C.DOSYA_DETAIL_LIST_KOMISYON_WITH_SABLONS, () =>
      repo.listKomisyonWithSablons()
    )
  )

  targetIpc.handle(C.DOSYA_DETAIL_GET_MALZEME_EXCEL_BUNDLE, (e, p: { dosyaId: number }) =>
    handleSafeMainQuery(e, C.DOSYA_DETAIL_GET_MALZEME_EXCEL_BUNDLE, () =>
      repo.getMalzemeExcelExportBundle(p?.dosyaId)
    )
  )

  targetIpc.handle(C.DOSYA_DETAIL_GET_DOSYA_SCREEN_BUNDLE, (e, p: { dosyaId: number }) =>
    handleSafeMainQuery(e, C.DOSYA_DETAIL_GET_DOSYA_SCREEN_BUNDLE, () =>
      repo.getDosyaScreenBundle(p?.dosyaId)
    )
  )

  targetIpc.handle(C.DOSYA_DETAIL_GET_DB_TABLE_COUNTS, (e) =>
    handleSafeMainQuery(e, C.DOSYA_DETAIL_GET_DB_TABLE_COUNTS, () =>
      repo.getDatabaseTableCounts()
    )
  )

  targetIpc.handle(C.DOSYA_DETAIL_GET_PIYASA_FIYAT_BUNDLE, (e, p: { dosyaId: number }) =>
    handleSafeMainQuery(e, C.DOSYA_DETAIL_GET_PIYASA_FIYAT_BUNDLE, () =>
      repo.getPiyasaFiyatLoadBundle(p?.dosyaId)
    )
  )

  targetIpc.handle(C.DOSYA_DETAIL_LIST_PIYASA_KOMISYON, (e, p: { dosyaId: number }) =>
    handleSafeMainQuery(e, C.DOSYA_DETAIL_LIST_PIYASA_KOMISYON, () =>
      repo.listPiyasaKomisyon(p?.dosyaId)
    )
  )

  targetIpc.handle(C.DOSYA_DETAIL_UPSERT_PIYASA_DOC, (e, p: any) =>
    handleSafeMainQuery(e, C.DOSYA_DETAIL_UPSERT_PIYASA_DOC, () => repo.upsertPiyasaDocument(p))
  )

  targetIpc.handle(C.DOSYA_DETAIL_UPDATE_PIYASA_DOC_DATE, (e, p: any) =>
    handleSafeMainQuery(e, C.DOSYA_DETAIL_UPDATE_PIYASA_DOC_DATE, () =>
      repo.updatePiyasaDocumentDate(p)
    )
  )

  targetIpc.handle(C.DOSYA_DETAIL_DELETE_PIYASA_DOC, (e, p: any) =>
    handleSafeMainQuery(e, C.DOSYA_DETAIL_DELETE_PIYASA_DOC, () => repo.deletePiyasaDocument(p))
  )

  targetIpc.handle(
    C.DOSYA_DETAIL_GET_KOMISYON_ATAMA_BUNDLE,
    (e, p?: { dosyaId?: number | null }) =>
      handleSafeMainQuery(e, C.DOSYA_DETAIL_GET_KOMISYON_ATAMA_BUNDLE, () =>
        repo.getKomisyonAtamaBundle(p?.dosyaId)
      )
  )

  targetIpc.handle(
    C.DOSYA_DETAIL_LIST_GLOBAL_KOMISYON_MEMBERS,
    (e, p: { isMaliyet: boolean }) =>
      handleSafeMainQuery(e, C.DOSYA_DETAIL_LIST_GLOBAL_KOMISYON_MEMBERS, () =>
        repo.listGlobalKomisyonMembers(Boolean(p?.isMaliyet))
      )
  )

  targetIpc.handle(C.DOSYA_DETAIL_UPDATE_PERSONNEL_PREF, (e, p: any) =>
    handleSafeMainQuery(e, C.DOSYA_DETAIL_UPDATE_PERSONNEL_PREF, () =>
      repo.updateDosyaPersonnelPref(p)
    )
  )

  targetIpc.handle(C.DOSYA_DETAIL_RECORD_KOMISYON_HISTORY, (e, p: any) =>
    handleSafeMainQuery(e, C.DOSYA_DETAIL_RECORD_KOMISYON_HISTORY, () =>
      repo.recordKomisyonHistory(p)
    )
  )

  targetIpc.handle(C.DOSYA_DETAIL_SYNC_GLOBAL_KOMISYON, (e, p: any) =>
    handleSafeMainQuery(e, C.DOSYA_DETAIL_SYNC_GLOBAL_KOMISYON, () =>
      repo.syncGlobalKomisyonMembers(p)
    )
  )

  targetIpc.handle(C.DOSYA_DETAIL_GET_KOMISYON_COUNT, (e, p: { dosyaId: number }) =>
    handleSafeMainQuery(e, C.DOSYA_DETAIL_GET_KOMISYON_COUNT, () =>
      repo.getDosyaKomisyonCount(p?.dosyaId)
    )
  )

  targetIpc.handle(C.DOSYA_DETAIL_MARK_KOMISYON_SEEDED, (e, p: { dosyaId: number }) =>
    handleSafeMainQuery(e, C.DOSYA_DETAIL_MARK_KOMISYON_SEEDED, () =>
      repo.markKomisyonSeeded(p?.dosyaId)
    )
  )

  targetIpc.handle(C.DOSYA_DETAIL_LIST_KOMISYON_RAW, (e, p: { dosyaId: number }) =>
    handleSafeMainQuery(e, C.DOSYA_DETAIL_LIST_KOMISYON_RAW, () =>
      repo.listDosyaKomisyonRaw(p?.dosyaId)
    )
  )

  targetIpc.handle(
    C.DOSYA_DETAIL_UPDATE_SABLON_TERCIHLERI,
    (e, p: { dosyaId: number; sablonTercihleri: string }) =>
      handleSafeMainQuery(e, C.DOSYA_DETAIL_UPDATE_SABLON_TERCIHLERI, () =>
        repo.updateSablonTercihleriRaw(p?.dosyaId, p?.sablonTercihleri)
      )
  )

  targetIpc.handle(C.DOSYA_DETAIL_LIST_KABUL_KOMISYON, (e, p: { dosyaId: number }) =>
    handleSafeMainQuery(e, C.DOSYA_DETAIL_LIST_KABUL_KOMISYON, () =>
      repo.listKabulKomisyonMembers(p?.dosyaId)
    )
  )

  targetIpc.handle(C.DOSYA_DETAIL_GET_KABUL_DOSYA_SUMMARY, (e, p: { dosyaId: number }) =>
    handleSafeMainQuery(e, C.DOSYA_DETAIL_GET_KABUL_DOSYA_SUMMARY, () =>
      repo.getKabulDosyaSummary(p?.dosyaId)
    )
  )

  targetIpc.handle(C.DOSYA_DETAIL_LIST_FATURA_BELGELERI, (e, p: { dosyaId: number }) =>
    handleSafeMainQuery(e, C.DOSYA_DETAIL_LIST_FATURA_BELGELERI, () =>
      repo.listFaturaBelgeleri(p?.dosyaId)
    )
  )

  targetIpc.handle(C.DOSYA_DETAIL_INSERT_FATURA_BELGE, (e, p: any) =>
    handleSafeMainQuery(e, C.DOSYA_DETAIL_INSERT_FATURA_BELGE, () =>
      repo.insertFaturaBelge(p)
    )
  )

  targetIpc.handle(C.DOSYA_DETAIL_UPDATE_FATURA_BELGE, (e, p: any) =>
    handleSafeMainQuery(e, C.DOSYA_DETAIL_UPDATE_FATURA_BELGE, () =>
      repo.updateFaturaBelge(p)
    )
  )
}
