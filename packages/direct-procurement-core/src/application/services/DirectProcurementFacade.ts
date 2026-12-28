import {
    AppError,
    failure,
    type Result,
    success,
} from "@worksuite-360/core";
import type { ProcurementFileService } from "./ProcurementFileService";
import type { RequirementService } from "./RequirementService";
import type { CommissionService } from "./CommissionService";
import type { PriceResearchService } from "./PriceResearchService";
import type { DossierFirmService } from "./DossierFirmService";
import type { DossierItemService } from "./DossierItemService";
import type {
    BatchInsertCommonData,
    BatchInsertDossierRow,
    DossierItemBundle,
    InsertDossierItemInput,
    UpdateDossierItemInput,
} from "../contracts/IDossierItemRepository";
import type {
    CreateAndInviteFirmResult,
    CreatePoolFirmInput,
    DossierFirmRecord,
    InviteFirmsResult,
    PoolFirmRecord,
    RemoveDossierFirmResult,
    UpdateDossierFirmInput,
} from "../contracts/IDossierFirmRepository";
import type { ApprovalService } from "./ApprovalService";
import type { DocumentService } from "./DocumentService";
import type {
    DocumentContextService,
    GetDocumentContextOptions,
} from "./DocumentContextService";
import type { DossierDocumentContext } from "../contracts/IDocumentContext";
import type { PrinterService } from "./PrinterService";
import type { CompliancePolicyService, LimitCheckResult } from "./CompliancePolicyService";
import type { DocumentExportService, EkapRecordFormPayload } from "./DocumentExportService";
import type { DocumentTemplateManagerService } from "./DocumentTemplateManagerService";
import type {
    CatalogTemplateSummary,
    InstalledTemplateVersion,
    OpenDocumentOptions,
    OpenedDocumentResult,
    TemplatePackagePayload,
} from "../ports/ITemplatePackagePort";
import type { DirectProcurementService } from "../../dependency-injection/DirectProcurementService";
import type {
    CloneDossierSource,
    CloneDossierUseCase,
    CloneDossierResult,
} from "../usecases/CloneDossier";
import type {
    CloneDossierCommand,
    DossierCounts,
} from "../contracts/IDossierCloneRepository";
import type {
    CreateProcurementFileDto,
    ListProcurementFilesFilter,
    ProcurementFileDto,
    UpdateProcurementFileDto,
} from "../dto/procurement-file/ProcurementFileDto";
import type { ProcurementFileListMapper } from "../../presentation/mappers/ProcurementFileListMapper";
import type { ProcurementFileDetailMapper } from "../../presentation/mappers/ProcurementFileDetailMapper";
import type { ProcurementFileListItemView } from "../../presentation/view-models/ProcurementFileListViewModel";
import type { ProcurementFileDetailView } from "../../presentation/view-models/ProcurementFileDetailViewModel";
import type {
    PrinterInfo,
    PrintJobOptions,
    PrintJobResult,
} from "../ports/IPrinterPort";
import { ProcurementFileMapper } from "../../presentation/mappers/ProcurementFileMapper";

export interface DirectProcurementFacadeDeps {
    fileService: ProcurementFileService;
    requirementService: RequirementService;
    commissionService: CommissionService;
    priceResearchService: PriceResearchService;
    dossierFirmService?: DossierFirmService;
    dossierItemService?: DossierItemService;
    approvalService: ApprovalService;
    documentService: DocumentService;
    documentContextService?: DocumentContextService;
    printerService: PrinterService;
    complianceService: CompliancePolicyService;
    exportService: DocumentExportService;
    templateManager?: DocumentTemplateManagerService;
    cloneDossierUseCase?: CloneDossierUseCase;
    coreProcurementService?: DirectProcurementService;
}

/**
 * DirectProcurementFacade (Doğrudan Temin En Üst Seviye Orkestrasyon Servisi)
 *
 * Tüm alt servisleri (Dosya, İhtiyaç, Komisyon, Fiyat Araştırma, Onay, Belge,
 * Yazıcı, Mevzuat Uyumluluk, EKAP Dışa Aktarım) tek bir çatı altında birleştiren
 * en üst seviye uygulama cephesidir (Master Application Facade).
 *
 * Kullanıcı arayüzü (React), Masaüstü (Electron IPC), REST veya CLI bileşenleri
 * doğrudan temin yaşam döngüsünü bu tek servis üzerinden uçtan uca yönetir.
 */
