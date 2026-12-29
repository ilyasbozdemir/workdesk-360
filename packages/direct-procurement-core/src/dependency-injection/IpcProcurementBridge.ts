import { AppError, type Result } from "@worksuite-360/core";
import type { DirectProcurementService } from "./DirectProcurementService";
import type {
    AmbarOptionDto,
    CiktiMerkeziStatusDto,
    DosyaBelgeAdapterDataDto,
    DosyaCatalogForSyncDto,
    DosyaDetailMutationResultDto,
    DosyaDetailSummaryFieldsDto,
    DosyaDetailUpdateFieldsInputDto,
    DosyaGuardFirmDto,
    DosyaOverviewSummaryDto,
    DosyaTeklifMektubuDataDto,
    EvrakAkisiContextDto,
    EvrakAkisiDossierOptionDto,
    EvrakAkisiResolvedDossierDto,
    ExcelExportBundleDto,
    InsertSignedDocInputDto,
    MarkDocsSignedBulkInputDto,
    SyncKalemFromCatalogInputDto,
    UpsertKanbanBelgeInputDto,
} from "../application/dto/dosya-detail/DosyaDetailDtos";
import type { DirectProcurementFacade } from "../application/services/DirectProcurementFacade";
import type {
    CreateDocumentInstanceParams,
    DeleteDocumentInstanceParams,
    DocumentInstanceService,
    GetDocumentInstanceParams,
    ListDocumentInstancesParams,
    LockUnlockDocumentParams,
    OpenDocumentInstanceParams,
    PatchDocumentInstanceParams,
    ResetDocumentInstanceParams,
    SaveDocumentInstanceParams,
    UpdateDocumentInstanceParams,
} from "../application/services/DocumentInstanceService";
import type { EnterQuoteCommand } from "../application/usecases/EnterQuote";
import type { AcceptanceLine } from "../domain/file/AcceptanceRecord";
import type { PrintJobOptions } from "../application/ports/IPrinterPort";
import type {
    CreateAndInviteFirmResult,
    CreatePoolFirmInput,
    DossierFirmRecord,
    InviteFirmsResult,
    PoolFirmRecord,
    RemoveDossierFirmResult,
    UpdateDossierFirmInput,
} from "../application/contracts/IDossierFirmRepository";
import type {
    BatchInsertCommonData,
    BatchInsertDossierRow,
    DossierItemBundle,
    InsertDossierItemInput,
    UpdateDossierItemInput,
} from "../application/contracts/IDossierItemRepository";
import type { DossierDocumentContext } from "../application/contracts/IDocumentContext";
import type {
    CloneDossierCommand,
    DossierCounts,
} from "../application/contracts/IDossierCloneRepository";
import type {
    CloneDossierResult,
    CloneDossierSource,
} from "../application/usecases/CloneDossier";
import type {
    CreateProcurementFileDto,
    ListProcurementFilesFilter,
    ProcurementFileDto,
    UpdateProcurementFileDto,
} from "../application/dto/procurement-file/ProcurementFileDto";

/**
 * Electron Main IPC Arabirimi
 */
export interface IpcMainLike {
    handle(
        channel: string,
        listener: (event: unknown, ...args: any[]) => Promise<any> | any,
    ): void;
    removeHandler?(channel: string): void;
}

/**
 * Electron Renderer IPC Arabirimi
 */
export interface IpcRendererLike {
    invoke(channel: string, ...args: any[]): Promise<any>;
}

/**
 * IPC sınırından güvenle taşınabilen düzleştirilmiş hata nesnesi
 */
export interface SerializedIpcError {
    code: string;
    message: string;
    details?: Record<string, unknown>;
}

/**
 * Tüm `procurement:*` IPC kanallarının tek tip yanıt sözleşmesi
 */
export type ProcurementIpcResponse<T> =
    | { success: true; data: T }
    | { success: false; error: SerializedIpcError };

export interface RegisterProcurementIpcOptions {
    /** Her kanal çalıştırılmadan önce güvenlik/gönderici doğrulaması çalıştırmak için kanca */
    onBeforeHandle?: (event: unknown, channel: string) => void;
}

export const IPC_PROCUREMENT_CHANNELS = {
    GET_FILE: "procurement:get-file",
    ENTER_QUOTE: "procurement:enter-quote",
    SELECT_WINNER: "procurement:select-winner",
    APPROVE_RESULT: "procurement:approve-result",
    RECORD_ACCEPTANCE: "procurement:record-acceptance",
    APPROVE_ACCEPTANCE: "procurement:approve-acceptance",
    CALCULATE_DEDUCTIONS: "procurement:calculate-deductions",
    // Ek Yazıcı, Görünüm ve En Üst Servis Kanalları
    GET_PRINTERS: "procurement:get-printers",
    PRINT_DOCUMENT: "procurement:print-document",
    GET_FILE_LIST_ITEM: "procurement:get-file-list-item",
    GET_FILE_DETAIL_VIEW: "procurement:get-file-detail-view",
    CHECK_COMPLIANCE: "procurement:check-compliance",
    GENERATE_EKAP_FORM: "procurement:generate-ekap-form",
    // Dosya-Firma CRUD ve Firma Havuzu Kanalları (Aşama 8 / Adım 4)
    LIST_POOL_FIRMS: "procurement:firms:list-pool",
    LIST_DOSSIER_FIRMS: "procurement:firms:list-dossier",
    INVITE_FIRMS: "procurement:firms:invite",
    CREATE_AND_INVITE_FIRM: "procurement:firms:create-and-invite",
    UPDATE_DOSSIER_FIRM: "procurement:firms:update",
    REMOVE_DOSSIER_FIRM: "procurement:firms:remove",
    // Dosya İhtiyaç Kalemleri CRUD ve Kütüphane Senkronizasyon Kanalları (P2.2-B)
    FETCH_DOSSIER_ITEM_BUNDLE: "procurement:items:fetch-bundle",
    INSERT_DOSSIER_ITEM: "procurement:items:insert",
    UPDATE_DOSSIER_ITEM: "procurement:items:update",
    DELETE_DOSSIER_ITEM: "procurement:items:delete",
    REORDER_DOSSIER_ITEMS: "procurement:items:reorder",
    BATCH_INSERT_DOSSIER_ITEMS: "procurement:items:batch-insert",
    DUPLICATE_DOSSIER_ITEMS: "procurement:items:duplicate",
    SYNC_DOSSIER_ITEMS_TO_LIBRARY: "procurement:items:sync-library",
    // Kanonik Dosya CRUD & Merkezi DocumentContext / Preview / PDF Kanalları (P2.2-C)
    LIST_FILES: "procurement:files:list",
    GET_BUDGET_CEILING_SUMMARY: "procurement:budget-ceiling:summary",
    LIST_CALENDAR_DOSSIERS: "procurement:calendar:list-dossiers",
    GET_PREVIEW_DOSYA_LISTS: "procurement:preview:dosya-lists",
    GET_PREVIEW_REFERENCE_LISTS: "procurement:preview:reference-lists",
    GET_PREVIEW_KURUM_INFO: "procurement:preview:kurum-info",
    PRELOAD_PREVIEW_DOCUMENT: "procurement:preview:preload-document",
    SYNC_PREVIEW_DOSSIER_HEADER: "procurement:preview:sync-dossier-header",
    // İhtiyaç Raporu (Lüzum Müzekkeresi) Kanalları
    IHTIYAC_RAPORU_LIST: "procurement:ihtiyac-raporu:list",
    IHTIYAC_RAPORU_GET: "procurement:ihtiyac-raporu:get",
    IHTIYAC_RAPORU_GET_KALEMLER: "procurement:ihtiyac-raporu:get-kalemler",
    IHTIYAC_RAPORU_NEXT_NO: "procurement:ihtiyac-raporu:next-no",
    IHTIYAC_RAPORU_CREATE: "procurement:ihtiyac-raporu:create",
    IHTIYAC_RAPORU_UPDATE: "procurement:ihtiyac-raporu:update",
    IHTIYAC_RAPORU_SAVE_KALEMLER: "procurement:ihtiyac-raporu:save-kalemler",
    IHTIYAC_RAPORU_DELETE: "procurement:ihtiyac-raporu:delete",
    IHTIYAC_RAPORU_DUPLICATE: "procurement:ihtiyac-raporu:duplicate",
    IHTIYAC_RAPORU_SAVE_SNAPSHOT: "procurement:ihtiyac-raporu:save-snapshot",
    IHTIYAC_RAPORU_LINK_TO_DOSYA: "procurement:ihtiyac-raporu:link-to-dosya",
    IHTIYAC_RAPORU_UNLINK_FROM_DOSYA:
        "procurement:ihtiyac-raporu:unlink-from-dosya",
    IHTIYAC_RAPORU_DOSYA_OPTIONS: "procurement:ihtiyac-raporu:dosya-options",
    IHTIYAC_RAPORU_LINKED_FOR_DOSYA:
        "procurement:ihtiyac-raporu:linked-for-dosya",
    // Birimler & Personel Atama Kanalları
    BIRIMLER_LIST: "procurement:birimler:list",
    BIRIMLER_LIST_PERSONEL: "procurement:birimler:list-personel",
    BIRIMLER_LIST_KURUMSAL_KODLAR: "procurement:birimler:list-kurumsal-kodlar",
    BIRIMLER_CREATE: "procurement:birimler:create",
    BIRIMLER_UPDATE: "procurement:birimler:update",
    BIRIMLER_DELETE: "procurement:birimler:delete",
    BIRIMLER_ADD_PERSONEL: "procurement:birimler:add-personel",
    BIRIMLER_ASSIGN_PERSONEL: "procurement:birimler:assign-personel",
    BIRIMLER_REMOVE_PERSONEL: "procurement:birimler:remove-personel",
    // Kurum Ayarları & Profil Kanalları
    KURUM_GET: "procurement:kurum:get",
    KURUM_LIST: "procurement:kurum:list",
    KURUM_SAVE: "procurement:kurum:save",
    KURUM_CREATE: "procurement:kurum:create",
    KURUM_DELETE: "procurement:kurum:delete",
    KURUM_LIST_BUTCE_ODENEK: "procurement:kurum:list-butce-odenek",
    KURUM_DELETE_BUTCE_ODENEK: "procurement:kurum:delete-butce-odenek",
    KURUM_LIST_KOD_SOZLUGU: "procurement:kurum:list-kod-sozlugu",
    // Bütçe Kodları Tanım Kanalları
    BUTCEKOD_LIST: "procurement:butcekod:list",
    BUTCEKOD_CREATE: "procurement:butcekod:create",
    BUTCEKOD_UPDATE: "procurement:butcekod:update",
    BUTCEKOD_DELETE: "procurement:butcekod:delete",
    // Denetim Masası Kanalları
    DENETIM_MASASI_LOAD_OVERVIEW: "procurement:denetim-masasi:load-overview",
    DENETIM_MASASI_LOAD_DOSYA_DETAIL:
        "procurement:denetim-masasi:load-dosya-detail",
    DENETIM_MASASI_TOGGLE_DOSYA_COMPLETED:
        "procurement:denetim-masasi:toggle-dosya-completed",
    // Dosya Kapatma & EKAP Hazırlık Merkezi Kanalları
    CLOSING_LIST_DOSSIERS: "procurement:closing:list-dossiers",
    CLOSING_SET_LOCK: "procurement:closing:set-lock",
    CLOSING_CLOSE: "procurement:closing:close",
    CLOSING_UPDATE_EKAP: "procurement:closing:update-ekap",
    CLOSING_NORMALIZE_TEMIN_NOS: "procurement:closing:normalize-temin-nos",
    // Home Dashboard Channels
    HOME_GET_DASHBOARD_STATS: "procurement:home:get-dashboard-stats",
    HOME_GET_ACTIVE_DOSYA_SUMMARY: "procurement:home:get-active-dosya-summary",
    HOME_LIST_ANNOUNCEMENTS_DATA: "procurement:home:list-announcements-data",
    HOME_GET_REFERENCE_META: "procurement:home:get-reference-meta",
    HOME_LIST_PRICE_RESEARCH_TABLE:
        "procurement:home:list-price-research-table",
    // Komisyon ve Görev Yönetimi Kanalları
    COMMISSION_LIST_TASKS: "procurement:commission:list-tasks",
    COMMISSION_SAVE_TASK: "procurement:commission:save-task",
    COMMISSION_DELETE_TASK: "procurement:commission:delete-task",
    COMMISSION_GET_DETAIL: "procurement:commission:get-detail",
    COMMISSION_ADD_MEMBER_SLOT: "procurement:commission:add-member-slot",
    COMMISSION_DELETE_MEMBER_SLOT: "procurement:commission:delete-member-slot",
    COMMISSION_ASSIGN_MEMBER_PERSONNEL:
        "procurement:commission:assign-member-personnel",
    COMMISSION_GET_ROLE_DETAIL: "procurement:commission:get-role-detail",
    COMMISSION_LIST_ACTIVE_PERSONNEL:
        "procurement:commission:list-active-personnel",
    COMMISSION_LIST_TEMPLATES: "procurement:commission:list-templates",
    COMMISSION_LIST_DOSSIER_OVERVIEW:
        "procurement:commission:list-dossier-overview",
    COMMISSION_LIST_HISTORY: "procurement:commission:list-history",
    COMMISSION_GET_HIZLI_KADRO_BUNDLE:
        "procurement:commission:get-hizli-kadro-bundle",
    COMMISSION_SAVE_HIZLI_KADRO: "procurement:commission:save-hizli-kadro",
    // Kurulum Sihirbazı & Başlangıç Takip Kanalları
    KURULUM_SYNC_AND_FETCH_TAKIP: "procurement:kurulum:sync-and-fetch-takip",
    KURULUM_DISMISS: "procurement:kurulum:dismiss",
    KURULUM_COMPLETE: "procurement:kurulum:complete",
    KURULUM_CHECK_SETUP_STATUS: "procurement:kurulum:check-setup-status",
    KURULUM_APPLY_SETUP: "procurement:kurulum:apply-setup",
    // Malzeme / Kalem Kütüphanesi Kanalları
    MALZEME_LIST: "procurement:malzeme:list",
    MALZEME_GET: "procurement:malzeme:get",
    MALZEME_LIST_POZLAR: "procurement:malzeme:list-pozlar",
    MALZEME_LIST_LINKED_DOSSIER_ROWS:
        "procurement:malzeme:list-linked-dossier-rows",
    MALZEME_COUNT_DOSSIER_LINKS: "procurement:malzeme:count-dossier-links",
    MALZEME_CHECK_NAME: "procurement:malzeme:check-name",
    MALZEME_CHECK_BARKOD: "procurement:malzeme:check-barkod",
    MALZEME_ADD: "procurement:malzeme:add",
    MALZEME_UPDATE: "procurement:malzeme:update",
    MALZEME_DELETE: "procurement:malzeme:delete",
    MALZEME_SEARCH_IN_DOSSIERS: "procurement:malzeme:search-in-dossiers",
    MALZEME_LIST_DOSSIER_USAGES: "procurement:malzeme:list-dossier-usages",
    MALZEME_LIST_DOSSIER_COMPANIONS:
        "procurement:malzeme:list-dossier-companions",
    // Notlar ve Görevler Kanalları
    NOTLAR_LIST: "procurement:notlar:list",
    NOTLAR_LIST_DOSYALAR: "procurement:notlar:list-dosyalar",
    NOTLAR_CREATE: "procurement:notlar:create",
    NOTLAR_TOGGLE: "procurement:notlar:toggle",
    NOTLAR_TOGGLE_PIN: "procurement:notlar:toggle-pin",
    NOTLAR_UPDATE: "procurement:notlar:update",
    NOTLAR_DELETE: "procurement:notlar:delete",
    // OKAS Kodu Kanalları
    OKASKOD_LIST: "procurement:okaskod:list",
    OKASKOD_ADD: "procurement:okaskod:add",
    OKASKOD_DELETE: "procurement:okaskod:delete",
    // Ölçü Birimleri & Dönüşümleri Kanalları
    OLCUBIRIMI_LIST: "procurement:olcubirimi:list",
    OLCUBIRIMI_SAVE: "procurement:olcubirimi:save",
    OLCUBIRIMI_DELETE: "procurement:olcubirimi:delete",
    BIRIM_DONUSUM_LIST: "procurement:olcubirimi:list-donusumler",
    BIRIM_DONUSUM_SAVE: "procurement:olcubirimi:save-donusum",
    BIRIM_DONUSUM_DELETE: "procurement:olcubirimi:delete-donusum",
    // Personel ve Unvan Geçmişi Kanalları
    PERSONEL_LIST: "procurement:personel:list",
    PERSONEL_LIST_ROLLER: "procurement:personel:list-roller",
    PERSONEL_LIST_UNVAN_GECMISI: "procurement:personel:list-unvan-gecmisi",
    PERSONEL_GET_UNVAN_AT_DATE: "procurement:personel:get-unvan-at-date",
    PERSONEL_ADD: "procurement:personel:add",
    PERSONEL_UPDATE: "procurement:personel:update",
    PERSONEL_DELETE: "procurement:personel:delete",
    PERSONEL_ADD_UNVAN_GECMISI: "procurement:personel:add-unvan-gecmisi",
    PERSONEL_UPDATE_UNVAN_GECMISI: "procurement:personel:update-unvan-gecmisi",
    PERSONEL_DELETE_UNVAN_GECMISI: "procurement:personel:delete-unvan-gecmisi",
    // Piyasa Fiyat Araştırması Kanalları
    PFA_LIST: "procurement:pfa:list",
    // Pozlar Kanalları
    POZ_LIST: "procurement:poz:list",
    POZ_ADD: "procurement:poz:add",
    POZ_UPDATE: "procurement:poz:update",
    POZ_DELETE: "procurement:poz:delete",
    POZ_BULK_ADD: "procurement:poz:bulk-add",
    // Raporlar Kanalları
    RAPORLAR_META: "procurement:raporlar:meta",
    RAPORLAR_DOSYA_LIST: "procurement:raporlar:dosya-list",
    RAPORLAR_DOKUMAN_LIST: "procurement:raporlar:dokuman-list",
    RAPORLAR_DOKUMAN_DOSYA_OPTIONS: "procurement:raporlar:dokuman-dosya-options",
    RAPORLAR_DOKUMAN_ADD: "procurement:raporlar:dokuman-add",
    RAPORLAR_DOKUMAN_DELETE: "procurement:raporlar:dokuman-delete",
    RAPORLAR_MUHTEVIYAT_BUNDLE: "procurement:raporlar:muhteviyat-bundle",
    RAPORLAR_BUTCE_ODENEK_BUNDLE: "procurement:raporlar:butce-odenek-bundle",
    RAPORLAR_BUTCE_ODENEK_SAVE: "procurement:raporlar:butce-odenek-save",
    RAPORLAR_MALZEME_HARCAMA: "procurement:raporlar:malzeme-harcama",
    RAPORLAR_OLAY_ORGUSU: "procurement:raporlar:olay-orgusu",
    // Rota Yönetimi Kanalları
    ROTA_GET_BOOTSTRAP_DATA: "procurement:rota:get-bootstrap-data",
    ROTA_AUTO_LINK_DOSYA_BIRIM: "procurement:rota:auto-link-dosya-birim",
    // Şablonlar & Placeholder Kanalları
    SABLON_LIST: "procurement:sablon:list",
    SABLON_HISTORY: "procurement:sablon:history",
    SABLON_LIST_PLACEHOLDERS: "procurement:sablon:list-placeholders",
    SABLON_LIST_DB_TABLES: "procurement:sablon:list-db-tables",
    SABLON_LIST_DB_COLUMNS: "procurement:sablon:list-db-columns",
    SABLON_SAVE: "procurement:sablon:save",
    SABLON_DELETE: "procurement:sablon:delete",
    SABLON_ADD_PLACEHOLDER: "procurement:sablon:add-placeholder",
    SABLON_UPDATE_PLACEHOLDER: "procurement:sablon:update-placeholder",
    SABLON_DELETE_PLACEHOLDER: "procurement:sablon:delete-placeholder",
    // System / Mevzuat / Takip / Hızlı Dosya / Harici Aktarım Kanalları
    SYSTEM_KIK_LIMIT_LIST: "procurement:system:kik-limit-list",
    SYSTEM_KIK_LIMIT_UPSERT: "procurement:system:kik-limit-upsert",
    SYSTEM_KIK_LIMIT_DELETE: "procurement:system:kik-limit-delete",
    SYSTEM_MALI_LIST_KOD_SOZLUGU: "procurement:system:mali-list-kod-sozlugu",
    SYSTEM_MALI_SAVE_KOD_SOZLUGU: "procurement:system:mali-save-kod-sozlugu",
    SYSTEM_LIST_ASAMALAR: "procurement:system:list-asamalar",
    SYSTEM_GET_STARRED_DOCS: "procurement:system:get-starred-docs",
    SYSTEM_SET_STARRED_DOCS: "procurement:system:set-starred-docs",
    SYSTEM_TAKIP_UPDATE_DOSYA: "procurement:system:takip-update-dosya",
    SYSTEM_TAKIP_LIST_BELGELER: "procurement:system:takip-list-belgeler",
    SYSTEM_TAKIP_LIST_ALL_BELGELER: "procurement:system:takip-list-all-belgeler",
    SYSTEM_TAKIP_LIST_KOMISYONLAR: "procurement:system:takip-list-komisyonlar",
    SYSTEM_TAKIP_TOGGLE_SIGN: "procurement:system:takip-toggle-sign",
    SYSTEM_TAKIP_UPSERT_BELGE: "procurement:system:takip-upsert-belge",
    SYSTEM_TAKIP_UPDATE_BELGE: "procurement:system:takip-update-belge",
    SYSTEM_TAKIP_DELETE_BELGE: "procurement:system:takip-delete-belge",
    SYSTEM_DOSYA_UPDATE_HESAPLAMA_ESASI:
        "procurement:system:dosya-update-hesaplama-esasi",
    SYSTEM_DOSYA_UPDATE_KAYNAK_ID: "procurement:system:dosya-update-kaynak-id",
    SYSTEM_DOSYA_UPDATE_STAGE_STATUS:
        "procurement:system:dosya-update-stage-status",
    SYSTEM_DOSYA_TOGGLE_LOCK: "procurement:system:dosya-toggle-lock",
    SYSTEM_DOSYA_PERSIST_PROGRESS: "procurement:system:dosya-persist-progress",
    SYSTEM_HIZLI_DOSYA_LIST: "procurement:system:hizli-dosya-list",
    SYSTEM_HIZLI_DOSYA_SOFT_DELETE: "procurement:system:hizli-dosya-soft-delete",
    SYSTEM_HIZLI_DOSYA_INSERT: "procurement:system:hizli-dosya-insert",
    SYSTEM_HIZLI_DOSYA_UPDATE: "procurement:system:hizli-dosya-update",
    SYSTEM_HARICI_LIST_DOSSIERS: "procurement:system:harici-list-dossiers",
    SYSTEM_HARICI_SEARCH_DOSSIERS: "procurement:system:harici-search-dossiers",
    SYSTEM_HARICI_EXECUTE_TX: "procurement:system:harici-execute-tx",
    SYSTEM_HARICI_GET_DOSSIER_LOCK: "procurement:system:harici-get-dossier-lock",
    SYSTEM_HARICI_LIST_TEMIN_NUMBERS: "procurement:system:harici-list-temin-numbers",
    SYSTEM_HARICI_SYNC_IHTIYAC_RAPORU: "procurement:system:harici-sync-ihtiyac-raporu",
    // Taşınır Kod Kanalları
    TASINIRKOD_LIST: "procurement:tasinirkod:list",
    TASINIRKOD_ADD: "procurement:tasinirkod:add",
    TASINIRKOD_DELETE: "procurement:tasinirkod:delete",
    // Test Ekranları Snapshot Kanalları
    TEST_EKRANLARI_LIST_SNAPSHOTS: "procurement:test-ekranlari:list-snapshots",
    // Suppliers Management & Matching Channels
    SUPPLIERS_LIST_MATCHING_DATA: "procurement:suppliers:list-matching-data",
    SUPPLIERS_LIST_ATTACHED_DOSSIERS:
        "procurement:suppliers:list-attached-dossiers",
    SUPPLIERS_MERGE: "procurement:suppliers:merge",
    SUPPLIERS_ASSIGN_CODE: "procurement:suppliers:assign-code",
    SUPPLIERS_DELETE_STUB: "procurement:suppliers:delete-stub",
    SUPPLIERS_AUTO_ASSIGN_CODES: "procurement:suppliers:auto-assign-codes",
    SUPPLIERS_SYNC_ORPHAN_BIDS: "procurement:suppliers:sync-orphan-bids",
    SUPPLIERS_LIST_HISTORY: "procurement:suppliers:list-history",
    SUPPLIERS_LIST_DOSSIER_ITEMS: "procurement:suppliers:list-dossier-items",
    SUPPLIERS_LIST_WON_DOSSIERS: "procurement:suppliers:list-won-dossiers",
    // Dosya Detay & Alt Ekranlar (Evrak Akışı, Çıktı Merkezi, Kanban, İmzalı Belgeler) Kanalları
    DOSYA_DETAIL_GET_SUMMARY_FIELDS: "procurement:dosya:get-summary-fields",
    DOSYA_DETAIL_UPDATE_FIELDS: "procurement:dosya:update-fields",
    DOSYA_DETAIL_LIST_GUARD_FIRMS: "procurement:dosya:list-guard-firms",
    DOSYA_DETAIL_LIST_AMBAR_OPTIONS: "procurement:dosya:list-ambar-options",
    DOSYA_DETAIL_GET_READY_SNAPSHOT_COUNT:
        "procurement:dosya:get-ready-snapshot-count",
    DOSYA_DETAIL_LIST_OVERVIEW_SUMMARIES:
        "procurement:dosya:list-overview-summaries",
    DOSYA_DETAIL_LIST_ATTACHMENTS: "procurement:dosya:list-attachments",
    DOSYA_DETAIL_LIST_SIGNED_DOCS: "procurement:dosya:list-signed-docs",
    DOSYA_DETAIL_UPDATE_SIGNED_DOC_JSON:
        "procurement:dosya:update-signed-doc-json",
    DOSYA_DETAIL_DELETE_SIGNED_DOC: "procurement:dosya:delete-signed-doc",
    DOSYA_DETAIL_RECORD_CALCULATION_REVISION:
        "procurement:dosya:record-calculation-revision",
    DOSYA_DETAIL_GET_BELGE_ADAPTER_DATA:
        "procurement:dosya:get-belge-adapter-data",
    DOSYA_DETAIL_GET_TEKLIF_MEKTUBU_DATA:
        "procurement:dosya:get-teklif-mektubu-data",
    DOSYA_DETAIL_LIST_CATALOG_FOR_SYNC:
        "procurement:dosya:list-catalog-for-sync",
    DOSYA_DETAIL_SYNC_KALEM_FROM_CATALOG:
        "procurement:dosya:sync-kalem-from-catalog",
    DOSYA_DETAIL_LIST_EVRAK_AKISI_DOSSIERS:
        "procurement:dosya:list-evrak-akisi-dossiers",
    DOSYA_DETAIL_RESOLVE_EVRAK_AKISI_DOSSIER:
        "procurement:dosya:resolve-evrak-akisi-dossier",
    DOSYA_DETAIL_GET_EVRAK_AKISI_CONTEXT:
        "procurement:dosya:get-evrak-akisi-context",
    DOSYA_DETAIL_INSERT_SIGNED_DOC: "procurement:dosya:insert-signed-doc",
    DOSYA_DETAIL_GET_CIKTI_MERKEZI_STATUS:
        "procurement:dosya:get-cikti-merkezi-status",
    DOSYA_DETAIL_GET_EXCEL_EXPORT_BUNDLE:
        "procurement:dosya:get-excel-export-bundle",
    DOSYA_DETAIL_UPSERT_KANBAN_BELGE: "procurement:dosya:upsert-kanban-belge",
    DOSYA_DETAIL_MARK_DOCS_SIGNED_BULK:
        "procurement:dosya:mark-docs-signed-bulk",
    // Wave 3 & 4
    DOSYA_DETAIL_DELETE_KALEM_WITH_BIDS:
        "procurement:dosya:delete-kalem-with-bids",
    DOSYA_DETAIL_INSERT_TEMIN_KALEM: "procurement:dosya:insert-temin-kalem",
    DOSYA_DETAIL_LIST_LIBRARY_KALEM_KEYS:
        "procurement:dosya:list-library-kalem-keys",
    DOSYA_DETAIL_INSERT_LIBRARY_KALEM: "procurement:dosya:insert-library-kalem",
    DOSYA_DETAIL_LIST_KOMISYON_WITH_SABLONS:
        "procurement:dosya:list-komisyon-with-sablons",
    DOSYA_DETAIL_GET_MALZEME_EXCEL_BUNDLE:
        "procurement:dosya:get-malzeme-excel-bundle",
    DOSYA_DETAIL_GET_DOSYA_SCREEN_BUNDLE:
        "procurement:dosya:get-dosya-screen-bundle",
    DOSYA_DETAIL_GET_DB_TABLE_COUNTS: "procurement:dosya:get-db-table-counts",
    DOSYA_DETAIL_GET_PIYASA_FIYAT_BUNDLE:
        "procurement:dosya:get-piyasa-fiyat-bundle",
    DOSYA_DETAIL_LIST_PIYASA_KOMISYON: "procurement:dosya:list-piyasa-komisyon",
    DOSYA_DETAIL_UPSERT_PIYASA_DOC: "procurement:dosya:upsert-piyasa-doc",
    DOSYA_DETAIL_UPDATE_PIYASA_DOC_DATE:
        "procurement:dosya:update-piyasa-doc-date",
    DOSYA_DETAIL_DELETE_PIYASA_DOC: "procurement:dosya:delete-piyasa-doc",
    DOSYA_DETAIL_GET_KOMISYON_ATAMA_BUNDLE:
        "procurement:dosya:get-komisyon-atama-bundle",
    DOSYA_DETAIL_LIST_GLOBAL_KOMISYON_MEMBERS:
        "procurement:dosya:list-global-komisyon-members",
    DOSYA_DETAIL_UPDATE_PERSONNEL_PREF:
        "procurement:dosya:update-personnel-pref",
    DOSYA_DETAIL_RECORD_KOMISYON_HISTORY:
        "procurement:dosya:record-komisyon-history",
    DOSYA_DETAIL_SYNC_GLOBAL_KOMISYON: "procurement:dosya:sync-global-komisyon",
    DOSYA_DETAIL_GET_KOMISYON_COUNT: "procurement:dosya:get-komisyon-count",
    DOSYA_DETAIL_MARK_KOMISYON_SEEDED: "procurement:dosya:mark-komisyon-seeded",
    DOSYA_DETAIL_LIST_KOMISYON_RAW: "procurement:dosya:list-komisyon-raw",
    DOSYA_DETAIL_UPDATE_SABLON_TERCIHLERI:
        "procurement:dosya:update-sablon-tercihleri",
    DOSYA_DETAIL_LIST_KABUL_KOMISYON: "procurement:dosya:list-kabul-komisyon",
    DOSYA_DETAIL_GET_KABUL_DOSYA_SUMMARY:
        "procurement:dosya:get-kabul-dosya-summary",
    DOSYA_DETAIL_LIST_FATURA_BELGELERI:
        "procurement:dosya:list-fatura-belgeleri",
    DOSYA_DETAIL_INSERT_FATURA_BELGE: "procurement:dosya:insert-fatura-belge",
    DOSYA_DETAIL_UPDATE_FATURA_BELGE: "procurement:dosya:update-fatura-belge",
    // Mali Yönetim & Fatura / Ödeme Süreçleri Kanalları
    MALI_YONETIM_LOAD_OVERVIEW: "procurement:mali-yonetim:load-overview",
    MALI_YONETIM_LIST_DOSYA_FATURALAR:
        "procurement:mali-yonetim:list-dosya-faturalar",
    MALI_YONETIM_SAVE_FATURA: "procurement:mali-yonetim:save-fatura",
    MALI_YONETIM_TOGGLE_FATURA_DURUM:
        "procurement:mali-yonetim:toggle-fatura-durum",
    MALI_YONETIM_DELETE_FATURA: "procurement:mali-yonetim:delete-fatura",
    MALI_YONETIM_TOGGLE_SOZLESME: "procurement:mali-yonetim:toggle-sozlesme",
    MALI_YONETIM_TOGGLE_DOSYA_LOCK:
        "procurement:mali-yonetim:toggle-dosya-lock",
    CREATE_FILE: "procurement:files:create",
    UPDATE_FILE: "procurement:files:update",
    DELETE_FILE: "procurement:files:delete",
    HARD_DELETE_FILE: "procurement:files:hard-delete",
    BULK_DELETE_FILES: "procurement:files:bulk-delete",
    BULK_HARD_DELETE_FILES: "procurement:files:bulk-hard-delete",
    OPEN_FILE: "procurement:files:open",
    NEXT_FILE_NUMBER: "procurement:files:next-number",
    GET_FILE_COUNTS: "procurement:files:counts",
    CLONE_FILE: "procurement:files:clone",
    GET_DOCUMENT_CONTEXT: "procurement:documents:get-context",
    LIST_AVAILABLE_TEMPLATES: "procurement:documents:list-templates",
    PREVIEW_DOCUMENT: "procurement:documents:preview",
    EXPORT_DOCUMENT_PDF: "procurement:documents:export-pdf",
    COMPILE_DOCUMENT_HTML: "procurement:documents:compile-html",
    // Merkezi Belge Örneği (DocumentInstanceService) Kanalları
    DOC_INSTANCE_CREATE: "procurement:doc-instance:create",
    DOC_INSTANCE_OPEN: "procurement:doc-instance:open",
    DOC_INSTANCE_GET: "procurement:doc-instance:get",
    DOC_INSTANCE_LIST: "procurement:doc-instance:list",
    DOC_INSTANCE_UPDATE: "procurement:doc-instance:update",
    DOC_INSTANCE_PATCH: "procurement:doc-instance:patch",
    DOC_INSTANCE_SAVE: "procurement:doc-instance:save",
    DOC_INSTANCE_DELETE: "procurement:doc-instance:delete",
    DOC_INSTANCE_RESET: "procurement:doc-instance:reset",
    DOC_INSTANCE_LOCK: "procurement:doc-instance:lock",
    DOC_INSTANCE_UNLOCK: "procurement:doc-instance:unlock",
    DOC_INSTANCE_REVISIONS: "procurement:doc-instance:revisions",
} as const;

