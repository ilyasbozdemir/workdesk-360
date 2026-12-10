import {
    AppError,
    failure,
    NotFoundError,
    type Result,
    success,
    ValidationError,
} from "@worksuite-360/core";
import type {
    CreateAndInviteFirmResult,
    CreatePoolFirmInput,
    DossierFirmRecord,
    IDossierFirmRepository,
    InviteFirmsResult,
    PoolFirmRecord,
    RemoveDossierFirmResult,
    UpdateDossierFirmInput,
} from "../contracts/IDossierFirmRepository";

/**
 * Doğrudan Temin Dosya-Firma Uygulama Servisi (Application Service).
 *
 * `useIstekliFirmalarLogic` ve `usePiyasaFiyatData` arasındaki mükerrer firma CRUD
 * işlemlerini tek otorite altında toplar:
 * - Firma havuzu ve dosya istekli listesi
 * - Havuzdan tekil/toplu firma daveti (mükerrer korumalı)
 * - Yeni firma oluşturma (VKN / unvan tekilleştirme) ve dosyaya bağlama
 * - Dosya firma bilgisi / yasaklılık durumu / belge güncelleme
 * - Dosyadan firma çıkarma (yalnızca ilgili firmanın tekliflerini silerek diğer
 *   firmaların tekliflerini ve `TANIM_Firma` havuz kaydını atomik olarak koruma)
 */
export class DossierFirmService {
    constructor(private readonly repo: IDossierFirmRepository) {}

    async listPoolFirms(): Promise<Result<PoolFirmRecord[], AppError>> {
        try {
            const firms = await this.repo.listPoolFirms();
            return success(firms);
        } catch (error) {
            return failure(this.toAppError(error, "POOL_FIRMS_LIST_ERROR"));
        }
    }

    async listDossierFirms(
        dosyaId: number,
    ): Promise<Result<DossierFirmRecord[], AppError>> {
        const validation = this.validatePositiveId(dosyaId, "dosyaId");
        if (validation) return failure(validation);

        try {
            const firms = await this.repo.listDossierFirms(dosyaId);
            return success(firms);
        } catch (error) {
            return failure(this.toAppError(error, "DOSSIER_FIRMS_LIST_ERROR"));
        }
    }

    async invitePoolFirms(
        dosyaId: number,
        firmaIds: number[],
    ): Promise<Result<InviteFirmsResult, AppError>> {
        const validation = this.validatePositiveId(dosyaId, "dosyaId");
        if (validation) return failure(validation);

        const uniqueIds = Array.from(
            new Set(firmaIds.filter((id) => Number.isInteger(id) && id > 0)),
        );
        if (uniqueIds.length === 0) {
            return failure(
                new ValidationError(
                    "Davet edilecek en az bir geçerli firma seçilmelidir.",
                ),
            );
        }

        try {
            const existing = await this.repo.listDossierFirms(dosyaId);
            const existingFirmaIds = new Set(existing.map((f) => f.firma_id));

            const toLink: PoolFirmRecord[] = [];
            const skippedFirmaIds: number[] = [];

            for (const firmaId of uniqueIds) {
                if (existingFirmaIds.has(firmaId)) {
                    skippedFirmaIds.push(firmaId);
                    continue;
                }
                const poolFirm = await this.repo.findPoolFirmById(firmaId);
                if (!poolFirm) {
                    skippedFirmaIds.push(firmaId);
                    continue;
                }
                toLink.push(poolFirm);
            }

            const added = await this.repo.linkPoolFirmsToDossier(dosyaId, toLink);
            const firms = await this.repo.listDossierFirms(dosyaId);

            return success({
                added,
                skippedFirmaIds,
                firms,
            });
        } catch (error) {
            return failure(this.toAppError(error, "DOSSIER_FIRMS_INVITE_ERROR"));
        }
    }

