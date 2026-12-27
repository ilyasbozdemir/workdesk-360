import {
    AppError,
    failure,
    NotFoundError,
    type Result,
    success,
} from "@worksuite-360/core";
import { ProcurementFile } from "../../domain/procurement-file/ProcurementFile";
import type { IProcurementFileRepository } from "../contracts/IProcurementFileRepository";
import type {
    CreateProcurementFileDto,
    ListProcurementFilesFilter,
    UpdateProcurementFileDto,
} from "../dto/procurement-file/ProcurementFileDto";

const EXTRA_WRITE_FIELD_KEYS = [
    "description",
    "openingDate",
    "workDefinition",
    "additionalHeaderLine",
    "placeOfNeed",
    "eBudget",
    "functionalCode",
    "accountingUnit",
    "spendingUnit",
    "financingCode",
    "economicCode",
    "tenderType",
    "tenderMethod",
    "hasSubcontractor",
    "allowsPartialOffers",
    "investmentProjectNumber",
    "projectId",
    "projectName",
    "tags",
    "hasAdvancePayment",
    "isMultiYear",
    "requiresContract",
    "commissionSeedStatus",
    "workDescriptionItems",
    "estimatedCostCalculation",
    "estimatedCostIncludesVat",
    "vatRate",
    "calculationBasis",
    "commissionOpinion",
    "isMedicalDeviceProcurement",
    "contactPersonId",
    "offerDeadline",
    "deliveryDate",
    "deliveryDays",
    "budgetCode",
    "procurementDate",
    "winningCompanyId",
    "approvingPersonnelId",
    "preparingPersonnelId",
    "requestingPersonnelId",
    "presentingPersonnelId",
    "stageId",
    "legislationId",
    "processTemplateId",
    "notes",
    "repetitionNumber",
    "ekapNumber",
    "isEkapSent",
    "orderedDocuments",
    "starredDocuments",
    "skippedDocuments",
    "source",
    "transferGroupId",
    "sourceRecordId",
    "isLocked",
    "lockReason",
    "presentedAuthority",
] as const;

function pickDefinedExtraFields(dto: Record<string, unknown>): Record<string, unknown> {
    const out: Record<string, unknown> = {};
    for (const key of EXTRA_WRITE_FIELD_KEYS) {
        if (key in dto && dto[key] !== undefined) {
            out[key] = dto[key];
        }
    }
    return out;
}

export class ProcurementFileService {
    constructor(private readonly repo: IProcurementFileRepository) {}

    async createFile(
        dto: CreateProcurementFileDto,
    ): Promise<Result<ProcurementFile, AppError>> {
        if (!dto?.subject || !dto.subject.trim()) {
            return failure(
                new AppError({
                    code: "VALIDATION_ERROR",
                    message: "Dosya konusu (subject) boş bırakılamaz.",
                }),
            );
        }
        if (dto.estimatedCost !== undefined && (!Number.isFinite(dto.estimatedCost) || dto.estimatedCost < 0)) {
            return failure(
                new AppError({
                    code: "VALIDATION_ERROR",
                    message: "Yaklaşık maliyet negatif veya geçersiz olamaz.",
                }),
            );
        }
        try {
            const nextId = Date.now(); // auto-increment handled by persistence
            const file = new ProcurementFile({
                id: nextId,
                subject: dto.subject.trim(),
                procurementType: dto.procurementType || "mal",
                procurementNumber: dto.procurementNumber,
                documentNumber: dto.documentNumber,
                budgetYear: dto.budgetYear,
                budgetType: dto.budgetType,
                unitId: dto.unitId,
                unitName: dto.unitName,
                contractType: dto.contractType,
                estimatedCost: dto.estimatedCost ?? 0,
            });

            const extraFields = pickDefinedExtraFields(dto as unknown as Record<string, unknown>);
            if (extraFields.commissionSeedStatus === undefined) {
                extraFields.commissionSeedStatus = 0;
            }
            const createPayload: Record<string, unknown> = {
                ...file,
                id: file.id,
                subject: file.subject,
                procurementType: file.procurementType,
                procurementNumber: file.procurementNumber,
                documentNumber: file.documentNumber,
                budgetYear: file.budgetYear,
                budgetType: file.budgetType,
                unitId: file.unitId,
                unitName: file.unitName,
                contractType: file.contractType,
                estimatedCost: file.estimatedCost,
                status: dto.status ?? file.status,
                deliveryDays: dto.deliveryDays !== undefined ? dto.deliveryDays : file.deliveryDays,
                templatePreferences: dto.templatePreferences,
                resolveNumberCollision: dto.resolveNumberCollision,
                ...extraFields,
            };

            const saved = await this.repo.create(createPayload as any);
            return saved;
        } catch (error) {
            return failure(
                error instanceof AppError ? error : new AppError({
                    code: "PROCUREMENT_FILE_CREATE_ERROR",
                    message: error instanceof Error ? error.message : String(error),
                }),
            );
        }
    }