export interface BudgetCeilingFileSummaryItem {
    id: number;
    dosya_no?: string | null;
    ad?: string | null;
    tur?: string | null;
    tarih?: string | null;
    kullanilabilir_odenek?: string | null;
    toplam_tutar: number;
}

export interface PreviewReferenceListsResult {
    personel: Record<string, unknown>[];
    birim: Record<string, unknown>[];
}

export interface PreviewDosyaListsResult extends PreviewReferenceListsResult {
    firma: Record<string, unknown>[];
    komisyon: Record<string, unknown>[];
}

export interface SyncPreviewDossierHeaderInput {
    dosyaId: number;
    sunulacakMakam?: string | null;
    evrakSayisi?: string | null;
    teminNo?: string | null;
}

export interface SyncPreviewDossierHeaderResult {
    updated: boolean;
    changes: number;
}

export interface PreviewKurumInfoRow {
    kurum_adi?: string | null;
    kurum_anteti?: string | null;
    makam_adi?: string | null;
    sunulacak_makam_secimi?: "kurum" | "makam" | null;
    sunulacak_kurum_adi?: string | null;
    makam_adi_custom?: string | null;
    harcama_birim_adi?: string | null;
    il?: string | null;
    ilce?: string | null;
}

export interface PreloadPreviewDocumentInput {
    dosyaId: number;
    templateId: string;
    scopeKey?: string;
}

export interface PreloadPreviewDocumentResult {
    resolvedData: Record<string, unknown>;
}

export interface BirimDto {
    id: number;
    birim_adi: string;
    antet_ek_satir: string;
    ihtiyac_yeri_eki: string;
    sunum_makami: string;
    e_butce: string;
    say2000i: string;
    dtvt_kodu?: string;
    detsis_kodu?: string;
    muhasebe_kodu?: string;
    muhasebe_adi?: string;
    harcama_kodu?: string;
    harcama_adi?: string;
    ayrintili_bilgi_personel: string;
    ilgili_personel_id: number | null;
    aktif_mi: number;
    created_at: string;
    personel_sayisi?: number;
}

export type BirimInputDto = Omit<
    BirimDto,
    "id" | "aktif_mi" | "created_at" | "personel_sayisi"
>;

export interface BirimUpdateInputDto {
    id: number;
    data: Partial<BirimInputDto>;
}

export interface BirimPersonelDto {
    id: number;
    ad_soyad: string;
    unvan: string | null;
    gorev: string | null;
    birim: string | null;
    birim_id: number | null;
    sicil_no: string | null;
    telefon: string | null;
    eposta: string | null;
    aktif_mi: number;
}

export interface KurumsalKodDto {
    kod: string;
    aciklama: string;
}

export interface AddPersonelToBirimDto {
    birimId: number;
    birimAdi: string;
    ad_soyad: string;
    unvan?: string;
    gorev?: string;
    sicil_no?: string;
    telefon?: string;
    eposta?: string;
    setAsIlgiliPersonel?: boolean;
}

export interface AssignPersonelToBirimDto {
    personelIds: number[];
    birimId: number;
    birimAdi: string;
}

export interface RemovePersonelFromBirimDto {
    personelId: number;
    birimId: number;
}

export interface BirimMutationResult {
    id: number;
}

export interface KurumDto extends Record<string, unknown> {
    id: number;
    kurum_adi?: string | null;
    kurum_anteti?: string;
    makam_adi?: string;
    sunulacak_makam_secimi?: "kurum" | "makam";
    sunulacak_kurum_adi?: string;
    makam_adi_custom?: string;
    ust_kurum_adi?: string;
    logo_sol?: string;
    logo_sag?: string;
    logo_kurum?: string;
    limit_tipi?: string;
    finansman_kodu?: string;
    kurum_tipi?: string;
    alt_kurum_tipi?: string;
    alt_kurum_ozel_tanim?: string;
    alt_kurum_bizim?: string;
    alt_kurum_bulunma?: string;
    alt_kurum_sizin?: string;
    alt_kurum_onun?: string;
    alt_kurum_onlarin?: string;
    ebutce_kodu?: string;
    say2000i_kodu?: string;
    fonksiyonel_kod?: string;
    muhasebe_birim_kodu?: string;
    muhasebe_birim_adi?: string;
    harcama_birim_kodu?: string;
    harcama_birim_adi?: string;
    dtvt_kodu?: string;
    detsis_kodu?: string | null;
    konu_ortalama_siniri?: string;
    adres?: string;
    ilce?: string;
    posta_kodu?: string;
    il?: string;
    telefon?: string;
    faks?: string;
    eposta?: string;
    kep_adresi?: string;
    web_sitesi?: string;
    kurum_baskani?: string;
    baskan_unvani?: string;
    harcama_yetkilisi?: string;
    created_by?: number | null;
    created_at?: string;
    updated_by?: number | null;
    updated_at?: string;
    is_active?: number | null;
    is_deleted?: number | null;
}