export class DirectProcurementFacade {
    constructor(private readonly deps: DirectProcurementFacadeDeps) {}

    // ─── 1. DOSYA YÖNETİMİ & LİSTELEME / DETAY GÖRÜNÜMÜ ──────────────────────

    /**
     * Yeni bir doğrudan temin dosyası açar ve 4734 md. 22/d parasal limit kontrolünü yapar.
     */
    async openFile(
        dto: CreateProcurementFileDto,
        options?: { isMetropolitan?: boolean },
    ): Promise<Result<{ file: ProcurementFileDto; limitInfo: LimitCheckResult }, AppError>> {
        // Mevzuat Limit Kontrolü
        const estimated = dto.estimatedCost ?? 0;
        const limitCheck = this.deps.complianceService.checkMd22dLimit(
            estimated,
            options?.isMetropolitan ?? true,
            dto.budgetYear,
        );
        if (!limitCheck.success) return failure(limitCheck.error);

        // Dosya Oluşturma
        const createResult = await this.deps.fileService.createFile(dto);
        if (!createResult.success) return failure(createResult.error);

        const fileDto = ProcurementFileMapper.toDto(createResult.data);
        return success({
            file: fileDto,
            limitInfo: limitCheck.data,
        });
    }

    /**
     * Dosyayı ID ile getirir ve DTO olarak döner.
     */
    async getFile(fileId: number): Promise<Result<ProcurementFileDto, AppError>> {
        const res = await this.deps.fileService.getFileById(fileId);
        if (!res.success) return failure(res.error);
        return success(ProcurementFileMapper.toDto(res.data));
    }

    /**
     * Dosyanın Liste Ekranı ViewModel'ini üretir (Dosya no, Durum etiketi, Toplam tutar, Oluşturulma tarihi).
     */
    async getFileListItem(fileId: number): Promise<Result<ProcurementFileListItemView, AppError>> {
        const fileRes = await this.getFile(fileId);
        if (!fileRes.success) return failure(fileRes.error);
        return success(ProcurementFileMapper.toListItem(fileRes.data));
    }

    /**
     * Dosyanın Detay Ekranı ViewModel'ini üretir (Dosya bilgileri, Alım türü, Kilit durumu, Düzenleme yetkisi).
     */
    async getFileDetailView(fileId: number): Promise<Result<ProcurementFileDetailView, AppError>> {
        const fileRes = await this.getFile(fileId);
        if (!fileRes.success) return failure(fileRes.error);
        return success(ProcurementFileMapper.toDetailView(fileRes.data));
    }

    /**
     * Dosyayı tamamlar ve kilitler.
     */
    async completeAndLockFile(
        fileId: number,
        reason?: string,
    ): Promise<Result<ProcurementFileDetailView, AppError>> {
        const completeRes = await this.deps.fileService.completeFile(fileId);
        if (!completeRes.success) return failure(completeRes.error);

        if (reason) {
            await this.deps.fileService.lockFile(fileId, reason);
        }

        this.deps.documentContextService?.invalidate(fileId);
        return this.getFileDetailView(fileId);
    }

    async getNextDossierNumber(
        targetYear: number = new Date().getFullYear(),
        existingFiles: readonly CloneDossierSource[] = [],
    ): Promise<Result<string, AppError>> {
        if (!this.deps.cloneDossierUseCase) {
            return failure(
                new AppError({
                    code: "CLONE_USECASE_NOT_CONFIGURED",
                    message: "CloneDossierUseCase DI konteynerinde yapılandırılmamış.",
                }),
            );
        }
        return this.deps.cloneDossierUseCase.getNextTeminNo(targetYear, existingFiles);
    }

    async getDossierCounts(dosyaId: number): Promise<Result<DossierCounts, AppError>> {
        if (!this.deps.cloneDossierUseCase) {
            return failure(
                new AppError({
                    code: "CLONE_USECASE_NOT_CONFIGURED",
                    message: "CloneDossierUseCase DI konteynerinde yapılandırılmamış.",
                }),
            );
        }
        return this.deps.cloneDossierUseCase.getCounts(dosyaId);
    }

