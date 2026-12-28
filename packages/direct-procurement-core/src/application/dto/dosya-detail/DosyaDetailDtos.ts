/**
 * Dosya Detail & Sub-Screens DTO / ViewModel Sözleşmeleri
 *
 * `apps/temin360-desktop` ekranlarının (`dosya/*`) ihtiyaç duyduğu
 * özet alanlar, belge/snapshot kayıtları, kanban durumları, evrak akışı
 * ve katalog senkronizasyonu için tek kaynak tip tanımları.
 */

export interface DosyaDetailSummaryFieldsDto {
    id: number;
    konu: string;
    temin_no: string | null;
    starred_docs: string | null;
    is_locked: number | null;
    lock_reason: string | null;
    firma_id: number | null;
    yaklasik_maliyet: number | null;
    teslim_tarihi: string | null;
    teslim_gun: number | null;
    teklif_sozlesme_turu: string | null;
    sozlesme_yapilacak_mi: number | null;
    sablon_tercihleri: string | null;
    ihale_usulu: string | null;
    ihale_sekli: string | null;
    tedarik_sekli: string | null;
    tur: string | null;
    odenek_tertibi: string | null;
    butce_tertibi: string | null;
    kullanilabilir_odenek: string | null;
    butce_yili: number | string | null;
    odenek_kalemi: string | null;
    butce_gerekce: string | null;
}

export interface DosyaDetailUpdateFieldsInputDto {
    dosyaId: number;
    fields: Record<string, unknown>;
    touchUpdatedAt?: boolean;
}

export interface DosyaDetailMutationResultDto {
    changes: number;
}

export interface DosyaGuardFirmDto {
    id: number;
    firma_id: number | null;
    unvan: string;
    teklif_toplami: number | null;
}

export interface AmbarOptionDto {
    id: number;
    ambar_adi: string;
    tasinir_kodu: string | null;
}

export interface DosyaOverviewSummaryDto {
    id: number;
    temin_no: string | null;
    konu: string | null;
    status: string | null;
    durum_asama_id: number | null;
    dosya_kapali_mi: number | null;
    tarih: string | null;
    updated_at: string | null;
}

export interface DosyaBelgeAdapterDataDto {
    komisyonRows: Record<string, unknown>[];
    snapshotRows: Record<string, unknown>[];
    birimAdi: string | null;
}

export interface DosyaTeklifMektubuDataDto {
    dosya: Record<string, unknown> | null;
    items: Record<string, unknown>[];
    firms: Record<string, unknown>[];
}

export interface DosyaCatalogForSyncDto {
    libData: Record<string, unknown>[];
    pozData: Record<string, unknown>[];
}

export interface SyncKalemFromCatalogInputDto {
    dosyaId: number;
    teminKalemId: number;
    yeni: Record<string, unknown>;
}

export interface EvrakAkisiDossierOptionDto {
    id: number;
    temin_no: string | null;
    konu: string | null;
}

export interface EvrakAkisiResolvedDossierDto {
    dossier: Record<string, unknown> | null;
    resolvedByFallback: boolean;
}

export interface EvrakAkisiContextDto {
    winnerFirm: Record<string, unknown> | null;
    snapshots: Record<string, unknown>[];
    signedDocs: Record<string, unknown>[];
    yasaklilikDocs: Record<string, unknown>[];
}

export interface InsertSignedDocInputDto {
    dosyaId: number;
    belgeAdi: string;
    imzaliDosyaYolu: string;
    belgeTarihi: string;
    veriJson: string;
}

export interface CiktiMerkeziStatusDto {
    snapshots: Record<string, unknown>[];
    belgeler: Record<string, unknown>[];
}

export interface ExcelExportBundleDto {
    kalemler: Record<string, unknown>[];
    firmalar: Record<string, unknown>[];
    teklifler: Record<string, unknown>[];
    komisyon: Record<string, unknown>[];
    kurum: Record<string, unknown> | null;
}

export interface UpsertKanbanBelgeInputDto {
    dosyaId: number;
    dbId?: number | null;
    belgeAdi: string;
    sablonId?: number | null;
    durum?: string | null;
    beklemeNedeni?: string | null;
    onlyReason?: boolean;
}

export interface MarkDocsSignedBulkInputDto {
    dosyaId: number;
    fileName: string;
    currentDate: string;
}