export interface KurumSaveInputDto {
    id: number;
    data: Record<string, unknown>;
}

export interface KurumMutationResult {
    id: number;
}

export interface KurumButceOdenekDto {
    id?: number;
    birim_id?: number;
    birim_adi: string;
    kurumsal_kod?: string;
    butce_kodu: string;
    butce_kalemi: string;
    butce_turu: string;
    butce_yili: number;
    yillik_odenek: number;
    aciklama?: string;
}

export interface KurumKodSozluguDto {
    id?: number;
    tur?: string;
    kod?: string;
    aciklama?: string;
    ust_kod?: string | null;
    aktif_mi?: number;
    [key: string]: unknown;
}

export interface ButceKodDto {
    id: number;
    kod: string;
    duzey_1: string | null;
    duzey_2: string | null;
    duzey_3: string | null;
    duzey_4: string | null;
    duzey: number;
    hesap_kodu: string | null;
    hesap_adi: string;
    butce_turu: string | null;
    aciklama: string | null;
    aktif_mi: number;
    created_at?: string;
    updated_at?: string;
}

export interface ButceKodInputDto {
    kod: string;
    duzey_1?: string | null;
    duzey_2?: string | null;
    duzey_3?: string | null;
    duzey_4?: string | null;
    duzey?: number;
    hesap_kodu?: string | null;
    hesap_adi: string;
    butce_turu?: string | null;
    aciklama?: string | null;
    aktif_mi?: number;
}

export interface ButceKodUpdateInputDto extends ButceKodInputDto {
    id: number;
}

export interface ButceKodMutationResult {
    id: number;
}

export interface DenetimMasasiDossierStatsDto {
    total: number;
    completed: number;
}

export interface DenetimMasasiDossierRowDto {
    id: number;
    temin_no?: string | number | null;
    konu?: string | null;
    tur?: string | null;
    durum_asama_id?: number | null;
    status?: string | null;
    updated_at?: string | null;
    ready_count: number;
}

export interface DenetimMasasiRecurringBidderRowDto {
    firma_id: number | null;
    unvan: string;
    vergi_no: string;
    dosya_sayisi: number;
    teklif_sayisi: number;
    kazanma_sayisi: number;
    yasaklilik_eksik_sayisi: number;
    toplam_kazanilan_tutar: number;
}

export interface DenetimMasasiTypeBreakdownRowDto {
    tur: string;
    dosya_sayisi: number;
    toplam_tutar: number;
}

export interface DenetimMasasiLowCompetitionRowDto {
    id: number;
    temin_no?: string | number | null;
    konu?: string | null;
    status?: string | null;
    durum_asama_id?: number | null;
    istekli_sayisi: number;
    teklif_veren_sayisi: number;
}

export interface DenetimMasasiOverviewDto {
    dossierStats: DenetimMasasiDossierStatsDto;
    allDossiers: DenetimMasasiDossierRowDto[];
    recurringBidders: DenetimMasasiRecurringBidderRowDto[];
    typeBreakdown: DenetimMasasiTypeBreakdownRowDto[];
    lowCompetitionDossiers: DenetimMasasiLowCompetitionRowDto[];
}

export interface DenetimMasasiSnapshotRowDto {
    id: number;
    sablon_kodu?: string | null;
    updated_at?: string | null;
}

export interface DenetimMasasiAttachmentRowDto {
    id: number;
    dosya_adi?: string | null;
    dosya_yolu?: string | null;
    sablon_id?: number | string | null;
    created_at?: string | null;
}

export interface DenetimMasasiInvitedFirmRowDto {
    id: number;
    firma_id?: number | null;
    unvan?: string | null;
    teklif_durumu?: string | null;
    teklif_toplami_kurus?: number | null;
    ilgili_kisi?: string | null;
    email?: string | null;
    vergi_no?: string | null;
}

export interface DenetimMasasiDosyaDetailDto {
    activeDosya: Record<string, unknown> | null;
    snapshots: DenetimMasasiSnapshotRowDto[];
    attachments: DenetimMasasiAttachmentRowDto[];
    invitedFirms: DenetimMasasiInvitedFirmRowDto[];
}

export interface DenetimMasasiToggleCompletedInputDto {
    dosyaId: number;
    isDone: boolean;
}

export interface DenetimMasasiToggleCompletedResultDto {
    dosyaId: number;
    durum_asama_id: 4 | 5;
    status: "devam_ediyor" | "tamamlandi";
    updated_at: string;
}

export interface ClosingSetLockInputDto {
    id: number;
    isLocked: 0 | 1;
    lockReason: string | null;
}

export interface ClosingCloseInputDto {
    id: number;
}

export interface ClosingUpdateEkapInputDto {
    id: number;
    ekapNo: string | null;
    isEkapSent: 0 | 1;
}

export interface ClosingMutationResultDto {
    updated: boolean;
}

export interface ClosingNormalizeTeminNosResultDto {
    updatedCount: number;
}

export interface SupplierUsageStatsDto {
    firma_id: number;
    dosya_sayisi: number;
    toplam_teklif: number;
    kazandi_sayisi: number;
}

export interface SupplierMatchingDataDto {
    firms: Record<string, unknown>[];
    usages: SupplierUsageStatsDto[];
}

export interface SupplierAttachedDossierDto {
    dosya_id: number;
    temin_no: string;
    konu: string;
    tur: string;
    teklif_toplami: number;
    kazandi_mi: number;
    status: string;
    temin_tarihi: string;
}

export interface SupplierMergeInputDto {
    sourceId: number;
    targetId: number;
}

export interface SupplierMergeResultDto {
    merged: boolean;
    sourceId: number;
    targetId: number;
}

export interface SupplierAssignCodeResultDto {
    supplierId: number;
    code: string;
}

export interface SupplierDeleteResultDto {
    deleted: boolean;
    supplierId: number;
}

export interface SupplierAutoAssignCodesResultDto {
    assignedCount: number;
}

export interface SupplierSyncOrphanBidsResultDto {
    updatedCount: number;
}

export interface SupplierHistoryRecordDto {
    dosya_id: number;
    temin_no: string;
    konu: string;
    tur: string;
    dosya_acilis_tarihi: string;
    temin_tarihi: string;
    status: string;
    teklif_toplami: number;
    kazandi_mi: number;
    teklif_durumu: string;
    yaklasik_maliyet: number;
    firma_id_kazanan: number;
    firma_unvan_kazanan: string;
    davet_tarihi: string;
}

export interface SupplierDossierItemDto {
    kalem_adi: string;
    miktar: number;
    birim: string;
    kdv_orani: number;
    birim_fiyat: number;
}

export interface SupplierWonDossierDto {
    temin_dosya_id: number;
    temin_no: string;
    konu: string;
}

export interface MaliYonetimOverviewDosyaRow {
    id: number;
    temin_no: string;
    konu: string;
    yaklasik_maliyet: number;
    net_odenen: number;
    odenek_kalemi: string;
    kurumsal_kod: string;
    fonksiyonel_kod: string;
    finansman_kodu: string;
    birim: string;
    status: string;
    durum_asama_id: number;
    sozlesme_yapilacak_mi: number;
    tur: string;
    butce_yili: number;
    tarih: string;
    temin_usulu?: string | null;
    kesinti_karar_pulu?: number | null;
}

export interface MaliYonetimSnapshotRow {
    dosya_id: number;
    sablon_kodu: string | null;
    veri_json: string | null;
}

export interface MaliYonetimButceOdenekRow {
    id: number;
    birim_adi?: string | null;
    kurumsal_kod?: string | null;
    butce_kodu?: string | null;
    butce_kalemi?: string | null;
    butce_turu?: string | null;
    butce_yili?: number | null;
    yillik_odenek: number;
    aciklama?: string | null;
}

export interface MaliYonetimKazananFirmaRow {
    dosya_id: number;
    unvan: string | null;
    vergi_no: string | null;
}

export interface MaliYonetimOverviewBundleDto {
    dosyalar: MaliYonetimOverviewDosyaRow[];
    snapshots: MaliYonetimSnapshotRow[];
    tanimOdenekler: MaliYonetimButceOdenekRow[];
    kazananFirmalar: MaliYonetimKazananFirmaRow[];
}

export interface MaliYonetimDosyaFaturaRow {
    id: number;
    temin_no?: string | null;
    konu?: string | null;
    tur?: string | null;
    yaklasik_maliyet?: number | null;
    net_odenen?: number | null;
    kdv?: number | null;
    kesinti_damga?: number | null;
    kesinti_karar_pulu?: number | null;
    kesinti_kdv_tevkifat?: number | null;
    sozlesme_yapilacak_mi: number;
    kayit_kaynagi?: string | null;
    kaynak_kayit_id?: number | null;
    is_locked?: number | null;
    lock_reason?: string | null;
    butce_kodu?: string | null;
    ekonomik_kod?: string | null;
    harcama_birimi?: string | null;
    durum_asama_id?: number | null;
    status?: string | null;
    created_at?: string | null;
    temin_tarihi?: string | null;
    dosya_acilis_tarihi?: string | null;
    sablon_tercihleri?: string | null;
    tanim_unvan?: string | null;
    tanim_vkn?: string | null;
    tanim_iban?: string | null;
    dosya_firma_unvan?: string | null;
    dosya_firma_vkn?: string | null;
    kazanan_teklif_toplami?: number | null;
    en_dusuk_firma_unvan?: string | null;
    en_dusuk_firma_vkn?: string | null;
    en_dusuk_teklif_toplami?: number | null;
    birim_adi?: string | null;
}

export interface MaliYonetimDosyaFaturaBundleDto {
    dosyalar: MaliYonetimDosyaFaturaRow[];
    snapshots: MaliYonetimSnapshotRow[];
}

export type HomeFilterMode =
    | "dogrudan_temin"
    | "ihale"
    | "devlet_ihale_2886"
    | "all";

export interface HomeDashboardStatsInputDto {
    filterMode?: HomeFilterMode;
    limitType?: string;
}

export interface HomeBirimHarcamaStatDto {
    id: number;
    birim_adi: string;
    dosya_sayisi: number;
    toplam_harcama: number;
    yaklasik_maliyet?: number;
    net_odenen?: number;
    yuzde: number;
}

export interface HomeKikLimitStatDto {
    donem_kodu: string;
    baslangic_tarihi: string;
    bitis_tarihi: string;
    limit: number;
    tekAlimEsigi: number;
    yillikOdenekToplam: number;
    yuzdeOnTavan: number;
    odenekKalemSayisi: number;
    hasOdenekTanim: boolean;
    harcananTutar: number;
    kalanTutar: number;
    tuketimYuzdesi: number;
    durum: "normal" | "uyari" | "kritik" | "asildi" | "tanimsiz";
    limitType: string;
}

export interface HomeDashboardStatsDto {
    ihaleDosyaSayisi: number;
    kayitliFirmaSayisi: number;
    kayitliPersonelSayisi: number;
    toplamYaklasikMaliyet: number;
    malYaklasikMaliyet: number;
    hizmetYaklasikMaliyet: number;
    yapimYaklasikMaliyet: number;
    danismanlikYaklasikMaliyet: number;
    aylikHarcamalar: { ay: string; tutar: number }[];
    ihalelereSecilenFirmaSayisi: number;
    ihalelereKatilanFirmaSayisi: number;
    ihaleEdilenMalzemeSayisi: number;
    kayitliBirimSayisi: number;
    kayitliAmbarSayisi: number;
    aktifDosyaSayisi: number;
    tamamlananDosyaSayisi: number;
    malDosyaSayisi: number;
    hizmetDosyaSayisi: number;
    yapimDosyaSayisi: number;
    danismanlikDosyaSayisi: number;
    enCokSecilenFirma: { unvan: string; count: number } | null;
    enCokHarcamaYapanBirim: { birim_adi: string; total: number } | null;
    dogrudanTeminSayisi: number;
    dogrudanTeminMaliyet: number;
    acikIhaleSayisi: number;
    acikIhaleMaliyet: number;
    pazarlikSayisi: number;
    pazarlikMaliyet: number;
    hakediseSayisi: number;
    hakediseMaliyet: number;
    birimHarcamalari: HomeBirimHarcamaStatDto[];
    kikLimitStat: HomeKikLimitStatDto | null;
}

export interface HomeActiveDosyaSummaryDto {
    teminNo: string | null;
    konu: string | null;
    tur: string;
    birimAdi: string | null;
    secilenFirma: string | null;
    katilanFirmaSayisi: number;
    malzemeSayisi: number;
    yaklasikMaliyet: number;
    butceKodu: string | null;
    ihaleSekli: string | null;
    kdv: string | null;
    teklifSozlesmeTuru: string | null;
    tekrarNo: number | null;
    durumAsamaId: number | null;
}

export interface HomeAnnouncementLogRowDto {
    id: number;
    title: string | null;
    message: string | null;
    type: string | null;
    created_at: string | null;
}

export interface HomeAnnouncementRecentFileRowDto {
    id: number;
    temin_no: string | null;
    konu: string | null;
    yaklasik_maliyet: number | null;
    durum_asama_id: number | null;
    created_at: string | null;
    status: string | null;
    firma_adi: string | null;
    birim_adi: string | null;
}

export interface HomeAnnouncementTrashedFileRowDto {
    id: number;
    temin_no: string | null;
    konu: string | null;
    updated_at: string | null;
}

export interface HomeAnnouncementsDataDto {
    systemLogs: HomeAnnouncementLogRowDto[];
    recentFiles: HomeAnnouncementRecentFileRowDto[];
    trashedFiles: HomeAnnouncementTrashedFileRowDto[];
}

export interface HomeReferenceMetaDto {
    asamalar: Record<string, unknown>[];
    harcamaYetkilisi: {
        ad_soyad: string;
        unvan: string | null;
    } | null;
}

export interface CommissionTaskDto {
    id: number;
    ad: string;
    aciklama?: string | null;
    aktif_mi?: number | null;
    kullanim_sayisi?: number;
    kullanilan_komisyonlar?: string | null;
}

export interface CommissionTaskSaveInputDto {
    id?: number | null;
    ad: string;
    aciklama?: string | null;
}

export interface CommissionDetailMemberDto {
    role_id: number;
    komisyon_id: number;
    personel_id: number | null;
    gorev_id: number;
    asil_mi: number;
    ad_soyad?: string | null;
    unvan?: string | null;
    gorev_adi?: string | null;
}

export interface CommissionDetailDto {
    id: number;
    ad: string;
    tur?: string | null;
    aciklama?: string | null;
    aktif_mi?: number | null;
    uyeler: CommissionDetailMemberDto[];
}

export interface CommissionRoleDetailDto {
    id: number;
    komisyon_id: number;
    gorev_id: number;
    asil_mi: number;
    sira?: number | null;
    personel_id: number | null;
    gorev_adi?: string | null;
    komisyon_adi?: string | null;
    mevcut_personel?: string | null;
    mevcut_unvan?: string | null;
}

export interface CommissionPersonnelDto {
    id: number;
    ad_soyad: string;
    unvan: string | null;
    birim?: string | null;
    birim_id?: number | null;
}

export interface CommissionTemplatesBundleDto {
    komisyonlar: Record<string, unknown>[];
    members: Record<string, unknown>[];
}

export interface CommissionDossierOverviewDto {
    dosyalar: Record<string, unknown>[];
    members: Record<string, unknown>[];
}

export interface CommissionHistoryRowDto {
    id: number;
    temin_dosya_id: number;
    komisyon_turu?: string | null;
    islem_turu?: string | null;
    islem_yapan?: string | null;
    snapshot_data?: string | null;
    created_at?: string | null;
    dosya_no?: string | null;
    is_tanimi?: string | null;
}

export interface CommissionHizliKadroBundleDto {
    masterData: Record<string, unknown>[];
    fileData: Record<string, unknown>[];
}

export interface CommissionHizliKadroRowInputDto {
    gorevId: number | null;
    gorevAd: string;
    personelId: number | null;
    asilMi: number;
    imzaTuru?: string;
    belgeSablonIds: string[] | null;
}

export interface CommissionHizliKadroSaveInputDto {
    komisyonId: number;
    komisyonAdi: string;
    activeDosyaId?: number | null;
    syncToActiveFile: boolean;
    rows: CommissionHizliKadroRowInputDto[];
}

export interface KurulumTakipItemDto {
    id?: number;
    adim_kodu: string;
    adim_adi: string;
    tablo_adi: string;
    kayit_sayisi: number;
    durum: "tamamlandi" | "bekliyor" | "atlandi";
    ozet_bilgi: string;
    detay_json?: string | null;
    updated_at?: string;
}

export interface KurulumGenelDurumuDto {
    isNewWorkspace: boolean;
    isSetupCompleted: boolean;
    isSetupDismissed: boolean;
    items: KurulumTakipItemDto[];
}

export interface KurulumSetupStatusDto {
    isCompleted: boolean;
    isDismissed: boolean;
    isNewWorkspace: boolean;
    dosyaCount: number;
    birimCount: number;
    personelCount: number;
    kurumAdi: string;
    hasExistingData: boolean;
    sealedAsExisting: boolean;
}

export interface KurulumApplySetupInputDto {
    kurum: {
        kurumAdi: string;
        ustKurumAdi: string;
        il: string;
        ilce: string;
        makamAdi: string;
        detsisNo: string;
        harcamaBirimAdi: string;
    };
    birimler: Array<{
        birimAdi: string;
        antetEkSatir?: string;
        sunumMakami?: string;
    }>;
    personeller: Array<{
        adSoyad: string;
        unvan: string;
        gorev: string;
        birim: string;
    }>;
}
export interface MalzemeKalemDto {
    id: number;
    barkod_id: string;
    tasinir_kodu: string | null;
    okas_kodu: string | null;
    kalem_adi: string;
    tipi: string;
    birim: string;
    kategori: string | null;
    ozelligi: string | null;
    kdv_orani: number;
    mensei: string | null;
    is_personel: number;
    personel_asgari_fark_oran: number;
    poz_no?: string | null;
    poz_yili?: number | null;
    poz_tanimi?: string | null;
    poz_grubu_ref_id?: string | null;
    olcu_birimi?: string | null;
    yapi_sinifi?: string | null;
    hizmet_kodu?: string | null;
    hizmet_sinifi?: string | null;
    sure?: string | null;
    personel_sayisi?: number | null;
    meslek_kodu?: string | null;
    fiyat_donemi?: string | null;
    gorsel_url?: string | null;
    gorseller?: string | null;
    aktif_mi: number;
    notlar: string | null;
}

export interface MalzemeLinkedDossierRowDto {
    temin_dosya_id: number;
    barkod_id: string | null;
    norm_name: string | null;
    tasinir_kodu: string | null;
    poz_no: string | null;
}

export interface MalzemeDossierLinkFilterDto {
    barkod_id?: string | null;
    kalem_adi?: string | null;
    tasinir_kodu?: string | null;
    poz_no?: string | null;
}

export interface MalzemeDossierSearchRowDto {
    dosya_id: number;
    temin_no?: string | null;
    dosya_konu?: string | null;
    harcama_birimi?: string | null;
    temin_tarihi?: string | null;
    dosya_acilis_tarihi?: string | null;
    tur?: string | null;
    status?: string | null;
    temin_kalem_id: number;
    kalem_adi: string;
    miktar?: number | null;
    birim?: string | null;
    tasinir_kodu?: string | null;
    poz_no?: string | null;
    aciklama?: string | null;
    kazanan_firma_unvan?: string | null;
    birim_fiyat?: number | null;
}

export interface MalzemeDossierUsageRowDto {
    dosya_id: number;
    temin_no?: string;
    konu?: string;
    harcama_birimi?: string;
    birim_adi?: string;
    temin_tarihi?: string;
    dosya_acilis_tarihi?: string;
    tur?: string;
    status?: string;
    ihale_sekli?: string;
    kazanan_firma_id?: number;
    kazanan_firma_unvan?: string;
    temin_kalem_id?: number;
    dosya_kalem_adi?: string;
    miktar?: number;
    birim?: string;
    kdv_orani?: number;
    aciklama?: string;
    birim_fiyat?: number;
}