    async cloneDossier(
        command: CloneDossierCommand,
    ): Promise<Result<CloneDossierResult, AppError>> {
        if (!this.deps.cloneDossierUseCase) {
            return failure(
                new AppError({
                    code: "CLONE_USECASE_NOT_CONFIGURED",
                    message: "CloneDossierUseCase DI konteynerinde yapılandırılmamış.",
                }),
            );
        }
        const res = await this.deps.cloneDossierUseCase.execute(command);
        if (res.success && res.data.newId) {
            this.deps.documentContextService?.invalidate(res.data.newId);
        }
        return res;
    }

    // ─── 2. MEVZUAT UYUMLULUK & KOMİSYON KURMA (TEBLİĞ 40666) ────────────────

    /**
     * Alım türüne göre mevzuatça zorunlu kabul belgelerini listeler.
     */
    getRequiredAcceptanceDocuments(fileId: number, procurementType: any) {
        return this.deps.complianceService.getRequiredAcceptanceDocuments(procurementType);
    }

    /**
     * Rol izolasyonu (Separation of Duties) denetimi yaparak komisyon atamalarını doğrular.
     */
    validateCommissionRoles(params: {
        spendingAuthorizerId?: number;
        realizationOfficerId?: number;
        pfaMembers: Array<{ id: number; name?: string }>;
        acceptanceMembers: Array<{ id: number; name?: string; isChairman?: boolean }>;
    }) {
        return this.deps.complianceService.validateSeparationOfDuties(params);
    }

    // ─── 3. YAZICI & BASKI SERVİSİ (DB HARİCİ) ──────────────────────────────

    /**
     * İşletim sisteminde tanımlı kullanılabilir yazıcıları listeler.
     */
    async listAvailablePrinters(): Promise<Result<PrinterInfo[], AppError>> {
        return this.deps.printerService.listPrinters();
    }

    /**
     * Varsayılan yazıcıyı döner.
     */
    async getDefaultPrinter(): Promise<Result<PrinterInfo | null, AppError>> {
        return this.deps.printerService.getDefaultPrinter();
    }

    /**
     * Doğrudan temin belgesini seçili yazıcıya veya varsayılan yazıcıya basar.
     */
    async printDocument(
        documentTitle: string,
        htmlContent: string,
        options?: PrintJobOptions,
    ): Promise<Result<PrintJobResult, AppError>> {
        return this.deps.printerService.printDocument(documentTitle, htmlContent, options);
    }

    // ─── 4. EKAP & DIŞA AKTARIM (DB HARİCİ) ──────────────────────────────────

    /**
     * Dosya için EKAP Doğrudan Temin Kayıt Formu (KİK Ek-1) verisini derler.
     */
    async generateEkapForm(
        fileId: number,
        extra?: { winnerSupplierTitle?: string; winnerTaxNumber?: string },
    ): Promise<Result<EkapRecordFormPayload, AppError>> {
        const fileRes = await this.getFile(fileId);
        if (!fileRes.success) return failure(fileRes.error);

        const offersRes = await this.deps.priceResearchService.getOffersByFileId(fileId);
        const offers = offersRes.success ? offersRes.data : [];

        return this.deps.exportService.generateEkapRecordForm({
            fileDto: fileRes.data,
            offers: offers as any,
            winnerSupplierTitle: extra?.winnerSupplierTitle,
            winnerTaxNumber: extra?.winnerTaxNumber,
        });
    }

    /**
     * Belgeyi PDF / DOCX / UDF dışa aktarımı için paketler.
     */
    prepareDocumentExport(
        documentTitle: string,
        htmlContent: string,
        format: "pdf" | "docx" | "udf" | "html" = "pdf",
    ) {
        return this.deps.exportService.prepareExportPayload(documentTitle, htmlContent, format);
    }

    // ─── 5. DOSYA-FİRMA İLİŞKİLERİ & FİRMA HAVUZU (ADIM 4) ──────────────────