    async createAndInviteFirm(
        dosyaId: number | null,
        input: CreatePoolFirmInput,
    ): Promise<Result<CreateAndInviteFirmResult, AppError>> {
        const cleanUnvan = input.unvan?.trim() ?? "";
        if (!cleanUnvan) {
            return failure(new ValidationError("Firma unvanı zorunludur."));
        }

        if (dosyaId !== null) {
            const validation = this.validatePositiveId(dosyaId, "dosyaId");
            if (validation) return failure(validation);
        }

        try {
            let poolFirm = await this.repo.findPoolFirmByTaxNoOrName(
                input.vergi_no,
                cleanUnvan,
            );
            let createdPoolFirm = false;

            if (!poolFirm) {
                poolFirm = await this.repo.createPoolFirm({
                    ...input,
                    unvan: cleanUnvan,
                });
                createdPoolFirm = true;
            }

            let dossierFirm: DossierFirmRecord | null = null;
            let alreadyLinked = false;
            let firms: DossierFirmRecord[] = [];

            if (dosyaId !== null) {
                const existing = await this.repo.listDossierFirms(dosyaId);
                const matched = existing.find(
                    (f) =>
                        f.firma_id === poolFirm!.id ||
                        f.unvan.trim().toLocaleLowerCase("tr-TR") ===
                            cleanUnvan.toLocaleLowerCase("tr-TR"),
                );

                if (matched) {
                    dossierFirm = matched;
                    alreadyLinked = true;
                    firms = existing;
                } else {
                    const linked = await this.repo.linkPoolFirmsToDossier(dosyaId, [
                        poolFirm,
                    ]);
                    dossierFirm = linked[0] ?? null;
                    firms = await this.repo.listDossierFirms(dosyaId);
                }
            }

            return success({
                poolFirm,
                dossierFirm,
                createdPoolFirm,
                alreadyLinked,
                firms,
            });
        } catch (error) {
            return failure(this.toAppError(error, "DOSSIER_FIRM_CREATE_ERROR"));
        }
    }

    async updateDossierFirm(
        dosyaId: number,
        teminFirmaId: number,
        patch: UpdateDossierFirmInput,
    ): Promise<Result<DossierFirmRecord, AppError>> {
        const fileValidation = this.validatePositiveId(dosyaId, "dosyaId");
        if (fileValidation) return failure(fileValidation);

        const firmValidation = this.validatePositiveId(teminFirmaId, "teminFirmaId");
        if (firmValidation) return failure(firmValidation);

        if (patch.unvan !== undefined && !patch.unvan.trim()) {
            return failure(new ValidationError("Firma unvanı boş bırakılamaz."));
        }

        try {
            const existing = await this.repo.findDossierFirmById(dosyaId, teminFirmaId);
            if (!existing) {
                return failure(
                    new NotFoundError({
                        resource: "DossierFirm",
                        resourceId: String(teminFirmaId),
                        message: `Dosyaya bağlı firma kaydı bulunamadı (#${teminFirmaId}).`,
                    }),
                );
            }

            const updated = await this.repo.updateDossierFirm(
                dosyaId,
                teminFirmaId,
                patch,
            );
            if (!updated) {
                return failure(
                    new NotFoundError({
                        resource: "DossierFirm",
                        resourceId: String(teminFirmaId),
                    }),
                );
            }
            return success(updated);
        } catch (error) {
            return failure(this.toAppError(error, "DOSSIER_FIRM_UPDATE_ERROR"));
        }
    }

    async removeDossierFirm(
        dosyaId: number,
        teminFirmaId: number,
    ): Promise<Result<RemoveDossierFirmResult, AppError>> {
        const fileValidation = this.validatePositiveId(dosyaId, "dosyaId");
        if (fileValidation) return failure(fileValidation);

        const firmValidation = this.validatePositiveId(teminFirmaId, "teminFirmaId");
        if (firmValidation) return failure(firmValidation);

        try {
            let targetTeminFirmaId = teminFirmaId;
            let existing = await this.repo.findDossierFirmById(dosyaId, targetTeminFirmaId);
            if (!existing) {
                const dossierFirms = await this.repo.listDossierFirms(dosyaId);
                const byPoolFirm = dossierFirms.find((f) => f.firma_id === teminFirmaId);
                if (byPoolFirm) {
                    existing = byPoolFirm;
                    targetTeminFirmaId = byPoolFirm.temin_firma_id;
                }
            }
            if (!existing) {
                return failure(
                    new NotFoundError({
                        resource: "DossierFirm",
                        resourceId: String(teminFirmaId),
                        message: `Dosyadan çıkarılacak firma kaydı bulunamadı (#${teminFirmaId}).`,
                    }),
                );
            }

            const removed = await this.repo.removeDossierFirm(dosyaId, targetTeminFirmaId);
            const firms = await this.repo.listDossierFirms(dosyaId);

            return success({
                removedTeminFirmaId: targetTeminFirmaId,
                removedFirmaId: removed.removedFirmaId,
                deletedOfferCount: removed.deletedOfferCount,
                winnerCleared: removed.winnerCleared,
                firms,
            });
        } catch (error) {
            return failure(this.toAppError(error, "DOSSIER_FIRM_REMOVE_ERROR"));
        }
    }

    private validatePositiveId(value: number, fieldName: string): ValidationError | null {
        if (!Number.isInteger(value) || value <= 0) {
            return new ValidationError(`Geçersiz ${fieldName} değeri: ${String(value)}`);
        }
        return null;
    }

    private toAppError(error: unknown, fallbackCode: string): AppError {
        if (error instanceof AppError) return error;
        return new AppError({
            code: fallbackCode,
            message: error instanceof Error ? error.message : String(error),
        });
    }
}