export interface MalzemeDossierCompanionRowDto {
    dosya_id: number;
    temin_kalem_id: number;
    kalem_adi: string;
    aciklama?: string | null;
    miktar?: number | null;
    birim?: string | null;
    tasinir_kodu?: string | null;
    poz_no?: string | null;
    tipi?: string | null;
    birim_fiyat?: number | null;
}

export interface NotVeGorevDto {
    id: number;
    uuid: string;
    temin_dosya_id: number | null;
    baslik: string;
    icerik: string | null;
    tip: "todo" | "note" | string;
    kategori: string;
    oncelik: "dusuk" | "orta" | "yuksek" | "acil" | string;
    tamamlandi: number;
    tamamlanma_tarihi?: string | null;
    vade_tarihi?: string | null;
    renk: string;
    sabitlendi: number;
    sira: number;
    etiketler?: string | null;
    dosya_no?: string | null;
    dosya_konusu?: string | null;
    created_at?: string;
    updated_at?: string;
}

export interface NotDosyaOptionDto {
    id: number;
    dosya_no: string;
    isin_adi: string;
    yil: number;
}

export interface OkasKodDto {
    id: number;
    kod: string;
    bolum: string | null;
    grup: string | null;
    sinif: string | null;
    aciklama: string;
}

export interface OlcuBirimiDto {
    id: number;
    ad: string;
    kisa_ad?: string | null;
    kategori?: string | null;
    sembol?: string | null;
    donusum_faktoru?: number | null;
    temel_birim_mi?: number | null;
    donusum_tipi?: string | null;
    ondalik_basamak?: number | null;
    iliskili_birimler?: string | null;
    aciklama?: string | null;
    aktif_mi: number;
    created_at?: string;
}

export interface BirimDonusumDto {
    id: number;
    kaynak_birim_id: number;
    hedef_birim_id: number;
    kaynak_ad?: string;
    kaynak_kisa_ad?: string;
    hedef_ad?: string;
    hedef_kisa_ad?: string;
    donusum_faktoru?: number | null;
    formul?: string | null;
    ters_formul?: string | null;
    aciklama?: string | null;
    aktif_mi: number;
    created_at?: string;
}

export interface PersonelRecordDto {
    id: number;
    ad_soyad: string;
    unvan: string | null;
    gorev?: string | null;
    birim: string | null;
    birim_id?: number | null;
    sicil_no: string | null;
    telefon: string | null;
    eposta: string | null;
    aktif_mi: number;
    notlar: string | null;
    avatar?: string | null;
}

export interface PersonelWithRolesInputDto extends Partial<PersonelRecordDto> {
    assignedRoles?: string[];
}

export interface PersonelRolDto {
    id: number;
    rol_adi: string;
    rol_kodu: string;
    varsayilan_personel_id: number | null;
    aciklama: string | null;
}

export interface PersonelUnvanGecmisiDto {
    id: number;
    personel_id: number;
    unvan: string;
    gorev: string | null;
    birim: string | null;
    baslangic_tarihi: string;
    bitis_tarihi: string | null;
    aktif_mi: number;
    dayanak_belge: string | null;
    aciklama: string | null;
    created_at?: string;
    updated_at?: string;
}

export interface PfaListItemDto {
    id: number;
    temin_no: string;
    konu: string;
    birim_adi: string;
    yaklasik_maliyet: number;
    tur: string;
    dosya_acilis_tarihi?: string;
    toplam_teklif_sayisi: number;
    gecerli_teklif_sayisi: number;
    en_dusuk_teklif: number | null;
    kazanan_firma: string | null;
    kazanan_tutar: number | null;
}

export interface PozItemDto {
    id?: number;
    eski_id?: string;
    barkod_id?: string;
    kalem_adi: string;
    tipi?: string;
    birim: string;
    olcu_birimi?: string;
    poz_no: string;
    eski_poz_no?: string | null;
    fasikul?: string | null;
    poz_tipi?: string | null;
    poz_yili?: number | null;
    poz_tanimi?: string | null;
    poz_grubu_ref_id?: string | null;
    yapi_sinifi?: string | null;
    fiyat_donemi?: string | null;
    okas_kodu?: string | null;
    kategori?: string | null;
    poz_kurumu?: string | null;
    ozelligi?: string | null;
    notlar?: string | null;
    birim_fiyat?: number | null;
    birim_fiyatlar?: string | null;
    kdv_orani?: number;
    aktif_mi?: number;
}


export interface HomePriceResearchItemDto {
    id: number;
    temin_no: string;
    konu: string;
    birim_adi: string;
    yaklasik_maliyet: number;
    tur: string;
    dosya_acilis_tarihi?: string;
    toplam_teklif_sayisi: number;
    gecerli_teklif_sayisi: number;
    en_dusuk_teklif: number | null;
    kazanan_firma: string | null;
    kazanan_tutar: number | null;
}

export interface MaliYonetimFaturaSaveInputDto {
    dosyaId: number;
    invoice: Record<string, unknown>;
    prevInvoice?: Record<string, unknown> | null;
}

export interface MaliYonetimFaturaSaveResultDto {
    saved: boolean;
    duplicateError?: string;
}

export interface MaliYonetimFaturaDurumInputDto {
    dosyaId: number;
    faturaId?: string;
    faturaNo: string;
    yeniDurum: "odendi" | "beklemede";
    fallbackFatura?: Record<string, unknown>;
}

export interface MaliYonetimFaturaDeleteInputDto {
    dosyaId: number;
    faturaId?: string;
    faturaNo: string;
}

export interface MaliYonetimSozlesmeToggleInputDto {
    dosyaId: number;
    sozlesmeYapilacakMi: boolean;
}

export interface MaliYonetimDosyaLockToggleInputDto {
    dosyaId: number;
    unlock: boolean;
    lockedByRole?: string;
    faturalar?: Record<string, unknown>[];
}

export interface MaliYonetimMutationResult {
    updated: boolean;
}

export type ProcurementIpcChannel =
    (typeof IPC_PROCUREMENT_CHANNELS)[keyof typeof IPC_PROCUREMENT_CHANNELS];

/**
 * `AppError` veya bilinmeyen hataları Electron structured-clone uyumlu düz nesneye çevirir.
 */
export function serializeIpcError(err: unknown): SerializedIpcError {
    if (err instanceof AppError) {
        return {
            code: err.code,
            message: err.message,
            ...(err.details ? { details: err.details } : {}),
        };
    }
    if (err && typeof err === "object") {
        const maybe = err as {
            code?: unknown;
            message?: unknown;
            details?: unknown;
        };
        if (typeof maybe.message === "string") {
            return {
                code: typeof maybe.code === "string" ? maybe.code : "IPC_ERROR",
                message: maybe.message,
                ...(maybe.details && typeof maybe.details === "object"
                    ? { details: maybe.details as Record<string, unknown> }
                    : {}),
            };
        }
    }
    return {
        code: "IPC_ERROR",
        message: err instanceof Error ? err.message : String(err),
    };
}

/**
 * `Result<T, AppError>` değerini IPC üzerinden taşınabilir standart yanıta dönüştürür.
 */
export function serializeIpcResult<T>(
    result: Result<T, AppError>,
): ProcurementIpcResponse<T> {
    if (result.success) {
        return { success: true, data: result.data };
    }
    return { success: false, error: serializeIpcError(result.error) };
}

function registerSafeHandler<TArgs extends any[], TResult>(
    ipcMain: IpcMainLike,
    channel: string,
    handler: (
        ...args: TArgs
    ) => Promise<Result<TResult, AppError>> | Result<TResult, AppError>,
    options?: RegisterProcurementIpcOptions,
): void {
    ipcMain.handle(channel, async (event, ...args: TArgs) => {
        try {
            options?.onBeforeHandle?.(event, channel);
            const result = await handler(...args);
            return serializeIpcResult(result);
        } catch (err) {
            return {
                success: false,
                error: serializeIpcError(err),
            } satisfies ProcurementIpcResponse<TResult>;
        }
    });
}

/**
 * Electron Main Sürecinde çekirdek `DirectProcurementService` IPC işleyicilerini kaydeder.
 */
export function registerProcurementIpcHandlers(
    ipcMain: IpcMainLike,
    service: DirectProcurementService,
    options?: RegisterProcurementIpcOptions,
): void {
    registerSafeHandler(
        ipcMain,
        IPC_PROCUREMENT_CHANNELS.GET_FILE,
        (fileId: number) => service.getFile(fileId),
        options,
    );

    registerSafeHandler(
        ipcMain,
        IPC_PROCUREMENT_CHANNELS.ENTER_QUOTE,
        (command: EnterQuoteCommand) => service.enterQuote(command),
        options,
    );

    registerSafeHandler(
        ipcMain,
        IPC_PROCUREMENT_CHANNELS.SELECT_WINNER,
        (fileId: number, at?: string) => service.selectWinner(fileId, at),
        options,
    );

    registerSafeHandler(
        ipcMain,
        IPC_PROCUREMENT_CHANNELS.APPROVE_RESULT,
        (fileId: number, at?: string) => service.approveResult(fileId, at),
        options,
    );

    registerSafeHandler(
        ipcMain,
        IPC_PROCUREMENT_CHANNELS.RECORD_ACCEPTANCE,
        (params: { fileId: number; lines: AcceptanceLine[]; date?: string }) =>
            service.recordAcceptance(params),
        options,
    );

    registerSafeHandler(
        ipcMain,
        IPC_PROCUREMENT_CHANNELS.APPROVE_ACCEPTANCE,
        (params: { fileId: number; seqNo: number; at?: string }) =>
            service.approveAcceptance(params),
        options,
    );

    registerSafeHandler(
        ipcMain,
        IPC_PROCUREMENT_CHANNELS.CALCULATE_DEDUCTIONS,
        (fileId: number, date?: string) =>
            service.calculateDeductions(fileId, date),
        options,
    );
}

/**
 * DirectProcurementFacade için ek görünüm, yazıcı ve dışa aktarım IPC işleyicilerini kaydeder.
 * Not: `registerAllProcurementIpcHandlers` ile birlikte çağrıldığında çakışmayı önlemek için
 * `includeGetFile` parametresiyle `GET_FILE` kaydı kontrol edilebilir.
 */
export function registerProcurementFacadeIpcHandlers(
    ipcMain: IpcMainLike,
    facade: DirectProcurementFacade,
    options?: RegisterProcurementIpcOptions & { includeGetFile?: boolean },
): void {
    if (options?.includeGetFile !== false) {
        registerSafeHandler(
            ipcMain,
            IPC_PROCUREMENT_CHANNELS.GET_FILE,
            (fileId: number) => facade.getFile(fileId),
            options,
        );
    }

    registerSafeHandler(
        ipcMain,
        IPC_PROCUREMENT_CHANNELS.GET_FILE_LIST_ITEM,
        (fileId: number) => facade.getFileListItem(fileId),
        options,
    );

    registerSafeHandler(
        ipcMain,
        IPC_PROCUREMENT_CHANNELS.GET_FILE_DETAIL_VIEW,
        (fileId: number) => facade.getFileDetailView(fileId),
        options,
    );

    registerSafeHandler(
        ipcMain,
        IPC_PROCUREMENT_CHANNELS.GET_PRINTERS,
        () => facade.listAvailablePrinters(),
        options,
    );

    registerSafeHandler(
        ipcMain,
        IPC_PROCUREMENT_CHANNELS.PRINT_DOCUMENT,
        (title: string, html: string, printOptions?: PrintJobOptions) =>
            facade.printDocument(title, html, printOptions),
        options,
    );

    registerSafeHandler(
        ipcMain,
        IPC_PROCUREMENT_CHANNELS.GENERATE_EKAP_FORM,
        (fileId: number, extra?: any) => facade.generateEkapForm(fileId, extra),
        options,
    );

    // Dosya-Firma CRUD İşleyicileri
    registerSafeHandler(
        ipcMain,
        IPC_PROCUREMENT_CHANNELS.LIST_POOL_FIRMS,
        () => facade.listPoolFirms(),
        options,
    );

    registerSafeHandler(
        ipcMain,
        IPC_PROCUREMENT_CHANNELS.LIST_DOSSIER_FIRMS,
        (dosyaId: number) => facade.listDossierFirms(dosyaId),
        options,
    );

    registerSafeHandler(
        ipcMain,
        IPC_PROCUREMENT_CHANNELS.INVITE_FIRMS,
        (params: { dosyaId: number; firmaIds: number[] }) =>
            facade.invitePoolFirms(params.dosyaId, params.firmaIds),
        options,
    );

    registerSafeHandler(
        ipcMain,
        IPC_PROCUREMENT_CHANNELS.CREATE_AND_INVITE_FIRM,
        (params: { dosyaId: number | null; input: CreatePoolFirmInput }) =>
            facade.createAndInviteFirm(params.dosyaId, params.input),
        options,
    );

    registerSafeHandler(
        ipcMain,
        IPC_PROCUREMENT_CHANNELS.UPDATE_DOSSIER_FIRM,
        (params: {
            dosyaId: number;
            teminFirmaId: number;
            patch: UpdateDossierFirmInput;
        }) =>
            facade.updateDossierFirm(
                params.dosyaId,
                params.teminFirmaId,
                params.patch,
            ),
        options,
    );

    registerSafeHandler(
        ipcMain,
        IPC_PROCUREMENT_CHANNELS.REMOVE_DOSSIER_FIRM,
        (params: { dosyaId: number; teminFirmaId: number }) =>
            facade.removeDossierFirm(params.dosyaId, params.teminFirmaId),
        options,
    );

    // Dosya İhtiyaç Kalemleri CRUD İşleyicileri (P2.2-B)
    registerSafeHandler(
        ipcMain,
        IPC_PROCUREMENT_CHANNELS.FETCH_DOSSIER_ITEM_BUNDLE,
        (dosyaId: number) => facade.fetchDossierItemBundle(dosyaId),
        options,
    );

    registerSafeHandler(
        ipcMain,
        IPC_PROCUREMENT_CHANNELS.INSERT_DOSSIER_ITEM,
        (input: InsertDossierItemInput) => facade.insertDossierItem(input),
        options,
    );

    registerSafeHandler(
        ipcMain,
        IPC_PROCUREMENT_CHANNELS.UPDATE_DOSSIER_ITEM,
        (params: {
            dosyaId: number;
            itemId: number;
            patch: UpdateDossierItemInput;
        }) =>
            facade.updateDossierItem(
                params.dosyaId,
                params.itemId,
                params.patch,
            ),
        options,
    );

    registerSafeHandler(
        ipcMain,
        IPC_PROCUREMENT_CHANNELS.DELETE_DOSSIER_ITEM,
        (params: { dosyaId: number; itemId: number }) =>
            facade.deleteDossierItem(params.dosyaId, params.itemId),
        options,
    );

    registerSafeHandler(
        ipcMain,
        IPC_PROCUREMENT_CHANNELS.REORDER_DOSSIER_ITEMS,
        (params: { dosyaId: number; orderedIds: number[] }) =>
            facade.reorderDossierItems(params.dosyaId, params.orderedIds),
        options,
    );

    registerSafeHandler(
        ipcMain,
        IPC_PROCUREMENT_CHANNELS.BATCH_INSERT_DOSSIER_ITEMS,
        (params: {
            validRows: BatchInsertDossierRow[];
            commonData: BatchInsertCommonData;
            dosyaId: number | null;
            autoAddToLibrary: boolean;
        }) =>
            facade.batchInsertDossierItems(
                params.validRows,
                params.commonData,
                params.dosyaId,
                params.autoAddToLibrary,
            ),
        options,
    );

    registerSafeHandler(
        ipcMain,
        IPC_PROCUREMENT_CHANNELS.DUPLICATE_DOSSIER_ITEMS,
        (params: { dosyaId: number; selectedItems: any[] }) =>
            facade.duplicateDossierItems(params.dosyaId, params.selectedItems),
        options,
    );

    registerSafeHandler(
        ipcMain,
        IPC_PROCUREMENT_CHANNELS.SYNC_DOSSIER_ITEMS_TO_LIBRARY,
        () => facade.syncAllDossierItemsToLibrary(),
        options,
    );

    // Kanonik Dosya CRUD ve Merkezi DocumentContext İşleyicileri (P2.2-C)
    registerSafeHandler(
        ipcMain,
        IPC_PROCUREMENT_CHANNELS.LIST_FILES,
        (filter?: ListProcurementFilesFilter) => facade.listFiles(filter),
        options,
    );

    registerSafeHandler(
        ipcMain,
        IPC_PROCUREMENT_CHANNELS.CREATE_FILE,
        (dto: CreateProcurementFileDto) => facade.createFile(dto),
        options,
    );

    registerSafeHandler(
        ipcMain,
        IPC_PROCUREMENT_CHANNELS.UPDATE_FILE,
        (params: { fileId: number; dto: UpdateProcurementFileDto }) =>
            facade.updateFile(params.fileId, params.dto),
        options,
    );

    registerSafeHandler(
        ipcMain,
        IPC_PROCUREMENT_CHANNELS.DELETE_FILE,
        (fileId: number) => facade.deleteFile(fileId),
        options,
    );

    registerSafeHandler(
        ipcMain,
        IPC_PROCUREMENT_CHANNELS.HARD_DELETE_FILE,
        (fileId: number) => facade.hardDeleteFile(fileId),
        options,
    );

    registerSafeHandler(
        ipcMain,
        IPC_PROCUREMENT_CHANNELS.BULK_DELETE_FILES,
        (fileIds: number[]) => facade.bulkDeleteFiles(fileIds),
        options,
    );

    registerSafeHandler(
        ipcMain,
        IPC_PROCUREMENT_CHANNELS.BULK_HARD_DELETE_FILES,
        (fileIds: number[]) => facade.bulkHardDeleteFiles(fileIds),
        options,
    );

    registerSafeHandler(
        ipcMain,
        IPC_PROCUREMENT_CHANNELS.OPEN_FILE,
        (fileId: number) => facade.openFileById(fileId),
        options,
    );

    registerSafeHandler(
        ipcMain,
        IPC_PROCUREMENT_CHANNELS.NEXT_FILE_NUMBER,
        (
            params?: {
                targetYear?: number;
                existingFiles?: readonly CloneDossierSource[];
            },
        ) => facade.getNextDossierNumber(
            params?.targetYear,
            params?.existingFiles,
        ),
        options,
    );

    registerSafeHandler(
        ipcMain,
        IPC_PROCUREMENT_CHANNELS.GET_FILE_COUNTS,
        (dosyaId: number) => facade.getDossierCounts(dosyaId),
        options,
    );

    registerSafeHandler(
        ipcMain,
        IPC_PROCUREMENT_CHANNELS.CLONE_FILE,
        (command: CloneDossierCommand) => facade.cloneDossier(command),
        options,
    );

    registerSafeHandler(
        ipcMain,
        IPC_PROCUREMENT_CHANNELS.GET_DOCUMENT_CONTEXT,
        (params: number | { dossierId: number; forceRefresh?: boolean }) => {
            const dossierId = typeof params === "number"
                ? params
                : params?.dossierId;
            const forceRefresh = typeof params === "number"
                ? false
                : Boolean(params?.forceRefresh);
            return facade.getDocumentContext(dossierId, { forceRefresh });
        },
        options,
    );
}