    private requireDossierFirmService(): DossierFirmService {
        if (!this.deps.dossierFirmService) {
            throw new AppError({
                code: "DOSSIER_FIRM_SERVICE_NOT_CONFIGURED",
                message: "DossierFirmService konteynere kayıtlı değil.",
            });
        }
        return this.deps.dossierFirmService;
    }

    async listPoolFirms(): Promise<Result<PoolFirmRecord[], AppError>> {
        return this.requireDossierFirmService().listPoolFirms();
    }

    async listDossierFirms(dosyaId: number): Promise<Result<DossierFirmRecord[], AppError>> {
        return this.requireDossierFirmService().listDossierFirms(dosyaId);
    }

    private invalidateIfSuccess<T>(res: Result<T, AppError>, dosyaId?: number | null): Result<T, AppError> {
        if (res.success) {
            this.deps.documentContextService?.invalidate(
                dosyaId && dosyaId > 0 ? dosyaId : undefined,
            );
        }
        return res;
    }

    async invitePoolFirms(
        dosyaId: number,
        firmaIds: number[],
    ): Promise<Result<InviteFirmsResult, AppError>> {
        const res = await this.requireDossierFirmService().invitePoolFirms(dosyaId, firmaIds);
        return this.invalidateIfSuccess(res, dosyaId);
    }

    async createAndInviteFirm(
        dosyaId: number | null,
        input: CreatePoolFirmInput,
    ): Promise<Result<CreateAndInviteFirmResult, AppError>> {
        const res = await this.requireDossierFirmService().createAndInviteFirm(dosyaId, input);
        return this.invalidateIfSuccess(res, dosyaId);
    }

    async updateDossierFirm(
        dosyaId: number,
        teminFirmaId: number,
        patch: UpdateDossierFirmInput,
    ): Promise<Result<DossierFirmRecord, AppError>> {
        const res = await this.requireDossierFirmService().updateDossierFirm(
            dosyaId,
            teminFirmaId,
            patch,
        );
        return this.invalidateIfSuccess(res, dosyaId);
    }

    async removeDossierFirm(
        dosyaId: number,
        teminFirmaId: number,
    ): Promise<Result<RemoveDossierFirmResult, AppError>> {
        const res = await this.requireDossierFirmService().removeDossierFirm(
            dosyaId,
            teminFirmaId,
        );
        return this.invalidateIfSuccess(res, dosyaId);
    }

    // ─── 6. DOSYA İHTİYAÇ KALEMLERİ (P2.2-B MAIN DI / IPC) ───────────────────

    private requireDossierItemService(): DossierItemService {
        if (!this.deps.dossierItemService) {
            throw new AppError({
                code: "DOSSIER_ITEM_SERVICE_NOT_CONFIGURED",
                message: "DossierItemService konteynere kayıtlı değil.",
            });
        }
        return this.deps.dossierItemService;
    }

    async fetchDossierItemBundle(dosyaId: number): Promise<Result<DossierItemBundle, AppError>> {
        return this.requireDossierItemService().fetchBundleResult(dosyaId);
    }

    async insertDossierItem(input: InsertDossierItemInput): Promise<Result<boolean, AppError>> {
        const res = await this.requireDossierItemService().insertItemResult(input);
        return this.invalidateIfSuccess(res, input?.dosyaId);
    }

    async updateDossierItem(
        dosyaId: number,
        itemId: number,
        patch: UpdateDossierItemInput,
    ): Promise<Result<boolean, AppError>> {
        const res = await this.requireDossierItemService().updateItemResult(dosyaId, itemId, patch);
        return this.invalidateIfSuccess(res, dosyaId);
    }

    async deleteDossierItem(
        dosyaId: number,
        itemId: number,
    ): Promise<Result<boolean, AppError>> {
        const res = await this.requireDossierItemService().deleteItemResult(dosyaId, itemId);
        return this.invalidateIfSuccess(res, dosyaId);
    }

    async reorderDossierItems(
        dosyaId: number,
        orderedIds: number[],
    ): Promise<Result<boolean, AppError>> {
        const res = await this.requireDossierItemService().reorderItemsResult(dosyaId, orderedIds);
        return this.invalidateIfSuccess(res, dosyaId);
    }