    async getFileById(id: number): Promise<Result<ProcurementFile, AppError>> {
        if (!Number.isInteger(id) || id <= 0) {
            return failure(
                new AppError({
                    code: "VALIDATION_ERROR",
                    message: "Geçerli bir dosya kimliği (id > 0) gereklidir.",
                }),
            );
        }
        return this.repo.getById(id);
    }

    async listFiles(
        filter?: ListProcurementFilesFilter,
    ): Promise<Result<ProcurementFile[], AppError>> {
        try {
            if (filter?.procurementNumber?.trim()) {
                const found = await this.repo.findByNumber(filter.procurementNumber.trim());
                return success(found ? [found] : []);
            }
            if (filter?.year && Number.isInteger(filter.year)) {
                const byYear = await this.repo.findByYear(filter.year);
                return success(byYear);
            }
            if (filter?.activeOnly) {
                const active = await this.repo.findActiveFiles();
                return success(active);
            }
            if (filter?.includeDeleted && this.repo.findAll) {
                const all = await this.repo.findAll({ includeDeleted: true });
                return success(all);
            }
            return this.repo.getAll();
        } catch (error) {
            return failure(
                error instanceof AppError
                    ? error
                    : new AppError({
                          code: "PROCUREMENT_FILE_LIST_ERROR",
                          message: error instanceof Error ? error.message : String(error),
                      }),
            );
        }
    }

    async openFile(id: number): Promise<Result<ProcurementFile, AppError>> {
        return this.getFileById(id);
    }

    async updateFile(
        id: number,
        dto: UpdateProcurementFileDto,
    ): Promise<Result<ProcurementFile, AppError>> {
        if (!Number.isInteger(id) || id <= 0) {
            return failure(
                new AppError({
                    code: "VALIDATION_ERROR",
                    message: "Geçerli bir dosya kimliği (id > 0) gereklidir.",
                }),
            );
        }
        if (dto.subject !== undefined && !dto.subject.trim()) {
            return failure(
                new AppError({
                    code: "VALIDATION_ERROR",
                    message: "Dosya konusu boş bırakılamaz.",
                }),
            );
        }
        if (dto.estimatedCost !== undefined && (!Number.isFinite(dto.estimatedCost) || dto.estimatedCost < 0)) {
            return failure(
                new AppError({
                    code: "VALIDATION_ERROR",
                    message: "Yaklaşık maliyet negatif veya geçersiz olamaz.",
                }),
            );
        }

        const existing = await this.repo.getById(id);
        if (!existing.success) return existing;

        try {
            const file = existing.data;
            if (dto.subject) file.changeSubject(dto.subject.trim());
            if (
                dto.unitId !== undefined ||
                dto.unitName !== undefined ||
                dto.presentedAuthority !== undefined
            ) {
                file.updateAdministrativeInfo({
                    unitId: dto.unitId,
                    unitName: dto.unitName,
                    presentedAuthority: dto.presentedAuthority,
                });
            }
            if (dto.budgetCode) {
                file.updateFinancialCodes({ budgetCode: dto.budgetCode });
            }
            if (dto.estimatedCost !== undefined) {
                file.updateEstimatedCost(dto.estimatedCost);
            }
            if (dto.deliveryDays !== undefined) {
                file.updateDates({ deliveryDays: dto.deliveryDays });
            }

            const mergedTemplatePrefs =
                dto.templatePreferencesPatch !== undefined
                    ? {
                          ...(file.templatePreferences || {}),
                          ...dto.templatePreferencesPatch,
                      }
                    : dto.templatePreferences;

            const extraFields = pickDefinedExtraFields(dto as unknown as Record<string, unknown>);

            const patchPayload: Record<string, unknown> = {
                subject: file.subject,
                description:
                    dto.description === null
                        ? null
                        : dto.description !== undefined
                          ? dto.description
                          : file.description,
                procurementNumber: dto.procurementNumber ?? file.procurementNumber,
                documentNumber: dto.documentNumber ?? file.documentNumber,
                procurementType: dto.procurementType ?? file.procurementType,
                budgetYear: dto.budgetYear ?? file.budgetYear,
                budgetType: dto.budgetType ?? file.budgetType,
                contractType: dto.contractType ?? file.contractType,
                unitId: dto.unitId !== undefined ? dto.unitId : file.unitId,
                unitName: dto.unitName !== undefined ? dto.unitName : file.unitName,
                estimatedCost: file.estimatedCost,
                deliveryDays: dto.deliveryDays !== undefined ? dto.deliveryDays : file.deliveryDays,
                presentedAuthority:
                    dto.presentedAuthority !== undefined
                        ? dto.presentedAuthority
                        : file.presentedAuthority,
                status: dto.status ?? file.status,
                isLocked: dto.isLocked ?? file.isLocked,
                lockReason: dto.lockReason !== undefined ? dto.lockReason : file.lockReason,
                ...(dto.estimatedCostDate !== undefined ? { estimatedCostDate: dto.estimatedCostDate } : {}),
                ...(dto.priceResearchApprovalStatus !== undefined
                    ? { priceResearchApprovalStatus: dto.priceResearchApprovalStatus }
                    : {}),
                ...(dto.priceResearchApprovalDate !== undefined
                    ? { priceResearchApprovalDate: dto.priceResearchApprovalDate }
                    : {}),
                ...(dto.archiveChecklist !== undefined ? { archiveChecklist: dto.archiveChecklist } : {}),
                ...(dto.archiveLocation !== undefined ? { archiveLocation: dto.archiveLocation } : {}),
                ...(dto.archiveFolderNo !== undefined ? { archiveFolderNo: dto.archiveFolderNo } : {}),
                ...(dto.archiveShelfNo !== undefined ? { archiveShelfNo: dto.archiveShelfNo } : {}),
                ...(dto.isClosed !== undefined ? { isClosed: dto.isClosed } : {}),
                ...(mergedTemplatePrefs !== undefined ? { templatePreferences: mergedTemplatePrefs } : {}),
                ...extraFields,
            };

            return this.repo.update(id, patchPayload as any);
        } catch (error) {
            return failure(
                error instanceof AppError ? error : new AppError({
                    code: "PROCUREMENT_FILE_UPDATE_ERROR",
                    message: error instanceof Error ? error.message : String(error),
                }),
            );
        }
    }