export function registerDocumentInstanceIpcHandlers(
    ipcMain: IpcMainLike,
    documentInstanceService: DocumentInstanceService,
    options?: RegisterProcurementIpcOptions,
): void {
    registerSafeHandler(
        ipcMain,
        IPC_PROCUREMENT_CHANNELS.DOC_INSTANCE_CREATE,
        (params: CreateDocumentInstanceParams) =>
            documentInstanceService.createDocument(params),
        options,
    );
    registerSafeHandler(
        ipcMain,
        IPC_PROCUREMENT_CHANNELS.DOC_INSTANCE_OPEN,
        (params: OpenDocumentInstanceParams) =>
            documentInstanceService.openDocument(params),
        options,
    );
    registerSafeHandler(
        ipcMain,
        IPC_PROCUREMENT_CHANNELS.DOC_INSTANCE_GET,
        (params: GetDocumentInstanceParams) =>
            documentInstanceService.getDocument(params),
        options,
    );
    registerSafeHandler(
        ipcMain,
        IPC_PROCUREMENT_CHANNELS.DOC_INSTANCE_LIST,
        (params: ListDocumentInstancesParams) =>
            documentInstanceService.listDocuments(params),
        options,
    );
    registerSafeHandler(
        ipcMain,
        IPC_PROCUREMENT_CHANNELS.DOC_INSTANCE_UPDATE,
        (params: UpdateDocumentInstanceParams) =>
            documentInstanceService.updateDocument(params),
        options,
    );
    registerSafeHandler(
        ipcMain,
        IPC_PROCUREMENT_CHANNELS.DOC_INSTANCE_PATCH,
        (params: PatchDocumentInstanceParams) =>
            documentInstanceService.patchDocument(params),
        options,
    );
    registerSafeHandler(
        ipcMain,
        IPC_PROCUREMENT_CHANNELS.DOC_INSTANCE_SAVE,
        (params: SaveDocumentInstanceParams) =>
            documentInstanceService.saveDocument(params),
        options,
    );
    registerSafeHandler(
        ipcMain,
        IPC_PROCUREMENT_CHANNELS.DOC_INSTANCE_DELETE,
        (params: DeleteDocumentInstanceParams) =>
            documentInstanceService.deleteDocument(params),
        options,
    );
    registerSafeHandler(
        ipcMain,
        IPC_PROCUREMENT_CHANNELS.DOC_INSTANCE_RESET,
        (params: ResetDocumentInstanceParams) =>
            documentInstanceService.resetDocument(params),
        options,
    );
    registerSafeHandler(
        ipcMain,
        IPC_PROCUREMENT_CHANNELS.DOC_INSTANCE_LOCK,
        (params: LockUnlockDocumentParams) =>
            documentInstanceService.lockDocument(params),
        options,
    );
    registerSafeHandler(
        ipcMain,
        IPC_PROCUREMENT_CHANNELS.DOC_INSTANCE_UNLOCK,
        (params: LockUnlockDocumentParams) =>
            documentInstanceService.unlockDocument(params),
        options,
    );
    registerSafeHandler(
        ipcMain,
        IPC_PROCUREMENT_CHANNELS.DOC_INSTANCE_REVISIONS,
        (documentId: string) =>
            documentInstanceService.listRevisions(documentId),
        options,
    );
}

/**
 * Hem `DirectProcurementService` hem de `DirectProcurementFacade` kanallarını
 * çakışmasız (tekil kanal garantisiyle) kaydeden birleşik Main IPC kayıt noktası.
 */
export function registerAllProcurementIpcHandlers(
    ipcMain: IpcMainLike,
    deps: {
        service: DirectProcurementService;
        facade: DirectProcurementFacade;
        documentInstanceService?: DocumentInstanceService;
    },
    options?: RegisterProcurementIpcOptions,
): void {
    registerProcurementIpcHandlers(ipcMain, deps.service, options);
    registerProcurementFacadeIpcHandlers(ipcMain, deps.facade, {
        ...options,
        includeGetFile: false,
    });
    if (deps.documentInstanceService) {
        registerDocumentInstanceIpcHandlers(
            ipcMain,
            deps.documentInstanceService,
            options,
        );
    }
}

/**
 * Electron Renderer Süreci İçin IPC Servis İstemcisi Oluşturur.
 */