    async batchInsertDossierItems(
        validRows: BatchInsertDossierRow[],
        commonData: BatchInsertCommonData,
        dosyaId: number | null,
        autoAddToLibrary: boolean,
    ): Promise<Result<boolean, AppError>> {
        const res = await this.requireDossierItemService().batchInsertItemsResult(
            validRows,
            commonData,
            dosyaId,
            autoAddToLibrary,
        );
        return this.invalidateIfSuccess(res, dosyaId);
    }

    async duplicateDossierItems(
        dosyaId: number,
        selectedItems: any[],
    ): Promise<Result<boolean, AppError>> {
        const res = await this.requireDossierItemService().duplicateItemsResult(
            dosyaId,
            selectedItems,
        );
        return this.invalidateIfSuccess(res, dosyaId);
    }

    async syncAllDossierItemsToLibrary(): Promise<Result<number, AppError>> {
        const res = await this.requireDossierItemService().syncAllDossierItemsToLibraryResult();
        return this.invalidateIfSuccess(res, undefined);
    }

    // ─── 7. KANONİK DOSYA CRUD & MERKEZİ DOCUMENT CONTEXT (P2.2-C) ───────────

    async listFiles(
        filter?: ListProcurementFilesFilter,
    ): Promise<Result<ProcurementFileDto[], AppError>> {
        const res = await this.deps.fileService.listFiles(filter);
        if (!res.success) return failure(res.error);
        return success(res.data.map((f) => ProcurementFileMapper.toDto(f)));
    }

    async createFile(
        dto: CreateProcurementFileDto,
    ): Promise<Result<ProcurementFileDto, AppError>> {
        const res = await this.deps.fileService.createFile(dto);
        if (!res.success) return failure(res.error);
        return success(ProcurementFileMapper.toDto(res.data));
    }

    async updateFile(
        fileId: number,
        dto: UpdateProcurementFileDto,
    ): Promise<Result<ProcurementFileDto, AppError>> {
        const res = await this.deps.fileService.updateFile(fileId, dto);
        if (!res.success) return failure(res.error);
        this.deps.documentContextService?.invalidate(fileId);
        return success(ProcurementFileMapper.toDto(res.data));
    }

    async deleteFile(fileId: number): Promise<Result<void, AppError>> {
        const res = await this.deps.fileService.deleteFile(fileId);
        if (!res.success) return failure(res.error);
        this.deps.documentContextService?.invalidate(fileId);
        return success(undefined);
    }

    async hardDeleteFile(fileId: number): Promise<Result<void, AppError>> {
        const res = await this.deps.fileService.hardDeleteFile(fileId);
        if (!res.success) return failure(res.error);
        this.deps.documentContextService?.invalidate(fileId);
        return success(undefined);
    }

    async bulkDeleteFiles(fileIds: number[]): Promise<Result<void, AppError>> {
        const res = await this.deps.fileService.bulkDeleteFiles(fileIds);
        if (!res.success) return failure(res.error);
        fileIds.forEach((id) => this.deps.documentContextService?.invalidate(id));
        return success(undefined);
    }

    async bulkHardDeleteFiles(fileIds: number[]): Promise<Result<void, AppError>> {
        const res = await this.deps.fileService.bulkHardDeleteFiles(fileIds);
        if (!res.success) return failure(res.error);
        fileIds.forEach((id) => this.deps.documentContextService?.invalidate(id));
        return success(undefined);
    }

    async openFileById(
        fileId: number,
    ): Promise<Result<{ file: ProcurementFileDto; detail: ProcurementFileDetailView }, AppError>> {
        const res = await this.deps.fileService.openFile(fileId);
        if (!res.success) return failure(res.error);
        const fileDto = ProcurementFileMapper.toDto(res.data);
        return success({
            file: fileDto,
            detail: ProcurementFileMapper.toDetailView(fileDto),
        });
    }

    async getDocumentContext(
        dossierId: number,
        options?: GetDocumentContextOptions,
    ): Promise<Result<DossierDocumentContext, AppError>> {
        if (!this.deps.documentContextService) {
            return failure(
                new AppError({
                    code: "DOCUMENT_CONTEXT_SERVICE_NOT_CONFIGURED",
                    message: "DocumentContextService konteynere kayıtlı değil.",
                }),
            );
        }
        return this.deps.documentContextService.getDocumentContext(dossierId, options);
    }