    async completeFile(id: number): Promise<Result<void, AppError>> {
        const existing = await this.repo.getById(id);
        if (!existing.success) return failure(existing.error);

        try {
            existing.data.complete();
            await this.repo.update(id, existing.data);
            return success(undefined);
        } catch (error) {
            return failure(
                error instanceof AppError ? error : new AppError({
                    code: "PROCUREMENT_FILE_COMPLETE_ERROR",
                    message: error instanceof Error ? error.message : String(error),
                }),
            );
        }
    }

    async lockFile(id: number, reason?: string): Promise<Result<void, AppError>> {
        const existing = await this.repo.getById(id);
        if (!existing.success) return failure(existing.error);

        try {
            existing.data.lock(reason);
            await this.repo.update(id, existing.data);
            return success(undefined);
        } catch (error) {
            return failure(
                error instanceof AppError ? error : new AppError({
                    code: "PROCUREMENT_FILE_LOCK_ERROR",
                    message: error instanceof Error ? error.message : String(error),
                }),
            );
        }
    }

    async deleteFile(id: number): Promise<Result<void, AppError>> {
        if (!Number.isInteger(id) || id <= 0) {
            return failure(
                new AppError({
                    code: "VALIDATION_ERROR",
                    message: "Geçerli bir dosya kimliği (id > 0) gereklidir.",
                }),
            );
        }
        return this.repo.delete(id);
    }

    async hardDeleteFile(id: number): Promise<Result<void, AppError>> {
        if (!Number.isInteger(id) || id <= 0) {
            return failure(
                new AppError({
                    code: "VALIDATION_ERROR",
                    message: "Geçerli bir dosya kimliği (id > 0) gereklidir.",
                }),
            );
        }
        if (!this.repo.hardDelete) {
            return failure(
                new AppError({
                    code: "NOT_SUPPORTED",
                    message: "Kalıcı silme işlemi bu repository tarafından desteklenmiyor.",
                }),
            );
        }
        return this.repo.hardDelete(id);
    }

    async bulkDeleteFiles(ids: number[]): Promise<Result<void, AppError>> {
        const validIds = Array.from(new Set(ids.filter((id) => Number.isInteger(id) && id > 0)));
        if (validIds.length === 0) return success(undefined);
        if (this.repo.bulkDelete) {
            return this.repo.bulkDelete(validIds);
        }
        for (const id of validIds) {
            const res = await this.repo.delete(id);
            if (!res.success) return res;
        }
        return success(undefined);
    }

    async bulkHardDeleteFiles(ids: number[]): Promise<Result<void, AppError>> {
        const validIds = Array.from(new Set(ids.filter((id) => Number.isInteger(id) && id > 0)));
        if (validIds.length === 0) return success(undefined);
        if (this.repo.bulkHardDelete) {
            return this.repo.bulkHardDelete(validIds);
        }
        if (!this.repo.hardDelete) {
            return failure(
                new AppError({
                    code: "NOT_SUPPORTED",
                    message: "Toplu kalıcı silme işlemi bu repository tarafından desteklenmiyor.",
                }),
            );
        }
        for (const id of validIds) {
            const res = await this.repo.hardDelete(id);
            if (!res.success) return res;
        }
        return success(undefined);
    }
}