export function createProcurementIpcClient(ipcRenderer: IpcRendererLike) {
    return {
        async getFile(fileId: number): Promise<ProcurementIpcResponse<any>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.GET_FILE,
                fileId,
            );
        },
        async enterQuote(
            command: EnterQuoteCommand,
        ): Promise<ProcurementIpcResponse<void>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.ENTER_QUOTE,
                command,
            );
        },
        async selectWinner(
            fileId: number,
            at?: string,
        ): Promise<ProcurementIpcResponse<any>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.SELECT_WINNER,
                fileId,
                at,
            );
        },
        async approveResult(
            fileId: number,
            at?: string,
        ): Promise<ProcurementIpcResponse<void>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.APPROVE_RESULT,
                fileId,
                at,
            );
        },
        async recordAcceptance(params: {
            fileId: number;
            lines: AcceptanceLine[];
            date?: string;
        }): Promise<ProcurementIpcResponse<number>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.RECORD_ACCEPTANCE,
                params,
            );
        },
        async approveAcceptance(params: {
            fileId: number;
            seqNo: number;
            at?: string;
        }): Promise<ProcurementIpcResponse<void>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.APPROVE_ACCEPTANCE,
                params,
            );
        },
        async calculateDeductions(
            fileId: number,
            date?: string,
        ): Promise<ProcurementIpcResponse<any[]>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.CALCULATE_DEDUCTIONS,
                fileId,
                date,
            );
        },
        async getPrinters(): Promise<ProcurementIpcResponse<any[]>> {
            return ipcRenderer.invoke(IPC_PROCUREMENT_CHANNELS.GET_PRINTERS);
        },
        async printDocument(
            title: string,
            html: string,
            options?: PrintJobOptions,
        ): Promise<ProcurementIpcResponse<any>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.PRINT_DOCUMENT,
                title,
                html,
                options,
            );
        },
        async getFileListItem(
            fileId: number,
        ): Promise<ProcurementIpcResponse<any>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.GET_FILE_LIST_ITEM,
                fileId,
            );
        },
        async getFileDetailView(
            fileId: number,
        ): Promise<ProcurementIpcResponse<any>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.GET_FILE_DETAIL_VIEW,
                fileId,
            );
        },
        async generateEkapForm(
            fileId: number,
            extra?: any,
        ): Promise<ProcurementIpcResponse<any>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.GENERATE_EKAP_FORM,
                fileId,
                extra,
            );
        },
        // Dosya-Firma CRUD İstemci Metotları
        async listPoolFirms(): Promise<
            ProcurementIpcResponse<PoolFirmRecord[]>
        > {
            return ipcRenderer.invoke(IPC_PROCUREMENT_CHANNELS.LIST_POOL_FIRMS);
        },
        async listDossierFirms(
            dosyaId: number,
        ): Promise<ProcurementIpcResponse<DossierFirmRecord[]>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.LIST_DOSSIER_FIRMS,
                dosyaId,
            );
        },
        async inviteFirms(
            dosyaId: number,
            firmaIds: number[],
        ): Promise<ProcurementIpcResponse<InviteFirmsResult>> {
            return ipcRenderer.invoke(IPC_PROCUREMENT_CHANNELS.INVITE_FIRMS, {
                dosyaId,
                firmaIds,
            });
        },
        async createAndInviteFirm(
            dosyaId: number | null,
            input: CreatePoolFirmInput,
        ): Promise<ProcurementIpcResponse<CreateAndInviteFirmResult>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.CREATE_AND_INVITE_FIRM,
                {
                    dosyaId,
                    input,
                },
            );
        },
        async updateDossierFirm(
            dosyaId: number,
            teminFirmaId: number,
            patch: UpdateDossierFirmInput,
        ): Promise<ProcurementIpcResponse<DossierFirmRecord>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.UPDATE_DOSSIER_FIRM,
                {
                    dosyaId,
                    teminFirmaId,
                    patch,
                },
            );
        },
        async removeDossierFirm(
            dosyaId: number,
            teminFirmaId: number,
        ): Promise<ProcurementIpcResponse<RemoveDossierFirmResult>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.REMOVE_DOSSIER_FIRM,
                {
                    dosyaId,
                    teminFirmaId,
                },
            );
        },
        // Dosya İhtiyaç Kalemleri CRUD İstemci Metotları (P2.2-B)
        async fetchDossierItemBundle(
            dosyaId: number,
        ): Promise<ProcurementIpcResponse<DossierItemBundle>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.FETCH_DOSSIER_ITEM_BUNDLE,
                dosyaId,
            );
        },
        async insertDossierItem(
            input: InsertDossierItemInput,
        ): Promise<ProcurementIpcResponse<boolean>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.INSERT_DOSSIER_ITEM,
                input,
            );
        },
        async updateDossierItem(
            dosyaId: number,
            itemId: number,
            patch: UpdateDossierItemInput,
        ): Promise<ProcurementIpcResponse<boolean>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.UPDATE_DOSSIER_ITEM,
                {
                    dosyaId,
                    itemId,
                    patch,
                },
            );
        },
        async deleteDossierItem(
            dosyaId: number,
            itemId: number,
        ): Promise<ProcurementIpcResponse<boolean>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.DELETE_DOSSIER_ITEM,
                {
                    dosyaId,
                    itemId,
                },
            );
        },
        async reorderDossierItems(
            dosyaId: number,
            orderedIds: number[],
        ): Promise<ProcurementIpcResponse<boolean>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.REORDER_DOSSIER_ITEMS,
                {
                    dosyaId,
                    orderedIds,
                },
            );
        },
        async batchInsertDossierItems(params: {
            validRows: BatchInsertDossierRow[];
            commonData: BatchInsertCommonData;
            dosyaId: number | null;
            autoAddToLibrary: boolean;
        }): Promise<ProcurementIpcResponse<boolean>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.BATCH_INSERT_DOSSIER_ITEMS,
                params,
            );
        },
        async duplicateDossierItems(
            dosyaId: number,
            selectedItems: any[],
        ): Promise<ProcurementIpcResponse<boolean>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.DUPLICATE_DOSSIER_ITEMS,
                {
                    dosyaId,
                    selectedItems,
                },
            );
        },
        async syncAllDossierItemsToLibrary(): Promise<
            ProcurementIpcResponse<number>
        > {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.SYNC_DOSSIER_ITEMS_TO_LIBRARY,
            );
        },
        // Kanonik Dosya CRUD & Belge Üretim İstemci Metotları (P2.2-C)
        async listFiles(
            filter?: ListProcurementFilesFilter,
        ): Promise<ProcurementIpcResponse<ProcurementFileDto[]>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.LIST_FILES,
                filter,
            );
        },
        async createFile(
            dto: CreateProcurementFileDto,
        ): Promise<ProcurementIpcResponse<ProcurementFileDto>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.CREATE_FILE,
                dto,
            );
        },
        async updateFile(
            fileId: number,
            dto: UpdateProcurementFileDto,
        ): Promise<ProcurementIpcResponse<ProcurementFileDto>> {
            return ipcRenderer.invoke(IPC_PROCUREMENT_CHANNELS.UPDATE_FILE, {
                fileId,
                dto,
            });
        },
        async deleteFile(
            fileId: number,
        ): Promise<ProcurementIpcResponse<void>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.DELETE_FILE,
                fileId,
            );
        },
        async hardDeleteFile(
            fileId: number,
        ): Promise<ProcurementIpcResponse<void>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.HARD_DELETE_FILE,
                fileId,
            );
        },
        async bulkDeleteFiles(
            fileIds: number[],
        ): Promise<ProcurementIpcResponse<void>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.BULK_DELETE_FILES,
                fileIds,
            );
        },
        async bulkHardDeleteFiles(
            fileIds: number[],
        ): Promise<ProcurementIpcResponse<void>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.BULK_HARD_DELETE_FILES,
                fileIds,
            );
        },
        async openFile(
            fileId: number,
        ): Promise<
            ProcurementIpcResponse<{ file: ProcurementFileDto; detail: any }>
        > {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.OPEN_FILE,
                fileId,
            );
        },
        async getNextFileNumber(params?: {
            targetYear?: number;
            existingFiles?: readonly CloneDossierSource[];
        }): Promise<ProcurementIpcResponse<string>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.NEXT_FILE_NUMBER,
                params,
            );
        },
        async getFileCounts(
            dosyaId: number,
        ): Promise<ProcurementIpcResponse<DossierCounts>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.GET_FILE_COUNTS,
                dosyaId,
            );
        },
        async cloneFile(
            command: CloneDossierCommand,
        ): Promise<ProcurementIpcResponse<CloneDossierResult>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.CLONE_FILE,
                command,
            );
        },
        async getDocumentContext(params: {
            dossierId: number;
            forceRefresh?: boolean;
        }): Promise<ProcurementIpcResponse<DossierDocumentContext>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.GET_DOCUMENT_CONTEXT,
                params,
            );
        },
        async getAvailableTemplates(params: {
            dossierId: number;
        }): Promise<ProcurementIpcResponse<any[]>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.LIST_AVAILABLE_TEMPLATES,
                params,
            );
        },
        async previewDocument(params: {
            dossierId: number;
            templateId: string;
            documentId?: string;
            scopeKey?: string;
            dataOverride?: Record<string, unknown>;
            orientation?: "portrait" | "landscape";
            forceRefresh?: boolean;
        }): Promise<ProcurementIpcResponse<any>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.PREVIEW_DOCUMENT,
                params,
            );
        },
        async exportDocumentPdf(params: {
            dossierId: number;
            templateId: string;
            documentId?: string;
            scopeKey?: string;
            dataOverride?: Record<string, unknown>;
            orientation?: "portrait" | "landscape";
            forceRefresh?: boolean;
        }): Promise<ProcurementIpcResponse<any>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.EXPORT_DOCUMENT_PDF,
                params,
            );
        },
        async compileDocumentHtml(params: {
            dossierId?: number;
            documentId?: string;
            templateId: string;
            data?: Record<string, unknown>;
            dataOverride?: Record<string, unknown>;
            orientation?: "portrait" | "landscape";
            personelListesi?: unknown[];
            firmaListesi?: unknown[];
            birimListesi?: unknown[];
            firstPageLimit?: number;
            skipProjection?: boolean;
        }): Promise<ProcurementIpcResponse<any>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.COMPILE_DOCUMENT_HTML,
                params,
            );
        },
        async createDocumentInstance(
            params: any,
        ): Promise<ProcurementIpcResponse<any>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.DOC_INSTANCE_CREATE,
                params,
            );
        },
        async openDocumentInstance(
            params: any,
        ): Promise<ProcurementIpcResponse<any>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.DOC_INSTANCE_OPEN,
                params,
            );
        },
        async getDocumentInstance(
            params: any,
        ): Promise<ProcurementIpcResponse<any>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.DOC_INSTANCE_GET,
                params,
            );
        },
        async listDocumentInstances(
            params: any,
        ): Promise<ProcurementIpcResponse<any[]>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.DOC_INSTANCE_LIST,
                params,
            );
        },
        async updateDocumentInstance(
            params: any,
        ): Promise<ProcurementIpcResponse<any>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.DOC_INSTANCE_UPDATE,
                params,
            );
        },
        async patchDocumentInstance(
            params: any,
        ): Promise<ProcurementIpcResponse<any>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.DOC_INSTANCE_PATCH,
                params,
            );
        },
        async saveDocumentInstance(
            params: any,
        ): Promise<ProcurementIpcResponse<any>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.DOC_INSTANCE_SAVE,
                params,
            );
        },
        async deleteDocumentInstance(
            params: any,
        ): Promise<ProcurementIpcResponse<boolean>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.DOC_INSTANCE_DELETE,
                params,
            );
        },
        async resetDocumentInstance(
            params: any,
        ): Promise<ProcurementIpcResponse<any>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.DOC_INSTANCE_RESET,
                params,
            );
        },
        async lockDocumentInstance(
            params: any,
        ): Promise<ProcurementIpcResponse<any>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.DOC_INSTANCE_LOCK,
                params,
            );
        },
        async unlockDocumentInstance(
            params: any,
        ): Promise<ProcurementIpcResponse<any>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.DOC_INSTANCE_UNLOCK,
                params,
            );
        },
        async listDocumentRevisions(
            documentId: string,
        ): Promise<ProcurementIpcResponse<any[]>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.DOC_INSTANCE_REVISIONS,
                documentId,
            );
        },
        async getBudgetCeilingSummary(): Promise<
            ProcurementIpcResponse<BudgetCeilingFileSummaryItem[]>
        > {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.GET_BUDGET_CEILING_SUMMARY,
            );
        },
        async getPreviewDosyaLists(
            dosyaId: number,
        ): Promise<ProcurementIpcResponse<PreviewDosyaListsResult>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.GET_PREVIEW_DOSYA_LISTS,
                { dosyaId },
            );
        },
        async getPreviewReferenceLists(): Promise<
            ProcurementIpcResponse<PreviewReferenceListsResult>
        > {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.GET_PREVIEW_REFERENCE_LISTS,
            );
        },
        async syncPreviewDossierHeader(
            params: SyncPreviewDossierHeaderInput,
        ): Promise<ProcurementIpcResponse<SyncPreviewDossierHeaderResult>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.SYNC_PREVIEW_DOSSIER_HEADER,
                params,
            );
        },
        async getPreviewKurumInfo(): Promise<
            ProcurementIpcResponse<PreviewKurumInfoRow | null>
        > {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.GET_PREVIEW_KURUM_INFO,
            );
        },
        async preloadPreviewDocument(
            params: PreloadPreviewDocumentInput,
        ): Promise<ProcurementIpcResponse<PreloadPreviewDocumentResult>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.PRELOAD_PREVIEW_DOCUMENT,
                params,
            );
        },
        async listIhtiyacRaporlari(
            filters?: Record<string, unknown>,
        ): Promise<ProcurementIpcResponse<Record<string, unknown>[]>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.IHTIYAC_RAPORU_LIST,
                filters,
            );
        },
        async getIhtiyacRaporuById(
            id: number,
        ): Promise<ProcurementIpcResponse<Record<string, unknown> | null>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.IHTIYAC_RAPORU_GET,
                { id },
            );
        },
        async getIhtiyacRaporuKalemleri(
            raporId: number,
        ): Promise<ProcurementIpcResponse<Record<string, unknown>[]>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.IHTIYAC_RAPORU_GET_KALEMLER,
                { raporId },
            );
        },
        async getNextIhtiyacRaporuNo(
            year?: number,
        ): Promise<ProcurementIpcResponse<string>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.IHTIYAC_RAPORU_NEXT_NO,
                { year },
            );
        },
        async createIhtiyacRaporu(params: {
            rapor: Record<string, unknown>;
            kalemler?: Record<string, unknown>[];
        }): Promise<ProcurementIpcResponse<number>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.IHTIYAC_RAPORU_CREATE,
                params,
            );
        },
        async updateIhtiyacRaporu(params: {
            id: number;
            rapor: Record<string, unknown>;
            kalemler?: Record<string, unknown>[];
        }): Promise<ProcurementIpcResponse<void>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.IHTIYAC_RAPORU_UPDATE,
                params,
            );
        },
        async saveIhtiyacRaporuKalemler(params: {
            raporId: number;
            kalemler: Record<string, unknown>[];
        }): Promise<ProcurementIpcResponse<void>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.IHTIYAC_RAPORU_SAVE_KALEMLER,
                params,
            );
        },
        async deleteIhtiyacRaporu(
            id: number,
        ): Promise<ProcurementIpcResponse<void>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.IHTIYAC_RAPORU_DELETE,
                { id },
            );
        },
        async duplicateIhtiyacRaporu(
            id: number,
        ): Promise<ProcurementIpcResponse<number>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.IHTIYAC_RAPORU_DUPLICATE,
                { id },
            );
        },
        async saveIhtiyacRaporuSnapshot(params: {
            raporId: number;
            templateId: string;
            data: Record<string, unknown>;
        }): Promise<
            ProcurementIpcResponse<{
                rapor: Record<string, unknown>;
                linkedDosyaId: number | null;
            }>
        > {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.IHTIYAC_RAPORU_SAVE_SNAPSHOT,
                params,
            );
        },
        async linkIhtiyacRaporuToDosya(params: {
            raporId: number;
            dosyaId: number;
            options?: Record<string, unknown>;
        }): Promise<
            ProcurementIpcResponse<{
                success: boolean;
                transferredCount: number;
                skippedCount: number;
                totalRaporKalemCount: number;
            }>
        > {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.IHTIYAC_RAPORU_LINK_TO_DOSYA,
                params,
            );
        },
        async unlinkIhtiyacRaporuFromDosya(
            raporId: number,
        ): Promise<ProcurementIpcResponse<void>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.IHTIYAC_RAPORU_UNLINK_FROM_DOSYA,
                { raporId },
            );
        },
        async getIhtiyacRaporuDosyaOptions(): Promise<
            ProcurementIpcResponse<Record<string, unknown>[]>
        > {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.IHTIYAC_RAPORU_DOSYA_OPTIONS,
            );
        },
        async getLinkedIhtiyacRaporuForDosya(
            dosyaId: number,
        ): Promise<ProcurementIpcResponse<Record<string, unknown> | null>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.IHTIYAC_RAPORU_LINKED_FOR_DOSYA,
                { dosyaId },
            );
        },
        async listCalendarDossiers(
            limit = 500,
        ): Promise<ProcurementIpcResponse<Record<string, unknown>[]>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.LIST_CALENDAR_DOSSIERS,
                { limit },
            );
        },
        // Birimler & Personel Atama İstemci Metotları
        async listBirimler(): Promise<ProcurementIpcResponse<BirimDto[]>> {
            return ipcRenderer.invoke(IPC_PROCUREMENT_CHANNELS.BIRIMLER_LIST);
        },
        async listBirimPersoneller(): Promise<
            ProcurementIpcResponse<BirimPersonelDto[]>
        > {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.BIRIMLER_LIST_PERSONEL,
            );
        },
        async listKurumsalKodlar(): Promise<
            ProcurementIpcResponse<KurumsalKodDto[]>
        > {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.BIRIMLER_LIST_KURUMSAL_KODLAR,
            );
        },
        async createBirim(
            input: BirimInputDto,
        ): Promise<ProcurementIpcResponse<BirimMutationResult>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.BIRIMLER_CREATE,
                input,
            );
        },
        async updateBirim(
            id: number,
            data: Partial<BirimInputDto>,
        ): Promise<ProcurementIpcResponse<{ updated: boolean }>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.BIRIMLER_UPDATE,
                { id, data },
            );
        },
        async deleteBirim(
            id: number,
        ): Promise<ProcurementIpcResponse<{ deleted: boolean }>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.BIRIMLER_DELETE,
                { id },
            );
        },
        async addPersonelToBirim(
            input: AddPersonelToBirimDto,
        ): Promise<ProcurementIpcResponse<BirimMutationResult>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.BIRIMLER_ADD_PERSONEL,
                input,
            );
        },
        async assignPersonelToBirim(
            input: AssignPersonelToBirimDto,
        ): Promise<ProcurementIpcResponse<{ updatedCount: number }>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.BIRIMLER_ASSIGN_PERSONEL,
                input,
            );
        },
        async removePersonelFromBirim(
            input: RemovePersonelFromBirimDto,
        ): Promise<ProcurementIpcResponse<{ removed: boolean }>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.BIRIMLER_REMOVE_PERSONEL,
                input,
            );
        },
        // Mali Yönetim & Fatura / Ödeme Süreçleri İstemci Metotları
        async loadMaliYonetimOverview(): Promise<
            ProcurementIpcResponse<MaliYonetimOverviewBundleDto>
        > {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.MALI_YONETIM_LOAD_OVERVIEW,
            );
        },
        async listMaliYonetimDosyaFaturalar(
            limit?: number,
        ): Promise<ProcurementIpcResponse<MaliYonetimDosyaFaturaBundleDto>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.MALI_YONETIM_LIST_DOSYA_FATURALAR,
                { limit },
            );
        },
        async saveMaliYonetimFatura(
            input: MaliYonetimFaturaSaveInputDto,
        ): Promise<ProcurementIpcResponse<MaliYonetimFaturaSaveResultDto>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.MALI_YONETIM_SAVE_FATURA,
                input,
            );
        },
        async toggleMaliYonetimFaturaDurum(
            input: MaliYonetimFaturaDurumInputDto,
        ): Promise<ProcurementIpcResponse<MaliYonetimMutationResult>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.MALI_YONETIM_TOGGLE_FATURA_DURUM,
                input,
            );
        },
        async deleteMaliYonetimFatura(
            input: MaliYonetimFaturaDeleteInputDto,
        ): Promise<ProcurementIpcResponse<MaliYonetimMutationResult>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.MALI_YONETIM_DELETE_FATURA,
                input,
            );
        },
        async toggleMaliYonetimSozlesme(
            input: MaliYonetimSozlesmeToggleInputDto,
        ): Promise<ProcurementIpcResponse<MaliYonetimMutationResult>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.MALI_YONETIM_TOGGLE_SOZLESME,
                input,
            );
        },
        async toggleMaliYonetimDosyaLock(
            input: MaliYonetimDosyaLockToggleInputDto,
        ): Promise<ProcurementIpcResponse<MaliYonetimMutationResult>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.MALI_YONETIM_TOGGLE_DOSYA_LOCK,
                input,
            );
        },
        // Kurum Ayarları & Profil İstemci Metotları
        async getKurum(
            id?: number,
        ): Promise<ProcurementIpcResponse<KurumDto | null>> {
            return ipcRenderer.invoke(IPC_PROCUREMENT_CHANNELS.KURUM_GET, {
                id,
            });
        },
        async listKurumlar(): Promise<ProcurementIpcResponse<KurumDto[]>> {
            return ipcRenderer.invoke(IPC_PROCUREMENT_CHANNELS.KURUM_LIST);
        },
        async saveKurum(
            id: number,
            data: Record<string, unknown>,
        ): Promise<ProcurementIpcResponse<KurumMutationResult>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.KURUM_SAVE,
                {
                    id,
                    data,
                } satisfies KurumSaveInputDto,
            );
        },
        async createKurum(
            data?: Record<string, unknown>,
        ): Promise<ProcurementIpcResponse<KurumMutationResult>> {
            return ipcRenderer.invoke(IPC_PROCUREMENT_CHANNELS.KURUM_CREATE, {
                data,
            });
        },
        async deleteKurum(
            id: number,
            activeKurumId?: number,
        ): Promise<ProcurementIpcResponse<KurumMutationResult>> {
            return ipcRenderer.invoke(IPC_PROCUREMENT_CHANNELS.KURUM_DELETE, {
                id,
                activeKurumId,
            });
        },
        async listKurumButceOdenek(
            butceYili: number,
        ): Promise<ProcurementIpcResponse<KurumButceOdenekDto[]>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.KURUM_LIST_BUTCE_ODENEK,
                { butceYili },
            );
        },
        async deleteKurumButceOdenek(
            id: number,
        ): Promise<ProcurementIpcResponse<{ deleted: boolean }>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.KURUM_DELETE_BUTCE_ODENEK,
                { id },
            );
        },
        async listKurumKodSozlugu(): Promise<
            ProcurementIpcResponse<KurumKodSozluguDto[]>
        > {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.KURUM_LIST_KOD_SOZLUGU,
            );
        },
        // Bütçe Kodları İstemci Metotları
        async listButceKodlar(): Promise<
            ProcurementIpcResponse<ButceKodDto[]>
        > {
            return ipcRenderer.invoke(IPC_PROCUREMENT_CHANNELS.BUTCEKOD_LIST);
        },
        async createButceKod(
            input: ButceKodInputDto,
        ): Promise<ProcurementIpcResponse<ButceKodMutationResult>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.BUTCEKOD_CREATE,
                input,
            );
        },
        async updateButceKod(
            input: ButceKodUpdateInputDto,
        ): Promise<ProcurementIpcResponse<ButceKodMutationResult>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.BUTCEKOD_UPDATE,
                input,
            );
        },
        async deleteButceKod(
            id: number,
        ): Promise<ProcurementIpcResponse<ButceKodMutationResult>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.BUTCEKOD_DELETE,
                { id },
            );
        },
        // Denetim Masası İstemci Metotları
        async loadDenetimMasasiOverview(): Promise<
            ProcurementIpcResponse<DenetimMasasiOverviewDto>
        > {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.DENETIM_MASASI_LOAD_OVERVIEW,
            );
        },
        async loadDenetimMasasiDosyaDetail(
            dosyaId: number,
        ): Promise<ProcurementIpcResponse<DenetimMasasiDosyaDetailDto>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.DENETIM_MASASI_LOAD_DOSYA_DETAIL,
                { dosyaId },
            );
        },
        async toggleDenetimMasasiDosyaCompleted(
            input: DenetimMasasiToggleCompletedInputDto,
        ): Promise<
            ProcurementIpcResponse<DenetimMasasiToggleCompletedResultDto>
        > {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.DENETIM_MASASI_TOGGLE_DOSYA_COMPLETED,
                input,
            );
        },
        // Dosya Kapatma & EKAP Hazırlık Merkezi İstemci Metotları
        async listClosingDossiers(): Promise<
            ProcurementIpcResponse<Record<string, unknown>[]>
        > {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.CLOSING_LIST_DOSSIERS,
            );
        },
        async setClosingDossierLock(
            input: ClosingSetLockInputDto,
        ): Promise<ProcurementIpcResponse<ClosingMutationResultDto>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.CLOSING_SET_LOCK,
                input,
            );
        },
        async closeClosingDossier(
            input: ClosingCloseInputDto,
        ): Promise<ProcurementIpcResponse<ClosingMutationResultDto>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.CLOSING_CLOSE,
                input,
            );
        },
        async updateClosingDossierEkap(
            input: ClosingUpdateEkapInputDto,
        ): Promise<ProcurementIpcResponse<ClosingMutationResultDto>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.CLOSING_UPDATE_EKAP,
                input,
            );
        },
        async normalizeClosingTeminNos(): Promise<
            ProcurementIpcResponse<ClosingNormalizeTeminNosResultDto>
        > {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.CLOSING_NORMALIZE_TEMIN_NOS,
            );
        },
        // Suppliers Management & Matching Client Methods
        async listSupplierMatchingData(): Promise<
            ProcurementIpcResponse<SupplierMatchingDataDto>
        > {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.SUPPLIERS_LIST_MATCHING_DATA,
            );
        },
        async listSupplierAttachedDossiers(
            supplierId: number,
        ): Promise<ProcurementIpcResponse<SupplierAttachedDossierDto[]>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.SUPPLIERS_LIST_ATTACHED_DOSSIERS,
                { supplierId },
            );
        },
        async mergeSuppliers(
            input: SupplierMergeInputDto,
        ): Promise<ProcurementIpcResponse<SupplierMergeResultDto>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.SUPPLIERS_MERGE,
                input,
            );
        },
        async assignSupplierCode(
            supplierId: number,
        ): Promise<ProcurementIpcResponse<SupplierAssignCodeResultDto>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.SUPPLIERS_ASSIGN_CODE,
                { supplierId },
            );
        },
        async deleteStubSupplier(
            supplierId: number,
        ): Promise<ProcurementIpcResponse<SupplierDeleteResultDto>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.SUPPLIERS_DELETE_STUB,
                { supplierId },
            );
        },
        async autoAssignSupplierCodes(): Promise<
            ProcurementIpcResponse<SupplierAutoAssignCodesResultDto>
        > {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.SUPPLIERS_AUTO_ASSIGN_CODES,
            );
        },
        async syncOrphanSupplierBids(): Promise<
            ProcurementIpcResponse<SupplierSyncOrphanBidsResultDto>
        > {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.SUPPLIERS_SYNC_ORPHAN_BIDS,
            );
        },
        async listSupplierHistory(
            supplierId: number,
        ): Promise<ProcurementIpcResponse<SupplierHistoryRecordDto[]>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.SUPPLIERS_LIST_HISTORY,
                { supplierId },
            );
        },
        async listSupplierDossierItems(
            dossierId: number,
            supplierId: number,
        ): Promise<ProcurementIpcResponse<SupplierDossierItemDto[]>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.SUPPLIERS_LIST_DOSSIER_ITEMS,
                { dossierId, supplierId },
            );
        },
        async listSupplierWonDossiers(
            supplierId: number,
        ): Promise<ProcurementIpcResponse<SupplierWonDossierDto[]>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.SUPPLIERS_LIST_WON_DOSSIERS,
                { supplierId },
            );
        },
        // Dosya Detay & Alt Ekranlar İstemci Metotları
        async getDosyaSummaryFields(
            dosyaId: number,
        ): Promise<ProcurementIpcResponse<DosyaDetailSummaryFieldsDto | null>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.DOSYA_DETAIL_GET_SUMMARY_FIELDS,
                { dosyaId },
            );
        },
        async updateDosyaFields(
            input: DosyaDetailUpdateFieldsInputDto,
        ): Promise<ProcurementIpcResponse<DosyaDetailMutationResultDto>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.DOSYA_DETAIL_UPDATE_FIELDS,
                input,
            );
        },
        async listDosyaGuardFirms(
            dosyaId: number,
        ): Promise<ProcurementIpcResponse<DosyaGuardFirmDto[]>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.DOSYA_DETAIL_LIST_GUARD_FIRMS,
                { dosyaId },
            );
        },
        async listAmbarOptions(): Promise<
            ProcurementIpcResponse<AmbarOptionDto[]>
        > {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.DOSYA_DETAIL_LIST_AMBAR_OPTIONS,
            );
        },
        async getReadySnapshotCount(
            dosyaId?: number | null,
        ): Promise<ProcurementIpcResponse<number>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.DOSYA_DETAIL_GET_READY_SNAPSHOT_COUNT,
                dosyaId !== undefined && dosyaId !== null
                    ? { dosyaId }
                    : undefined,
            );
        },
        async listDosyaOverviewSummaries(): Promise<
            ProcurementIpcResponse<DosyaOverviewSummaryDto[]>
        > {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.DOSYA_DETAIL_LIST_OVERVIEW_SUMMARIES,
            );
        },
        async listDosyaAttachments(
            dosyaId: number,
        ): Promise<ProcurementIpcResponse<Record<string, unknown>[]>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.DOSYA_DETAIL_LIST_ATTACHMENTS,
                { dosyaId },
            );
        },
        async listDosyaSignedDocs(
            dosyaId: number,
        ): Promise<ProcurementIpcResponse<Record<string, unknown>[]>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.DOSYA_DETAIL_LIST_SIGNED_DOCS,
                { dosyaId },
            );
        },
        async updateDosyaSignedDocJson(
            docId: number,
            veriJson: string,
        ): Promise<ProcurementIpcResponse<DosyaDetailMutationResultDto>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.DOSYA_DETAIL_UPDATE_SIGNED_DOC_JSON,
                { docId, veriJson },
            );
        },
        async deleteDosyaSignedDoc(
            docId: number,
        ): Promise<ProcurementIpcResponse<DosyaDetailMutationResultDto>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.DOSYA_DETAIL_DELETE_SIGNED_DOC,
                { docId },
            );
        },
        async recordDosyaCalculationRevision(
            dosyaId: number,
            baslik: string,
            snapshotJson: string,
        ): Promise<ProcurementIpcResponse<{ version: number }>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS
                    .DOSYA_DETAIL_RECORD_CALCULATION_REVISION,
                { dosyaId, baslik, snapshotJson },
            );
        },
        async getDosyaBelgeAdapterData(
            dosyaId: number,
            birimId?: number | null,
        ): Promise<ProcurementIpcResponse<DosyaBelgeAdapterDataDto>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.DOSYA_DETAIL_GET_BELGE_ADAPTER_DATA,
                { dosyaId, birimId },
            );
        },
        async getDosyaTeklifMektubuData(
            dosyaId: number,
        ): Promise<ProcurementIpcResponse<DosyaTeklifMektubuDataDto>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.DOSYA_DETAIL_GET_TEKLIF_MEKTUBU_DATA,
                { dosyaId },
            );
        },
        async listCatalogForSync(): Promise<
            ProcurementIpcResponse<DosyaCatalogForSyncDto>
        > {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.DOSYA_DETAIL_LIST_CATALOG_FOR_SYNC,
            );
        },
        async syncKalemFromCatalog(
            input: SyncKalemFromCatalogInputDto,
        ): Promise<ProcurementIpcResponse<DosyaDetailMutationResultDto>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.DOSYA_DETAIL_SYNC_KALEM_FROM_CATALOG,
                input,
            );
        },
        async listEvrakAkisiDossiers(): Promise<
            ProcurementIpcResponse<EvrakAkisiDossierOptionDto[]>
        > {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.DOSYA_DETAIL_LIST_EVRAK_AKISI_DOSSIERS,
            );
        },
        async resolveEvrakAkisiDossier(
            dosyaId?: string | number | null,
        ): Promise<ProcurementIpcResponse<EvrakAkisiResolvedDossierDto>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS
                    .DOSYA_DETAIL_RESOLVE_EVRAK_AKISI_DOSSIER,
                { dosyaId },
            );
        },
        async getEvrakAkisiContext(
            dosyaId: number,
        ): Promise<ProcurementIpcResponse<EvrakAkisiContextDto>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.DOSYA_DETAIL_GET_EVRAK_AKISI_CONTEXT,
                { dosyaId },
            );
        },
        async insertSignedDoc(
            input: InsertSignedDocInputDto,
        ): Promise<ProcurementIpcResponse<DosyaDetailMutationResultDto>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.DOSYA_DETAIL_INSERT_SIGNED_DOC,
                input,
            );
        },
        async getCiktiMerkeziStatus(
            dosyaId: number,
        ): Promise<ProcurementIpcResponse<CiktiMerkeziStatusDto>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.DOSYA_DETAIL_GET_CIKTI_MERKEZI_STATUS,
                { dosyaId },
            );
        },
        async getExcelExportBundle(
            dosyaId: number,
        ): Promise<ProcurementIpcResponse<ExcelExportBundleDto>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.DOSYA_DETAIL_GET_EXCEL_EXPORT_BUNDLE,
                { dosyaId },
            );
        },
        async upsertKanbanBelge(
            input: UpsertKanbanBelgeInputDto,
        ): Promise<ProcurementIpcResponse<DosyaDetailMutationResultDto>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.DOSYA_DETAIL_UPSERT_KANBAN_BELGE,
                input,
            );
        },
        async markDocsSignedBulk(
            input: MarkDocsSignedBulkInputDto,
        ): Promise<ProcurementIpcResponse<DosyaDetailMutationResultDto>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.DOSYA_DETAIL_MARK_DOCS_SIGNED_BULK,
                input,
            );
        },
        // Wave 3 & 4 İstemci Metotları
        async deleteKalemWithBids(
            kalemId: number,
            dosyaId?: number | null,
        ): Promise<ProcurementIpcResponse<DosyaDetailMutationResultDto>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.DOSYA_DETAIL_DELETE_KALEM_WITH_BIDS,
                { kalemId, dosyaId },
            );
        },
        async insertTeminKalem(input: {
            dosyaId: number;
            tasinirKodu?: string | null;
            okasKodu?: string | null;
            kalemAdi: string;
            tipi?: string | null;
            birim?: string | null;
            miktar?: number | null;
            kdvOrani?: number | null;
            aciklama?: string | null;
        }): Promise<ProcurementIpcResponse<DosyaDetailMutationResultDto>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.DOSYA_DETAIL_INSERT_TEMIN_KALEM,
                input,
            );
        },
        async listLibraryKalemKeys(): Promise<
            ProcurementIpcResponse<
                {
                    tasinir_kodu: string | null;
                    okas_kodu: string | null;
                    kalem_adi: string;
                }[]
            >
        > {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.DOSYA_DETAIL_LIST_LIBRARY_KALEM_KEYS,
            );
        },
        async insertLibraryKalem(input: {
            barkodId?: string | null;
            tasinirKodu?: string | null;
            okasKodu?: string | null;
            kalemAdi: string;
            tipi?: string | null;
            birim?: string | null;
            kdvOrani?: number | null;
        }): Promise<ProcurementIpcResponse<DosyaDetailMutationResultDto>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.DOSYA_DETAIL_INSERT_LIBRARY_KALEM,
                input,
            );
        },
        async listKomisyonWithSablons(): Promise<
            ProcurementIpcResponse<{
                komisyonlar: Record<string, unknown>[];
                sablonlar: Record<string, unknown>[];
            }>
        > {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS
                    .DOSYA_DETAIL_LIST_KOMISYON_WITH_SABLONS,
            );
        },
        async getMalzemeExcelExportBundle(dosyaId: number): Promise<
            ProcurementIpcResponse<{
                firmalar: Record<string, unknown>[];
                teklifler: Record<string, unknown>[];
                komisyon: Record<string, unknown>[];
                kurum: Record<string, unknown> | null;
            }>
        > {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.DOSYA_DETAIL_GET_MALZEME_EXCEL_BUNDLE,
                { dosyaId },
            );
        },
        async getDosyaScreenBundle(dosyaId: number): Promise<
            ProcurementIpcResponse<{
                dosya: Record<string, unknown> | null;
                birimAdi: string;
                kalemler: Record<string, unknown>[];
                firmalar: Record<string, unknown>[];
            }>
        > {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.DOSYA_DETAIL_GET_DOSYA_SCREEN_BUNDLE,
                { dosyaId },
            );
        },
        async getDatabaseTableCounts(): Promise<
            ProcurementIpcResponse<Record<string, number>>
        > {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.DOSYA_DETAIL_GET_DB_TABLE_COUNTS,
            );
        },
        async getPiyasaFiyatLoadBundle(dosyaId: number): Promise<
            ProcurementIpcResponse<{
                items: Record<string, unknown>[];
                bids: Record<string, unknown>[];
                dosya: Record<string, unknown> | null;
                savedDocuments: Record<string, unknown>[];
            }>
        > {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.DOSYA_DETAIL_GET_PIYASA_FIYAT_BUNDLE,
                { dosyaId },
            );
        },
        async listPiyasaKomisyon(
            dosyaId: number,
        ): Promise<ProcurementIpcResponse<Record<string, unknown>[]>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.DOSYA_DETAIL_LIST_PIYASA_KOMISYON,
                { dosyaId },
            );
        },
        async upsertPiyasaDocument(input: {
            dosyaId: number;
            docName: string;
            docDate?: string | null;
            veriJson: string;
        }): Promise<ProcurementIpcResponse<Record<string, unknown>[]>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.DOSYA_DETAIL_UPSERT_PIYASA_DOC,
                input,
            );
        },
        async updatePiyasaDocumentDate(input: {
            dosyaId: number;
            docId: number;
            newDate?: string | null;
        }): Promise<ProcurementIpcResponse<Record<string, unknown>[]>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.DOSYA_DETAIL_UPDATE_PIYASA_DOC_DATE,
                input,
            );
        },
        async deletePiyasaDocument(input: {
            dosyaId: number;
            docId: number;
        }): Promise<ProcurementIpcResponse<Record<string, unknown>[]>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.DOSYA_DETAIL_DELETE_PIYASA_DOC,
                input,
            );
        },
        async getKomisyonAtamaBundle(dosyaId?: number | null): Promise<
            ProcurementIpcResponse<{
                kurum: Record<string, unknown> | null;
                personeller: Record<string, unknown>[];
                gorevler: string[];
                dosyaYontem: Record<string, unknown> | null;
                komisyonRows: Record<string, unknown>[];
            }>
        > {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.DOSYA_DETAIL_GET_KOMISYON_ATAMA_BUNDLE,
                { dosyaId },
            );
        },
        async listGlobalKomisyonMembers(
            isMaliyet: boolean,
        ): Promise<ProcurementIpcResponse<Record<string, unknown>[]>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS
                    .DOSYA_DETAIL_LIST_GLOBAL_KOMISYON_MEMBERS,
                { isMaliyet },
            );
        },
        async updateDosyaPersonnelPref(input: {
            dosyaId: number;
            field: "onay_personel_id" | "sunan_personel_id";
            personelId: number;
            sablonTercihleri: string;
        }): Promise<ProcurementIpcResponse<DosyaDetailMutationResultDto>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.DOSYA_DETAIL_UPDATE_PERSONNEL_PREF,
                input,
            );
        },
        async recordKomisyonHistory(input: {
            dosyaId: number;
            komisyonTuru: string;
            islemTuru: string;
            snapshotData: string;
        }): Promise<ProcurementIpcResponse<DosyaDetailMutationResultDto>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.DOSYA_DETAIL_RECORD_KOMISYON_HISTORY,
                input,
            );
        },
        async syncGlobalKomisyonMembers(input: {
            isMaliyet: boolean;
            rows: {
                personelId: number;
                gorev: string;
                asliYedek?: string;
                imzaTuru?: string;
                birimId?: number | null;
                birim?: string | null;
            }[];
        }): Promise<ProcurementIpcResponse<{ targetKomId: number }>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.DOSYA_DETAIL_SYNC_GLOBAL_KOMISYON,
                input,
            );
        },
        async getDosyaKomisyonCount(
            dosyaId: number,
        ): Promise<ProcurementIpcResponse<number>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.DOSYA_DETAIL_GET_KOMISYON_COUNT,
                { dosyaId },
            );
        },
        async markKomisyonSeeded(
            dosyaId: number,
        ): Promise<ProcurementIpcResponse<DosyaDetailMutationResultDto>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.DOSYA_DETAIL_MARK_KOMISYON_SEEDED,
                { dosyaId },
            );
        },
        async listDosyaKomisyonRaw(
            dosyaId: number,
        ): Promise<ProcurementIpcResponse<Record<string, unknown>[]>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.DOSYA_DETAIL_LIST_KOMISYON_RAW,
                { dosyaId },
            );
        },
        async updateSablonTercihleriRaw(
            dosyaId: number,
            sablonTercihleri: string,
        ): Promise<ProcurementIpcResponse<DosyaDetailMutationResultDto>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.DOSYA_DETAIL_UPDATE_SABLON_TERCIHLERI,
                { dosyaId, sablonTercihleri },
            );
        },
        async listKabulKomisyonMembers(
            dosyaId: number,
        ): Promise<ProcurementIpcResponse<Record<string, unknown>[]>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.DOSYA_DETAIL_LIST_KABUL_KOMISYON,
                { dosyaId },
            );
        },
        async getKabulDosyaSummary(
            dosyaId: number,
        ): Promise<ProcurementIpcResponse<Record<string, unknown> | null>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.DOSYA_DETAIL_GET_KABUL_DOSYA_SUMMARY,
                { dosyaId },
            );
        },
        async listFaturaBelgeleri(
            dosyaId: number,
        ): Promise<ProcurementIpcResponse<Record<string, unknown>[]>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.DOSYA_DETAIL_LIST_FATURA_BELGELERI,
                { dosyaId },
            );
        },
        async insertFaturaBelge(input: {
            dosyaId: number;
            belgeAdi: string;
            sablonKodu?: string | null;
            dosyaYolu: string;
            belgeTarihi?: string | null;
            durum?: string | null;
            veriJson: string;
            isSigned?: number;
        }): Promise<ProcurementIpcResponse<DosyaDetailMutationResultDto>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.DOSYA_DETAIL_INSERT_FATURA_BELGE,
                input,
            );
        },
        async updateFaturaBelge(input: {
            docId: number;
            veriJson: string;
            belgeTarihi?: string | null;
            updateDate?: boolean;
        }): Promise<ProcurementIpcResponse<DosyaDetailMutationResultDto>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.DOSYA_DETAIL_UPDATE_FATURA_BELGE,
                input,
            );
        },
        async getHomeDashboardStats(
            input?: HomeDashboardStatsInputDto,
        ): Promise<ProcurementIpcResponse<HomeDashboardStatsDto>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.HOME_GET_DASHBOARD_STATS,
                input ?? {},
            );
        },
        async getHomeActiveDosyaSummary(
            dossierId: number,
        ): Promise<ProcurementIpcResponse<HomeActiveDosyaSummaryDto | null>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.HOME_GET_ACTIVE_DOSYA_SUMMARY,
                { dossierId },
            );
        },
        async listHomeAnnouncementsData(): Promise<
            ProcurementIpcResponse<HomeAnnouncementsDataDto>
        > {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.HOME_LIST_ANNOUNCEMENTS_DATA,
            );
        },
        async getHomeReferenceMeta(): Promise<
            ProcurementIpcResponse<HomeReferenceMetaDto>
        > {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.HOME_GET_REFERENCE_META,
            );
        },
        async listHomePriceResearchTable(): Promise<
            ProcurementIpcResponse<HomePriceResearchItemDto[]>
        > {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.HOME_LIST_PRICE_RESEARCH_TABLE,
            );
        },
        async listCommissionTasks(input?: {
            includeInactive?: boolean;
            withUsage?: boolean;
        }): Promise<ProcurementIpcResponse<CommissionTaskDto[]>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.COMMISSION_LIST_TASKS,
                input ?? {},
            );
        },
        async saveCommissionTask(
            input: CommissionTaskSaveInputDto,
        ): Promise<ProcurementIpcResponse<{ id: number }>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.COMMISSION_SAVE_TASK,
                input,
            );
        },
        async deleteCommissionTask(
            id: number,
        ): Promise<ProcurementIpcResponse<{ deleted: boolean }>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.COMMISSION_DELETE_TASK,
                { id },
            );
        },
        async getCommissionDetail(
            komisyonId: number,
        ): Promise<ProcurementIpcResponse<CommissionDetailDto>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.COMMISSION_GET_DETAIL,
                { komisyonId },
            );
        },
        async addCommissionMemberSlot(input: {
            komisyonId: number;
            gorevId: number;
            asilMi: number;
        }): Promise<ProcurementIpcResponse<{ id: number }>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.COMMISSION_ADD_MEMBER_SLOT,
                input,
            );
        },
        async deleteCommissionMemberSlot(
            roleId: number,
        ): Promise<ProcurementIpcResponse<{ deleted: boolean }>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.COMMISSION_DELETE_MEMBER_SLOT,
                { roleId },
            );
        },
        async assignCommissionMemberPersonnel(input: {
            roleId: number;
            personelId: number | null;
        }): Promise<ProcurementIpcResponse<{ updated: boolean }>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.COMMISSION_ASSIGN_MEMBER_PERSONNEL,
                input,
            );
        },
        async getCommissionRoleDetail(
            roleId: number,
        ): Promise<ProcurementIpcResponse<CommissionRoleDetailDto | null>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.COMMISSION_GET_ROLE_DETAIL,
                { roleId },
            );
        },
        async listCommissionActivePersonnel(): Promise<
            ProcurementIpcResponse<CommissionPersonnelDto[]>
        > {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.COMMISSION_LIST_ACTIVE_PERSONNEL,
            );
        },
        async listCommissionTemplates(): Promise<
            ProcurementIpcResponse<CommissionTemplatesBundleDto>
        > {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.COMMISSION_LIST_TEMPLATES,
            );
        },
        async listCommissionDossierOverview(): Promise<
            ProcurementIpcResponse<CommissionDossierOverviewDto>
        > {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.COMMISSION_LIST_DOSSIER_OVERVIEW,
            );
        },
        async listCommissionHistory(input?: {
            dosyaId?: number | null;
            limit?: number;
        }): Promise<ProcurementIpcResponse<CommissionHistoryRowDto[]>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.COMMISSION_LIST_HISTORY,
                input ?? {},
            );
        },
        async getCommissionHizliKadroBundle(input: {
            komisyonId: number;
            komisyonAdi: string;
            activeDosyaId?: number | null;
        }): Promise<ProcurementIpcResponse<CommissionHizliKadroBundleDto>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.COMMISSION_GET_HIZLI_KADRO_BUNDLE,
                input,
            );
        },
        async saveCommissionHizliKadro(
            input: CommissionHizliKadroSaveInputDto,
        ): Promise<ProcurementIpcResponse<{ saved: boolean }>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.COMMISSION_SAVE_HIZLI_KADRO,
                input,
            );
        },
        async syncAndFetchKurulumTakip(): Promise<
            ProcurementIpcResponse<KurulumGenelDurumuDto>
        > {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.KURULUM_SYNC_AND_FETCH_TAKIP,
            );
        },
        async dismissKurulum(): Promise<
            ProcurementIpcResponse<{ dismissed: boolean }>
        > {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.KURULUM_DISMISS,
            );
        },
        async completeKurulum(): Promise<
            ProcurementIpcResponse<{ completed: boolean }>
        > {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.KURULUM_COMPLETE,
            );
        },
        async checkKurulumSetupStatus(input?: {
            sessionDismissed?: boolean;
        }): Promise<ProcurementIpcResponse<KurulumSetupStatusDto>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.KURULUM_CHECK_SETUP_STATUS,
                input ?? {},
            );
        },
        async applyKurulumSetup(
            input: KurulumApplySetupInputDto,
        ): Promise<ProcurementIpcResponse<{ applied: boolean }>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.KURULUM_APPLY_SETUP,
                input,
            );
        },
        async listMalzemeler(): Promise<
            ProcurementIpcResponse<MalzemeKalemDto[]>
        > {
            return ipcRenderer.invoke(IPC_PROCUREMENT_CHANNELS.MALZEME_LIST);
        },
        async getMalzeme(
            id: number,
        ): Promise<ProcurementIpcResponse<MalzemeKalemDto | null>> {
            return ipcRenderer.invoke(IPC_PROCUREMENT_CHANNELS.MALZEME_GET, {
                id,
            });
        },
        async listMalzemePozlar(): Promise<
            ProcurementIpcResponse<MalzemeKalemDto[]>
        > {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.MALZEME_LIST_POZLAR,
            );
        },
        async listMalzemeLinkedDossierRows(): Promise<
            ProcurementIpcResponse<MalzemeLinkedDossierRowDto[]>
        > {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.MALZEME_LIST_LINKED_DOSSIER_ROWS,
            );
        },
        async countMalzemeDossierLinks(
            filter: MalzemeDossierLinkFilterDto,
        ): Promise<ProcurementIpcResponse<{ count: number }>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.MALZEME_COUNT_DOSSIER_LINKS,
                filter,
            );
        },
        async checkMalzemeNameExists(input: {
            excludeId?: number;
        }): Promise<
            ProcurementIpcResponse<Array<{ id: number; kalem_adi: string }>>
        > {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.MALZEME_CHECK_NAME,
                input,
            );
        },
        async checkMalzemeBarkodExists(input: {
            barkodId: string;
            excludeId?: number;
        }): Promise<ProcurementIpcResponse<{ exists: boolean }>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.MALZEME_CHECK_BARKOD,
                input,
            );
        },
        async addMalzeme(
            input: Partial<MalzemeKalemDto>,
        ): Promise<ProcurementIpcResponse<{ changes: number; lastInsertRowid?: number | bigint }>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.MALZEME_ADD,
                input,
            );
        },
        async updateMalzeme(
            input: Partial<MalzemeKalemDto> & { id: number },
        ): Promise<ProcurementIpcResponse<{ changes: number }>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.MALZEME_UPDATE,
                input,
            );
        },
        async deleteMalzeme(
            id: number,
        ): Promise<ProcurementIpcResponse<{ deleted: boolean }>> {
            return ipcRenderer.invoke(IPC_PROCUREMENT_CHANNELS.MALZEME_DELETE, {
                id,
            });
        },
        async searchMalzemeInDossiers(
            query: string,
        ): Promise<ProcurementIpcResponse<MalzemeDossierSearchRowDto[]>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.MALZEME_SEARCH_IN_DOSSIERS,
                { query },
            );
        },
        async listMalzemeDossierUsages(input: {
            kalemAdi?: string;
            tasinirKodu?: string;
            pozNo?: string;
        }): Promise<ProcurementIpcResponse<MalzemeDossierUsageRowDto[]>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.MALZEME_LIST_DOSSIER_USAGES,
                input,
            );
        },
        async listMalzemeDossierCompanions(
            dosyaIds: number[],
        ): Promise<ProcurementIpcResponse<MalzemeDossierCompanionRowDto[]>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.MALZEME_LIST_DOSSIER_COMPANIONS,
                { dosyaIds },
            );
        },
        async listNotlar(): Promise<ProcurementIpcResponse<NotVeGorevDto[]>> {
            return ipcRenderer.invoke(IPC_PROCUREMENT_CHANNELS.NOTLAR_LIST);
        },
        async listNotDosyalar(): Promise<
            ProcurementIpcResponse<NotDosyaOptionDto[]>
        > {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.NOTLAR_LIST_DOSYALAR,
            );
        },
        async createNot(
            input: Partial<NotVeGorevDto>,
        ): Promise<ProcurementIpcResponse<{ changes: number }>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.NOTLAR_CREATE,
                input,
            );
        },
        async toggleNot(input: {
            id: number;
            tamamlandi: boolean;
        }): Promise<ProcurementIpcResponse<{ changes: number }>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.NOTLAR_TOGGLE,
                input,
            );
        },
        async toggleNotPin(input: {
            id: number;
            sabitlendi: boolean;
        }): Promise<ProcurementIpcResponse<{ changes: number }>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.NOTLAR_TOGGLE_PIN,
                input,
            );
        },
        async updateNot(
            input: Partial<NotVeGorevDto> & { id: number },
        ): Promise<ProcurementIpcResponse<{ changes: number }>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.NOTLAR_UPDATE,
                input,
            );
        },
        async deleteNot(
            id: number,
        ): Promise<ProcurementIpcResponse<{ deleted: boolean }>> {
            return ipcRenderer.invoke(IPC_PROCUREMENT_CHANNELS.NOTLAR_DELETE, {
                id,
            });
        },
        async listOkasKodlar(): Promise<ProcurementIpcResponse<OkasKodDto[]>> {
            return ipcRenderer.invoke(IPC_PROCUREMENT_CHANNELS.OKASKOD_LIST);
        },
        async addOkasKod(
            input: Omit<OkasKodDto, "id">,
        ): Promise<ProcurementIpcResponse<{ changes: number }>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.OKASKOD_ADD,
                input,
            );
        },
        async deleteOkasKod(
            id: number,
        ): Promise<ProcurementIpcResponse<{ deleted: boolean }>> {
            return ipcRenderer.invoke(IPC_PROCUREMENT_CHANNELS.OKASKOD_DELETE, {
                id,
            });
        },
        async listOlcuBirimleri(): Promise<
            ProcurementIpcResponse<OlcuBirimiDto[]>
        > {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.OLCUBIRIMI_LIST,
            );
        },
        async saveOlcuBirimi(
            input: Partial<OlcuBirimiDto>,
        ): Promise<ProcurementIpcResponse<{ changes: number }>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.OLCUBIRIMI_SAVE,
                input,
            );
        },
        async deleteOlcuBirimi(
            id: number,
        ): Promise<ProcurementIpcResponse<{ deleted: boolean }>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.OLCUBIRIMI_DELETE,
                { id },
            );
        },
        async listBirimDonusumleri(): Promise<
            ProcurementIpcResponse<BirimDonusumDto[]>
        > {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.BIRIM_DONUSUM_LIST,
            );
        },
        async saveBirimDonusum(
            input: Partial<BirimDonusumDto>,
        ): Promise<ProcurementIpcResponse<{ changes: number }>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.BIRIM_DONUSUM_SAVE,
                input,
            );
        },
        async deleteBirimDonusum(
            id: number,
        ): Promise<ProcurementIpcResponse<{ deleted: boolean }>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.BIRIM_DONUSUM_DELETE,
                { id },
            );
        },
        async listPersoneller(): Promise<
            ProcurementIpcResponse<PersonelRecordDto[]>
        > {
            return ipcRenderer.invoke(IPC_PROCUREMENT_CHANNELS.PERSONEL_LIST);
        },
        async listPersonelRoller(): Promise<
            ProcurementIpcResponse<PersonelRolDto[]>
        > {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.PERSONEL_LIST_ROLLER,
            );
        },
        async listPersonelUnvanGecmisi(
            personelId: number,
        ): Promise<ProcurementIpcResponse<PersonelUnvanGecmisiDto[]>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.PERSONEL_LIST_UNVAN_GECMISI,
                { personelId },
            );
        },
        async getPersonelUnvanAtDate(input: {
            personelId: number;
            targetDate?: string | null;
        }): Promise<
            ProcurementIpcResponse<{
                unvan: string;
                gorev: string | null;
                birim: string | null;
            }>
        > {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.PERSONEL_GET_UNVAN_AT_DATE,
                input,
            );
        },
        async addPersonel(
            input: PersonelWithRolesInputDto,
        ): Promise<ProcurementIpcResponse<{ id: number }>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.PERSONEL_ADD,
                input,
            );
        },
        async updatePersonel(
            input: PersonelWithRolesInputDto & { id: number },
        ): Promise<ProcurementIpcResponse<{ updated: boolean }>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.PERSONEL_UPDATE,
                input,
            );
        },
        async deletePersonel(
            id: number,
        ): Promise<ProcurementIpcResponse<{ deleted: boolean }>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.PERSONEL_DELETE,
                { id },
            );
        },
        async addPersonelUnvanGecmisi(
            input: Omit<
                PersonelUnvanGecmisiDto,
                "id" | "created_at" | "updated_at"
            >,
        ): Promise<ProcurementIpcResponse<{ changes: number }>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.PERSONEL_ADD_UNVAN_GECMISI,
                input,
            );
        },
        async updatePersonelUnvanGecmisi(
            input: Partial<PersonelUnvanGecmisiDto> & { id: number },
        ): Promise<ProcurementIpcResponse<{ changes: number }>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.PERSONEL_UPDATE_UNVAN_GECMISI,
                input,
            );
        },
        async deletePersonelUnvanGecmisi(
            id: number,
        ): Promise<ProcurementIpcResponse<{ deleted: boolean }>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.PERSONEL_DELETE_UNVAN_GECMISI,
                { id },
            );
        },
        async listPfaItems(): Promise<
            ProcurementIpcResponse<PfaListItemDto[]>
        > {
            return ipcRenderer.invoke(IPC_PROCUREMENT_CHANNELS.PFA_LIST);
        },
        async listPozlar(): Promise<ProcurementIpcResponse<PozItemDto[]>> {
            return ipcRenderer.invoke(IPC_PROCUREMENT_CHANNELS.POZ_LIST);
        },
        async addPoz(
            input: Omit<PozItemDto, "id">,
        ): Promise<ProcurementIpcResponse<{ changes: number }>> {
            return ipcRenderer.invoke(IPC_PROCUREMENT_CHANNELS.POZ_ADD, input);
        },
        async updatePoz(input: {
            id: number;
            data: Partial<PozItemDto>;
        }): Promise<ProcurementIpcResponse<{ changes: number }>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.POZ_UPDATE,
                input,
            );
        },
        async deletePoz(
            id: number,
        ): Promise<ProcurementIpcResponse<{ deleted: boolean }>> {
            return ipcRenderer.invoke(IPC_PROCUREMENT_CHANNELS.POZ_DELETE, {
                id,
            });
        },
        async bulkAddPozlar(
            items: Array<Omit<PozItemDto, "id">>,
        ): Promise<
            ProcurementIpcResponse<{ successCount: number; total: number }>
        > {
            return ipcRenderer.invoke(IPC_PROCUREMENT_CHANNELS.POZ_BULK_ADD, {
                items,
            });
        },
        async getRaporlarMeta(): Promise<
            ProcurementIpcResponse<{
                years: string[];
                birimler: Array<{ id: number; ad: string }>;
            }>
        > {
            return ipcRenderer.invoke(IPC_PROCUREMENT_CHANNELS.RAPORLAR_META);
        },
        async listRaporDosyalar(input?: {
            tarihEsasi?: "temin" | "acilis";
        }): Promise<ProcurementIpcResponse<Array<Record<string, any>>>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.RAPORLAR_DOSYA_LIST,
                input ?? {},
            );
        },
        async listRaporDokumanlar(): Promise<
            ProcurementIpcResponse<Array<Record<string, any>>>
        > {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.RAPORLAR_DOKUMAN_LIST,
            );
        },
        async listRaporDokumanDosyaOptions(): Promise<
            ProcurementIpcResponse<
                Array<{ id: number; dosya_no: string; is_adi: string }>
            >
        > {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.RAPORLAR_DOKUMAN_DOSYA_OPTIONS,
            );
        },
        async addRaporDokuman(input: {
            dosyaId: number;
            belgeAdi: string;
            dosyaYolu: string;
            belgeTarihi: string;
        }): Promise<ProcurementIpcResponse<{ changes: number }>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.RAPORLAR_DOKUMAN_ADD,
                input,
            );
        },
        async deleteRaporDokuman(
            id: number,
        ): Promise<ProcurementIpcResponse<{ deleted: boolean }>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.RAPORLAR_DOKUMAN_DELETE,
                { id },
            );
        },
        async getRaporMuhteviyatBundle(): Promise<
            ProcurementIpcResponse<{
                dosyalar: Array<Record<string, any>>;
                kalemler: Array<Record<string, any>>;
                firmalar: Array<Record<string, any>>;
            }>
        > {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.RAPORLAR_MUHTEVIYAT_BUNDLE,
            );
        },
        async getRaporButceOdenekBundle(
            yil: string,
        ): Promise<
            ProcurementIpcResponse<{
                odenekler: Array<Record<string, any>>;
                harcamalar: Array<{ kod: string; toplam: number }>;
            }>
        > {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.RAPORLAR_BUTCE_ODENEK_BUNDLE,
                { yil },
            );
        },
        async saveRaporButceOdenek(
            input: Record<string, any>,
        ): Promise<ProcurementIpcResponse<{ changes: number }>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.RAPORLAR_BUTCE_ODENEK_SAVE,
                input,
            );
        },
        async listRaporMalzemeHarcama(input?: {
            tarihEsasi?: "temin" | "acilis";
        }): Promise<ProcurementIpcResponse<Array<Record<string, any>>>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.RAPORLAR_MALZEME_HARCAMA,
                input ?? {},
            );
        },
        async listRaporOlayOrgusu(): Promise<
            ProcurementIpcResponse<Array<Record<string, any>>>
        > {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.RAPORLAR_OLAY_ORGUSU,
            );
        },
        async getRotaBootstrapData(input?: {
            dosyaId?: number | null;
        }): Promise<
            ProcurementIpcResponse<{
                personel: Array<Record<string, any>>;
                birimler: Array<Record<string, any>>;
                kurum: Record<string, any> | null;
                dosya: Record<string, any> | null;
                komisyonlar: Array<Record<string, any>>;
            }>
        > {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.ROTA_GET_BOOTSTRAP_DATA,
                input ?? {},
            );
        },
        async autoLinkRotaDosyaBirim(input: {
            dosyaId: number;
            birimAdi: string;
            antetEkSatir: string;
            sunumMakami: string;
            ihtiyacYeriEki: string;
        }): Promise<
            ProcurementIpcResponse<{ birim: Record<string, any> | null }>
        > {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.ROTA_AUTO_LINK_DOSYA_BIRIM,
                input,
            );
        },
        async listSablonlar(): Promise<
            ProcurementIpcResponse<Array<Record<string, any>>>
        > {
            return ipcRenderer.invoke(IPC_PROCUREMENT_CHANNELS.SABLON_LIST);
        },
        async listSablonHistory(
            parentId: number,
        ): Promise<ProcurementIpcResponse<Array<Record<string, any>>>> {
            return ipcRenderer.invoke(IPC_PROCUREMENT_CHANNELS.SABLON_HISTORY, {
                parentId,
            });
        },
        async listSablonPlaceholders(): Promise<
            ProcurementIpcResponse<Array<Record<string, any>>>
        > {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.SABLON_LIST_PLACEHOLDERS,
            );
        },
        async listSablonDbTables(): Promise<ProcurementIpcResponse<string[]>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.SABLON_LIST_DB_TABLES,
            );
        },
        async listSablonDbColumns(
            tableName: string,
        ): Promise<ProcurementIpcResponse<string[]>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.SABLON_LIST_DB_COLUMNS,
                { tableName },
            );
        },
        async saveSablon(
            input: Record<string, any>,
        ): Promise<ProcurementIpcResponse<{ id: number }>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.SABLON_SAVE,
                input,
            );
        },
        async deleteSablon(
            id: number,
        ): Promise<ProcurementIpcResponse<{ id: number }>> {
            return ipcRenderer.invoke(IPC_PROCUREMENT_CHANNELS.SABLON_DELETE, {
                id,
            });
        },
        async addSablonPlaceholder(
            input: Record<string, any>,
        ): Promise<ProcurementIpcResponse<{ id: number }>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.SABLON_ADD_PLACEHOLDER,
                input,
            );
        },
        async updateSablonPlaceholder(input: {
            id: number;
            data: Record<string, any>;
        }): Promise<ProcurementIpcResponse<{ id: number }>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.SABLON_UPDATE_PLACEHOLDER,
                input,
            );
        },
        async deleteSablonPlaceholder(
            id: number,
        ): Promise<ProcurementIpcResponse<{ deleted: boolean }>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.SABLON_DELETE_PLACEHOLDER,
                { id },
            );
        },
        async listSystemKikLimits(): Promise<
            ProcurementIpcResponse<Array<Record<string, any>>>
        > {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.SYSTEM_KIK_LIMIT_LIST,
            );
        },
        async upsertSystemKikLimit(
            input: Record<string, any>,
        ): Promise<ProcurementIpcResponse<{ changes: number }>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.SYSTEM_KIK_LIMIT_UPSERT,
                input,
            );
        },
        async deleteSystemKikLimit(
            id: number,
        ): Promise<ProcurementIpcResponse<{ deleted: boolean }>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.SYSTEM_KIK_LIMIT_DELETE,
                { id },
            );
        },
        async listSystemMaliKodSozlugu(): Promise<
            ProcurementIpcResponse<Array<Record<string, any>>>
        > {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.SYSTEM_MALI_LIST_KOD_SOZLUGU,
            );
        },
        async saveSystemMaliKodSozlugu(input: {
            kodRows: Array<{ tur: string; kod: string; aciklama: string }>;
            birimUpdates: Array<{ id: number; e_butce: string; say2000i: string }>;
        }): Promise<ProcurementIpcResponse<{ saved: boolean }>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.SYSTEM_MALI_SAVE_KOD_SOZLUGU,
                input,
            );
        },
        async listSystemAsamalar(): Promise<
            ProcurementIpcResponse<Array<Record<string, any>>>
        > {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.SYSTEM_LIST_ASAMALAR,
            );
        },
        async getSystemStarredDocs(
            dosyaId: number,
        ): Promise<ProcurementIpcResponse<{ starredDocs: string | null }>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.SYSTEM_GET_STARRED_DOCS,
                { dosyaId },
            );
        },
        async setSystemStarredDocs(input: {
            dosyaId: number;
            starredDocs: string;
        }): Promise<ProcurementIpcResponse<{ updated: boolean }>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.SYSTEM_SET_STARRED_DOCS,
                input,
            );
        },
        async updateSystemTakipDosya(
            input: Record<string, any>,
        ): Promise<ProcurementIpcResponse<{ updated: boolean }>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.SYSTEM_TAKIP_UPDATE_DOSYA,
                input,
            );
        },
        async listSystemTakipBelgeler(
            dosyaId: number,
        ): Promise<ProcurementIpcResponse<Array<Record<string, any>>>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.SYSTEM_TAKIP_LIST_BELGELER,
                { dosyaId },
            );
        },
        async listSystemTakipAllBelgeler(): Promise<
            ProcurementIpcResponse<Array<Record<string, any>>>
        > {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.SYSTEM_TAKIP_LIST_ALL_BELGELER,
            );
        },
        async listSystemTakipKomisyonlar(
            dosyaId: number,
        ): Promise<ProcurementIpcResponse<Array<Record<string, any>>>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.SYSTEM_TAKIP_LIST_KOMISYONLAR,
                { dosyaId },
            );
        },
        async toggleSystemTakipSign(input: {
            belgeId: number;
            isSigned: number;
        }): Promise<ProcurementIpcResponse<{ updated: boolean }>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.SYSTEM_TAKIP_TOGGLE_SIGN,
                input,
            );
        },
        async upsertSystemTakipBelge(input: {
            dosyaId: number;
            belgeAdi: string;
            isSigned: boolean;
            existingId?: number;
        }): Promise<ProcurementIpcResponse<{ updated: boolean }>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.SYSTEM_TAKIP_UPSERT_BELGE,
                input,
            );
        },
        async updateSystemTakipBelge(input: {
            belgeId: number;
            patch: Record<string, any>;
        }): Promise<ProcurementIpcResponse<{ updated: boolean }>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.SYSTEM_TAKIP_UPDATE_BELGE,
                input,
            );
        },
        async deleteSystemTakipBelge(
            belgeId: number,
        ): Promise<ProcurementIpcResponse<{ deleted: boolean }>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.SYSTEM_TAKIP_DELETE_BELGE,
                { belgeId },
            );
        },
        async updateSystemDosyaHesaplamaEsasi(input: {
            dosyaId: number;
            hesaplamaEsasi: string;
        }): Promise<ProcurementIpcResponse<{ updated: boolean }>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.SYSTEM_DOSYA_UPDATE_HESAPLAMA_ESASI,
                input,
            );
        },
        async updateSystemDosyaKaynakId(input: {
            dosyaId: number;
            kaynakKayitId: string;
        }): Promise<ProcurementIpcResponse<{ updated: boolean }>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.SYSTEM_DOSYA_UPDATE_KAYNAK_ID,
                input,
            );
        },
        async updateSystemDosyaStageStatus(input: {
            dosyaId: number;
            stageId: number;
            status: string;
        }): Promise<ProcurementIpcResponse<{ updated: boolean }>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.SYSTEM_DOSYA_UPDATE_STAGE_STATUS,
                input,
            );
        },
        async toggleSystemDosyaLock(input: {
            dosyaId: number;
            isLocked: boolean;
            reason?: string;
        }): Promise<ProcurementIpcResponse<{ updated: boolean }>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.SYSTEM_DOSYA_TOGGLE_LOCK,
                input,
            );
        },
        async persistSystemDosyaProgress(input: {
            dosyaId: number;
            nextChecklist: Record<string, boolean>;
            targetStageId: number;
            targetStatus: string;
        }): Promise<ProcurementIpcResponse<{ updated: boolean }>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.SYSTEM_DOSYA_PERSIST_PROGRESS,
                input,
            );
        },
        async listSystemHizliDosyalar(
            limit: number,
        ): Promise<ProcurementIpcResponse<Array<Record<string, any>>>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.SYSTEM_HIZLI_DOSYA_LIST,
                { limit },
            );
        },
        async softDeleteSystemHizliDosya(
            id: number,
        ): Promise<ProcurementIpcResponse<{ deleted: boolean }>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.SYSTEM_HIZLI_DOSYA_SOFT_DELETE,
                { id },
            );
        },
        async insertSystemHizliDosya(
            input: Record<string, any>,
        ): Promise<ProcurementIpcResponse<{ inserted: boolean }>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.SYSTEM_HIZLI_DOSYA_INSERT,
                input,
            );
        },
        async updateSystemHizliDosya(
            input: Record<string, any>,
        ): Promise<ProcurementIpcResponse<{ updated: boolean }>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.SYSTEM_HIZLI_DOSYA_UPDATE,
                input,
            );
        },
        async listSystemHariciDossiers(): Promise<
            ProcurementIpcResponse<Array<Record<string, any>>>
        > {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.SYSTEM_HARICI_LIST_DOSSIERS,
            );
        },
        async searchSystemHariciDossiers(
            query: string,
        ): Promise<ProcurementIpcResponse<Array<Record<string, any>>>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.SYSTEM_HARICI_SEARCH_DOSSIERS,
                { query },
            );
        },
        async executeSystemHariciTx(input: {
            queries: Array<{ sql: string; params?: unknown[] }>;
        }): Promise<
            ProcurementIpcResponse<{
                rootInsertRowid?: number;
                lastInsertRowid?: number;
            }>
        > {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.SYSTEM_HARICI_EXECUTE_TX,
                input,
            );
        },
        async getSystemHariciDossierLock(
            id: number,
        ): Promise<
            ProcurementIpcResponse<{
                is_locked?: number | boolean | null;
                lock_reason?: string | null;
                temin_no?: string | null;
                kayit_kaynagi?: string | null;
            } | null>
        > {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.SYSTEM_HARICI_GET_DOSSIER_LOCK,
                { id },
            );
        },
        async listSystemHariciTeminNumbers(
            butceYili: number,
        ): Promise<
            ProcurementIpcResponse<
                Array<{
                    temin_no?: string | null;
                    kaynak_kayit_id?: string | null;
                }>
            >
        > {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.SYSTEM_HARICI_LIST_TEMIN_NUMBERS,
                { butceYili },
            );
        },
        async syncSystemHariciIhtiyacRaporu(input: {
            dosyaId: number;
            butceYili?: string | number | null;
            dosyaNo?: string | null;
            dogrudanTeminNumarasi?: string | null;
            isinAdi?: string | null;
            aciklama?: string | null;
            ihalesiYapilacakBirim?: string | null;
            dosyaAcilisTarihi?: string | null;
            itemType: string;
            calculatedYaklasikMaliyet: number;
            materials: Array<{
                siraNo?: number;
                malzemeAdi: string;
                birimi?: string | null;
                miktar?: number | null;
                kdvOrani?: number | null;
                tasinirKodu?: string | null;
                okasKodu?: string | null;
                ozelligi?: string | null;
                fiyatKaynagi?: string | null;
                birimFiyat?: number | null;
            }>;
        }): Promise<
            ProcurementIpcResponse<{
                action: "linked_existing" | "created_new" | "none";
                raporNo?: string;
                raporId?: number;
                message?: string;
            }>
        > {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.SYSTEM_HARICI_SYNC_IHTIYAC_RAPORU,
                input,
            );
        },
        async listTasinirKodlar(): Promise<
            ProcurementIpcResponse<Array<Record<string, any>>>
        > {
            return ipcRenderer.invoke(IPC_PROCUREMENT_CHANNELS.TASINIRKOD_LIST);
        },
        async addTasinirKod(
            input: Record<string, any>,
        ): Promise<ProcurementIpcResponse<{ changes: number }>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.TASINIRKOD_ADD,
                input,
            );
        },
        async deleteTasinirKod(
            id: number,
        ): Promise<ProcurementIpcResponse<{ deleted: boolean }>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.TASINIRKOD_DELETE,
                { id },
            );
        },
        async listTestEkranlariSnapshots(
            dosyaId: number,
        ): Promise<ProcurementIpcResponse<Array<Record<string, any>>>> {
            return ipcRenderer.invoke(
                IPC_PROCUREMENT_CHANNELS.TEST_EKRANLARI_LIST_SNAPSHOTS,
                { dosyaId },
            );
        },
    };
}