    invalidateDocumentContext(dossierId?: number): void {
        this.deps.documentContextService?.invalidate(dossierId);
    }

    // ─── 8. BELGE ŞABLON PAKET & SÜRÜM YÖNETİMİ (İNDİR / KUR / AÇ) ────────

    private requireTemplateManager(): DocumentTemplateManagerService {
        if (!this.deps.templateManager) {
            throw new AppError({
                code: "TEMPLATE_MANAGER_NOT_CONFIGURED",
                message: "DocumentTemplateManagerService konteynere kayıtlı değil.",
            });
        }
        return this.deps.templateManager;
    }

    async openTemplateDocument(
        belgeId: string | number,
        options?: OpenDocumentOptions,
    ): Promise<Result<OpenedDocumentResult, AppError>> {
        try {
            return await this.requireTemplateManager().open(belgeId, options);
        } catch (error) {
            return failure(
                error instanceof AppError
                    ? error
                    : new AppError({
                          code: "TEMPLATE_MANAGER_NOT_CONFIGURED",
                          message: error instanceof Error ? error.message : String(error),
                      }),
            );
        }
    }

    async listAvailableTemplates(filter?: {
        query?: string;
        category?: string;
    }): Promise<Result<CatalogTemplateSummary[], AppError>> {
        try {
            return await this.requireTemplateManager().listAvailable(filter);
        } catch (error) {
            return failure(
                error instanceof AppError
                    ? error
                    : new AppError({
                          code: "TEMPLATE_MANAGER_NOT_CONFIGURED",
                          message: error instanceof Error ? error.message : String(error),
                      }),
            );
        }
    }

    async downloadAndInstallTemplate(
        templateId: string,
        version?: number,
        options?: { activate?: boolean },
    ): Promise<Result<InstalledTemplateVersion, AppError>> {
        try {
            return await this.requireTemplateManager().downloadAndInstall(templateId, version, options);
        } catch (error) {
            return failure(
                error instanceof AppError
                    ? error
                    : new AppError({
                          code: "TEMPLATE_MANAGER_NOT_CONFIGURED",
                          message: error instanceof Error ? error.message : String(error),
                      }),
            );
        }
    }

    async installTemplatePackage(
        pkg: TemplatePackagePayload,
        options?: { activate?: boolean; sourceOrigin?: "local" | "catalog" | "custom" },
    ): Promise<Result<InstalledTemplateVersion, AppError>> {
        try {
            return await this.requireTemplateManager().install(pkg, options);
        } catch (error) {
            return failure(
                error instanceof AppError
                    ? error
                    : new AppError({
                          code: "TEMPLATE_MANAGER_NOT_CONFIGURED",
                          message: error instanceof Error ? error.message : String(error),
                      }),
            );
        }
    }

    async uninstallTemplatePackage(
        templateId: string,
        version?: number,
    ): Promise<Result<{ removed: boolean; templateId: string; version?: number }, AppError>> {
        try {
            return await this.requireTemplateManager().uninstall(templateId, version);
        } catch (error) {
            return failure(
                error instanceof AppError
                    ? error
                    : new AppError({
                          code: "TEMPLATE_MANAGER_NOT_CONFIGURED",
                          message: error instanceof Error ? error.message : String(error),
                      }),
            );
        }
    }

    async listInstalledTemplates(): Promise<Result<InstalledTemplateVersion[], AppError>> {
        try {
            return await this.requireTemplateManager().listInstalled();
        } catch (error) {
            return failure(
                error instanceof AppError
                    ? error
                    : new AppError({
                          code: "TEMPLATE_MANAGER_NOT_CONFIGURED",
                          message: error instanceof Error ? error.message : String(error),
                      }),
            );
        }
    }

    async activateTemplateVersion(
        templateId: string,
        version: number,
    ): Promise<Result<InstalledTemplateVersion, AppError>> {
        try {
            return await this.requireTemplateManager().activateVersion(templateId, version);
        } catch (error) {
            return failure(
                error instanceof AppError
                    ? error
                    : new AppError({
                          code: "TEMPLATE_MANAGER_NOT_CONFIGURED",
                          message: error instanceof Error ? error.message : String(error),
                      }),
            );
        }
    }
}
