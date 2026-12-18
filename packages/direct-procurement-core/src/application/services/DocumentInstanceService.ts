import {
  AppError,
  failure,
  type Result,
  success,
} from "@worksuite-360/core";
import {
  buildTemplateKeyCandidates,
  type DocumentInstance,
  type DocumentRevisionReason,
  type DocumentRevisionRecord,
  type DocumentScopeInput,
  generateDocumentUuid,
  isDocumentDataLocked,
  normalizeDocumentScope,
  withSyncedCanonicalLock,
} from "../../domain/documents/DocumentInstance";
import type { IDocumentInstanceRepository } from "../contracts/IDocumentInstanceRepository";

export interface DocumentOutputCompilePort {
  compileHtml(params: {
    dossierId: number;
    documentId?: string;
    templateId: string;
    dataOverride?: Record<string, unknown>;
    orientation?: "portrait" | "landscape";
    personelListesi?: unknown[];
    firmaListesi?: unknown[];
    birimListesi?: unknown[];
    firstPageLimit?: number;
    skipProjection?: boolean;
  }): Promise<
    Result<
      {
        documentId?: string;
        templateId: string;
        title: string;
        orientation: "portrait" | "landscape";
        html: string;
      },
      AppError
    >
  >;
}

export interface CreateDocumentInstanceParams {
  dosyaId: number;
  templateKey: string;
  sablonId?: number | null;
  scope?: DocumentScopeInput | null;
  title?: string | null;
  initialData?: Record<string, unknown>;
  sablonVersiyon?: number;
  /** true ise aynı dosya/şablon/kapsam altında bağımsız yeni kopya UUID üretilir */
  allowDuplicateCopy?: boolean;
  createdBy?: number | null;
}

export interface OpenDocumentInstanceParams {
  documentId?: string | null;
  dosyaId?: number;
  templateKey?: string;
  scope?: DocumentScopeInput | null;
  title?: string | null;
  initialData?: Record<string, unknown>;
  createIfMissing?: boolean;
  sablonId?: number | null;
  sablonVersiyon?: number;
  createdBy?: number | null;
}

export interface GetDocumentInstanceParams {
  documentId?: string | null;
  dosyaId?: number;
  templateKey?: string;
  scope?: DocumentScopeInput | null;
}

export interface ListDocumentInstancesParams {
  dosyaId: number;
  templateKey?: string;
  scope?: DocumentScopeInput | null;
  includeCopies?: boolean;
}

export interface UpdateDocumentInstanceParams {
  documentId: string;
  data: Record<string, unknown>;
  expectedVersion?: number;
  sablonVersiyon?: number;
  title?: string | null;
  revisionReason?: DocumentRevisionReason | string | null;
  allowUnlock?: boolean;
  lockAfterSave?: boolean;
  updatedBy?: number | null;
}

export interface PatchDocumentInstanceParams {
  documentId: string;
  patch: Record<string, unknown>;
  removedKeys?: string[];
  expectedVersion?: number;
  title?: string | null;
  revisionReason?: DocumentRevisionReason | string | null;
  updatedBy?: number | null;
}

export interface SaveDocumentInstanceParams {
  documentId?: string | null;
  dosyaId?: number;
  templateKey?: string;
  scope?: DocumentScopeInput | null;
  sablonId?: number | null;
  title?: string | null;
  data: Record<string, unknown>;
  expectedVersion?: number;
  sablonVersiyon?: number;
  allowUnlock?: boolean;
  lockAfterSave?: boolean;
  revisionReason?: DocumentRevisionReason | string | null;
  updatedBy?: number | null;
}

export interface DeleteDocumentInstanceParams {
  documentId?: string | null;
  dosyaId?: number;
  templateKey?: string;
  scope?: DocumentScopeInput | null;
  reason?: string;
  deletedBy?: number | null;
}

export interface ResetDocumentInstanceParams {
  documentId?: string | null;
  dosyaId?: number;
  templateKey?: string;
  scope?: DocumentScopeInput | null;
  resetToData?: Record<string, unknown> | null;
  updatedBy?: number | null;
}

export interface LockUnlockDocumentParams {
  documentId: string;
  expectedVersion?: number;
  reason?: string;
  actorId?: number | null;
}

export interface RefreshDocumentSourcesParams {
  documentId: string;
  freshData: Record<string, unknown>;
  mergeFn?: (
    existing: Record<string, unknown>,
    fresh: Record<string, unknown>,
  ) => Record<string, unknown>;
  expectedVersion?: number;
  updatedBy?: number | null;
}

/**
 * TEMİN 360 Merkezi Belge Yaşam Döngüsü Servisi (Application Service).
 *
 * Kural: "Bir belge = Bir benzersiz documentId = Bir bağımsız JSON kaydı".
 * Tüm yazma, güncelleme, kilit, revizyon ve çıktı koordinasyonu tek bu kapıdan geçer;
 * SQL içermez ve React / Electron UI bağımlılığı taşımaz.
 */
export class DocumentInstanceService {
  constructor(
    private readonly repository: IDocumentInstanceRepository,
    private readonly outputPort?: DocumentOutputCompilePort,
  ) {}

  private extractDossierSyncHeader(
    instance: DocumentInstance,
    data: Record<string, unknown>,
  ): { sunulacakMakam?: string | null } | undefined {
    // Yalnızca genel dosya kapsamlı kurumsal belgeler dossier üst verisini güncelleyebilir;
    // firmaya özel mektup/teklif belgeleri dosya genelindeki makamı kirletmez.
    if (instance.scopeType !== "general") {
      return undefined;
    }
    const makam = data?.sunulacakMakamAdi || data?.sunulacakMakam;
    if (typeof makam === "string" && makam.trim() !== "") {
      return { sunulacakMakam: makam.trim() };
    }
    return undefined;
  }

  async createDocument(
    params: CreateDocumentInstanceParams,
  ): Promise<Result<DocumentInstance, AppError>> {
    try {
      const { dosyaId, templateKey, sablonId = null, initialData = {} } = params;
      if (!dosyaId || dosyaId <= 0) {
        return failure(
          new AppError({
            code: "VALIDATION_ERROR",
            message: "Geçerli bir dosyaId gereklidir.",
          }),
        );
      }
      const { canonicalKey, candidates } = buildTemplateKeyCandidates(templateKey);
      if (!canonicalKey) {
        return failure(
          new AppError({
            code: "VALIDATION_ERROR",
            message: "Geçerli bir sablonKodu/templateKey gereklidir.",
          }),
        );
      }

      const baseScope = normalizeDocumentScope(params.scope);
      const normalizedScope = params.allowDuplicateCopy
        ? {
            scopeType: baseScope.scopeType,
            scopeId: baseScope.scopeId,
            scopeKey: `${baseScope.scopeKey}#copy:${generateDocumentUuid()}`,
          }
        : baseScope;

      if (!params.allowDuplicateCopy) {
        const existing = await this.repository.findByLookup({
          dosyaId,
          sablonKodu: canonicalKey,
          candidateKeys: candidates,
          scopeKey: normalizedScope.scopeKey,
        });
        if (existing) {
          return success(existing);
        }
      }

      const isLocked = isDocumentDataLocked(false, initialData);
      const cleanData: Record<string, unknown> = {
        ...(initialData || {}),
        ...(normalizedScope.scopeType === "firm" && normalizedScope.scopeId
          ? { firmaId: Number(normalizedScope.scopeId) }
          : {}),
      };
      const syncedData = isLocked
        ? withSyncedCanonicalLock(cleanData, true)
        : cleanData;

      const created = await this.repository.create({
        documentId: generateDocumentUuid(),
        dosyaId,
        sablonId,
        sablonKodu: canonicalKey,
        scopeType: normalizedScope.scopeType,
        scopeId: normalizedScope.scopeId,
        scopeKey: normalizedScope.scopeKey,
        title: params.title ?? null,
        data: syncedData,
        sablonVersiyon: params.sablonVersiyon ?? 1,
        isLocked,
        createdBy: params.createdBy ?? null,
        revisionReason: "CREATE",
      });
      return success(created);
    } catch (error) {
      return failure(
        error instanceof AppError
          ? error
          : new AppError({
              code: "DOCUMENT_CREATE_ERROR",
              message: error instanceof Error ? error.message : String(error),
            }),
      );
    }
  }

  private matchesRequestedIdentity(
    record: DocumentInstance,
    params: { dosyaId?: number; templateKey?: string },
  ): boolean {
    if (params.dosyaId && record.dosyaId !== params.dosyaId) {
      return false;
    }
    if (params.templateKey) {
      const { candidates } = buildTemplateKeyCandidates(params.templateKey);
      if (candidates.length > 0 && !candidates.includes(record.sablonKodu)) {
        return false;
      }
    }
    return true;
  }

  async openDocument(
    params: OpenDocumentInstanceParams,
  ): Promise<Result<DocumentInstance | null, AppError>> {
    try {
      if (params.documentId) {
        const foundById = await this.repository.findByDocumentId(
          String(params.documentId),
        );
        if (foundById && this.matchesRequestedIdentity(foundById, params)) {
          return success(foundById);
        }
        if (!params.dosyaId || !params.templateKey) {
          return failure(
            new AppError({
              code: "DOCUMENT_NOT_FOUND",
              message: `Belge bulunamadı (documentId: ${params.documentId}).`,
            }),
          );
        }
      }

      if (!params.dosyaId || !params.templateKey) {
        return failure(
          new AppError({
            code: "VALIDATION_ERROR",
            message: "documentId veya (dosyaId, templateKey) gereklidir.",
          }),
        );
      }

      const normalizedScope = normalizeDocumentScope(params.scope);
      const { canonicalKey, candidates } = buildTemplateKeyCandidates(
        params.templateKey,
      );
      const existing = await this.repository.findByLookup({
        dosyaId: params.dosyaId,
        sablonKodu: canonicalKey,
        candidateKeys: candidates,
        scopeKey: normalizedScope.scopeKey,
      });

      if (existing) {
        return success(existing);
      }

      if (params.createIfMissing === false) {
        return success(null);
      }

      return await this.createDocument({
        dosyaId: params.dosyaId,
        templateKey: canonicalKey,
        sablonId: params.sablonId ?? null,
        scope: normalizedScope,
        title: params.title ?? null,
        initialData: params.initialData ?? {},
        sablonVersiyon: params.sablonVersiyon ?? 1,
        createdBy: params.createdBy ?? null,
      });
    } catch (error) {
      return failure(
        error instanceof AppError
          ? error
          : new AppError({
              code: "DOCUMENT_OPEN_ERROR",
              message: error instanceof Error ? error.message : String(error),
            }),
      );
    }
  }

  async getDocument(
    params: GetDocumentInstanceParams,
  ): Promise<Result<DocumentInstance | null, AppError>> {
    try {
      if (params.documentId) {
        const found = await this.repository.findByDocumentId(
          String(params.documentId),
        );
        if (found && this.matchesRequestedIdentity(found, params)) {
          return success(found);
        }
        if (!params.dosyaId || !params.templateKey) {
          return success(found && this.matchesRequestedIdentity(found, params) ? found : null);
        }
      }
      if (!params.dosyaId || !params.templateKey) {
        return failure(
          new AppError({
            code: "VALIDATION_ERROR",
            message: "documentId veya (dosyaId, templateKey) gereklidir.",
          }),
        );
      }
      const normalizedScope = normalizeDocumentScope(params.scope);
      const { canonicalKey, candidates } = buildTemplateKeyCandidates(
        params.templateKey,
      );
      const found = await this.repository.findByLookup({
        dosyaId: params.dosyaId,
        sablonKodu: canonicalKey,
        candidateKeys: candidates,
        scopeKey: normalizedScope.scopeKey,
      });
      return success(found);
    } catch (error) {
      return failure(
        error instanceof AppError
          ? error
          : new AppError({
              code: "DOCUMENT_READ_ERROR",
              message: error instanceof Error ? error.message : String(error),
            }),
      );
    }
  }

  async listDocuments(
    params: ListDocumentInstancesParams,
  ): Promise<Result<DocumentInstance[], AppError>> {
    try {
      if (!params.dosyaId || params.dosyaId <= 0) {
        return failure(
          new AppError({
            code: "VALIDATION_ERROR",
            message: "Geçerli bir dosyaId gereklidir.",
          }),
        );
      }
      const templateMeta = params.templateKey
        ? buildTemplateKeyCandidates(params.templateKey)
        : undefined;
      const scopeMeta = params.scope
        ? normalizeDocumentScope(params.scope)
        : undefined;
      const rows = await this.repository.listByDosyaId(params.dosyaId, {
        sablonKodu: templateMeta?.canonicalKey,
        candidateKeys: templateMeta?.candidates,
        scopeType: scopeMeta?.scopeType,
        scopeId: scopeMeta?.scopeId ?? undefined,
        includeCopies: params.includeCopies ?? true,
      });
      return success(rows);
    } catch (error) {
      return failure(
        error instanceof AppError
          ? error
          : new AppError({
              code: "DOCUMENT_LIST_ERROR",
              message: error instanceof Error ? error.message : String(error),
            }),
      );
    }
  }

  async updateDocument(
    params: UpdateDocumentInstanceParams,
  ): Promise<Result<DocumentInstance, AppError>> {
    try {
      const existing = await this.repository.findByDocumentId(params.documentId);
      if (!existing) {
        return failure(
          new AppError({
            code: "DOCUMENT_NOT_FOUND",
            message: `Belge bulunamadı (documentId: ${params.documentId}).`,
          }),
        );
      }

      const currentlyLocked = isDocumentDataLocked(
        existing.isLocked,
        existing.data,
      );
      const wantsUnlock =
        params.allowUnlock === true &&
        (params.data?.snapshot as { locked?: boolean } | undefined)?.locked ===
          false;

      if (currentlyLocked && !wantsUnlock) {
        return failure(
          new AppError({
            code: "DOCUMENT_LOCKED",
            message: "Kilitli (onaylı) belge üzerinde değişiklik yapılamaz.",
          }),
        );
      }

      const nextLocked = wantsUnlock
        ? false
        : Boolean(
            params.lockAfterSave ||
              isDocumentDataLocked(false, params.data),
          );
      const syncedData = withSyncedCanonicalLock(params.data, nextLocked);

      const outcome = await this.repository.saveWithVersion({
        documentId: existing.documentId,
        dosyaId: existing.dosyaId,
        sablonKodu: existing.sablonKodu,
        sablonId: existing.sablonId,
        title: params.title !== undefined ? params.title : existing.title,
        data: syncedData,
        expectedVersion: params.expectedVersion ?? existing.version,
        sablonVersiyon: params.sablonVersiyon ?? existing.sablonVersiyon,
        isLocked: nextLocked,
        allowUnlock: wantsUnlock,
        updatedBy: params.updatedBy ?? null,
        revisionReason:
          params.revisionReason === undefined
            ? "MANUAL_SAVE"
            : params.revisionReason,
        syncDossierHeader: this.extractDossierSyncHeader(existing, syncedData),
      });

      if (outcome.status === "not_found") {
        return failure(
          new AppError({
            code: "DOCUMENT_NOT_FOUND",
            message: `Belge bulunamadı (documentId: ${params.documentId}).`,
          }),
        );
      }
      if (outcome.status === "locked") {
        return failure(
          new AppError({
            code: "DOCUMENT_LOCKED",
            message: "Kilitli (onaylı) belge üzerinde değişiklik yapılamaz.",
          }),
        );
      }
      if (outcome.status === "conflict") {
        return failure(
          new AppError({
            code: "DOCUMENT_VERSION_CONFLICT",
            message:
              "Belge başka bir işlem tarafından güncellenmiş (sürüm çakışması).",
            details: {
              documentId: existing.documentId,
              expectedVersion: outcome.expectedVersion,
              actualVersion: outcome.actualVersion,
              serverRecord: outcome.serverRecord,
            },
          }),
        );
      }

      return success(outcome.record);
    } catch (error) {
      return failure(
        error instanceof AppError
          ? error
          : new AppError({
              code: "DOCUMENT_UPDATE_ERROR",
              message: error instanceof Error ? error.message : String(error),
            }),
      );
    }
  }

  async patchDocument(
    params: PatchDocumentInstanceParams,
  ): Promise<Result<DocumentInstance, AppError>> {
    try {
      const existing = await this.repository.findByDocumentId(params.documentId);
      if (!existing) {
        return failure(
          new AppError({
            code: "DOCUMENT_NOT_FOUND",
            message: `Güncellenecek belge bulunamadı (documentId: ${params.documentId}).`,
          }),
        );
      }

      if (isDocumentDataLocked(existing.isLocked, existing.data)) {
        return failure(
          new AppError({
            code: "DOCUMENT_LOCKED",
            message: "Kilitli (onaylı) belge yamalanamaz.",
          }),
        );
      }

      // Koruma: Kilitli olmasa bile sıradan patch çağrısı snapshot.locked'ı true→false yapamaz
      const nextData: Record<string, unknown> = {
        ...existing.data,
        ...(params.patch || {}),
      };
      if (Array.isArray(params.removedKeys)) {
        for (const key of params.removedKeys) {
          if (key && key !== "snapshot" && key !== "documentId") {
            delete nextData[key];
          }
        }
      }
      if (existing.data?.snapshot !== undefined) {
        nextData.snapshot = existing.data.snapshot;
      }

      return await this.updateDocument({
        documentId: existing.documentId,
        data: nextData,
        expectedVersion: params.expectedVersion ?? existing.version,
        title: params.title,
        revisionReason:
          params.revisionReason === undefined
            ? "AUTOSAVE"
            : params.revisionReason,
        updatedBy: params.updatedBy,
      });
    } catch (error) {
      return failure(
        error instanceof AppError
          ? error
          : new AppError({
              code: "DOCUMENT_PATCH_ERROR",
              message: error instanceof Error ? error.message : String(error),
            }),
      );
    }
  }

  async saveDocument(
    params: SaveDocumentInstanceParams,
  ): Promise<Result<DocumentInstance, AppError>> {
    try {
      if (params.documentId) {
        const byId = await this.repository.findByDocumentId(
          String(params.documentId),
        );
        if (byId && this.matchesRequestedIdentity(byId, params)) {
          return await this.updateDocument({
            documentId: byId.documentId,
            data: params.data,
            expectedVersion: params.expectedVersion,
            sablonVersiyon: params.sablonVersiyon,
            title: params.title,
            revisionReason:
              params.revisionReason === undefined
                ? "MANUAL_SAVE"
                : params.revisionReason,
            allowUnlock: params.allowUnlock,
            lockAfterSave: params.lockAfterSave,
            updatedBy: params.updatedBy,
          });
        }
      }

      if (!params.dosyaId || !params.templateKey) {
        return failure(
          new AppError({
            code: "DOCUMENT_NOT_FOUND",
            message: "Kaydedilecek belge için documentId veya (dosyaId, templateKey) gereklidir.",
          }),
        );
      }

      const normalizedScope = normalizeDocumentScope(params.scope);
      const { canonicalKey, candidates } = buildTemplateKeyCandidates(
        params.templateKey,
      );

      const existing = await this.repository.findByLookup({
        dosyaId: params.dosyaId,
        sablonKodu: canonicalKey,
        candidateKeys: candidates,
        scopeKey: normalizedScope.scopeKey,
      });

      if (existing) {
        return await this.updateDocument({
          documentId: existing.documentId,
          data: params.data,
          expectedVersion: params.expectedVersion,
          sablonVersiyon: params.sablonVersiyon,
          title: params.title,
          revisionReason:
            params.revisionReason === undefined
              ? "MANUAL_SAVE"
              : params.revisionReason,
          allowUnlock: params.allowUnlock,
          lockAfterSave: params.lockAfterSave,
          updatedBy: params.updatedBy,
        });
      }

      return await this.createDocument({
        dosyaId: params.dosyaId,
        templateKey: canonicalKey,
        sablonId: params.sablonId ?? null,
        scope: normalizedScope,
        title: params.title ?? null,
        initialData: params.data,
        sablonVersiyon: params.sablonVersiyon ?? 1,
        createdBy: params.updatedBy ?? null,
      });
    } catch (error) {
      return failure(
        error instanceof AppError
          ? error
          : new AppError({
              code: "DOCUMENT_SAVE_ERROR",
              message: error instanceof Error ? error.message : String(error),
            }),
      );
    }
  }

  async lockDocument(
    params: LockUnlockDocumentParams,
  ): Promise<Result<DocumentInstance, AppError>> {
    const existing = await this.repository.findByDocumentId(params.documentId);
    if (!existing) {
      return failure(
        new AppError({
          code: "DOCUMENT_NOT_FOUND",
          message: `Kilitlenecek belge bulunamadı (documentId: ${params.documentId}).`,
        }),
      );
    }

    const lockedData = withSyncedCanonicalLock(existing.data, true, {
      reason: params.reason,
    });
    return await this.updateDocument({
      documentId: existing.documentId,
      data: lockedData,
      expectedVersion: params.expectedVersion ?? existing.version,
      revisionReason: "LOCK",
      lockAfterSave: true,
      updatedBy: params.actorId ?? null,
    });
  }

  async unlockDocument(
    params: LockUnlockDocumentParams,
  ): Promise<Result<DocumentInstance, AppError>> {
    const existing = await this.repository.findByDocumentId(params.documentId);
    if (!existing) {
      return failure(
        new AppError({
          code: "DOCUMENT_NOT_FOUND",
          message: `Kilidi açılacak belge bulunamadı (documentId: ${params.documentId}).`,
        }),
      );
    }

    const unlockedData = withSyncedCanonicalLock(existing.data, false, {
      reason: params.reason,
    });
    return await this.updateDocument({
      documentId: existing.documentId,
      data: unlockedData,
      expectedVersion: params.expectedVersion ?? existing.version,
      revisionReason: "PRE_UNLOCK",
      allowUnlock: true,
      updatedBy: params.actorId ?? null,
    });
  }

  async resetDocument(
    params: ResetDocumentInstanceParams,
  ): Promise<Result<{ reset: boolean; instance?: DocumentInstance }, AppError>> {
    try {
      const targetRes = await this.getDocument({
        documentId: params.documentId,
        dosyaId: params.dosyaId,
        templateKey: params.templateKey,
        scope: params.scope,
      });
      if (!targetRes.success) return failure(targetRes.error);
      const existing = targetRes.data;
      if (!existing) {
        return success({ reset: false });
      }

      if (isDocumentDataLocked(existing.isLocked, existing.data)) {
        return failure(
          new AppError({
            code: "DOCUMENT_LOCKED",
            message: "Kilitli (onaylı) belge sıfırlanamaz.",
          }),
        );
      }

      if (params.resetToData) {
        const updated = await this.updateDocument({
          documentId: existing.documentId,
          data: params.resetToData,
          expectedVersion: existing.version,
          revisionReason: "USER_RESET",
          updatedBy: params.updatedBy ?? null,
        });
        if (!updated.success) return failure(updated.error);
        return success({ reset: true, instance: updated.data });
      }

      const delOutcome = await this.repository.deleteByDocumentId({
        documentId: existing.documentId,
        reason: "USER_RESET",
        archiveBeforeDelete: true,
        deletedBy: params.updatedBy ?? null,
      });
      if (delOutcome.status === "locked") {
        return failure(
          new AppError({
            code: "DOCUMENT_LOCKED",
            message: "Kilitli (onaylı) belge sıfırlanamaz.",
          }),
        );
      }
      return success({ reset: delOutcome.status === "deleted" });
    } catch (error) {
      return failure(
        error instanceof AppError
          ? error
          : new AppError({
              code: "DOCUMENT_RESET_ERROR",
              message: error instanceof Error ? error.message : String(error),
            }),
      );
    }
  }

  async deleteDocument(
    params: DeleteDocumentInstanceParams,
  ): Promise<Result<boolean, AppError>> {
    try {
      const targetRes = await this.getDocument({
        documentId: params.documentId,
        dosyaId: params.dosyaId,
        templateKey: params.templateKey,
        scope: params.scope,
      });
      if (!targetRes.success) return failure(targetRes.error);
      if (!targetRes.data) return success(false);

      const delOutcome = await this.repository.deleteByDocumentId({
        documentId: targetRes.data.documentId,
        reason: params.reason ?? "PRE_DELETE",
        archiveBeforeDelete: true,
        deletedBy: params.deletedBy ?? null,
      });
      if (delOutcome.status === "locked") {
        return failure(
          new AppError({
            code: "DOCUMENT_LOCKED",
            message: "Kilitli (onaylı) belge silinemez.",
          }),
        );
      }
      return success(delOutcome.status === "deleted");
    } catch (error) {
      return failure(
        error instanceof AppError
          ? error
          : new AppError({
              code: "DOCUMENT_DELETE_ERROR",
              message: error instanceof Error ? error.message : String(error),
            }),
      );
    }
  }

  async refreshFromSources(
    params: RefreshDocumentSourcesParams,
  ): Promise<Result<DocumentInstance, AppError>> {
    try {
      const existing = await this.repository.findByDocumentId(params.documentId);
      if (!existing) {
        return failure(
          new AppError({
            code: "DOCUMENT_NOT_FOUND",
            message: `Yenilenecek belge bulunamadı (documentId: ${params.documentId}).`,
          }),
        );
      }
      if (isDocumentDataLocked(existing.isLocked, existing.data)) {
        return failure(
          new AppError({
            code: "DOCUMENT_LOCKED",
            message: "Kilitli (onaylı) belge kaynak veriden ezilemez.",
          }),
        );
      }

      const merged = params.mergeFn
        ? params.mergeFn(existing.data, params.freshData)
        : { ...existing.data, ...params.freshData };

      return await this.updateDocument({
        documentId: existing.documentId,
        data: merged,
        expectedVersion: params.expectedVersion ?? existing.version,
        revisionReason: "REFRESH_SOURCE",
        updatedBy: params.updatedBy ?? null,
      });
    } catch (error) {
      return failure(
        error instanceof AppError
          ? error
          : new AppError({
              code: "DOCUMENT_REFRESH_ERROR",
              message: error instanceof Error ? error.message : String(error),
            }),
      );
    }
  }

  async listRevisions(
    documentId: string,
  ): Promise<Result<DocumentRevisionRecord[], AppError>> {
    try {
      const rows = await this.repository.listRevisions(documentId);
      return success(rows);
    } catch (error) {
      return failure(
        error instanceof AppError
          ? error
          : new AppError({
              code: "DOCUMENT_REVISIONS_ERROR",
              message: error instanceof Error ? error.message : String(error),
            }),
      );
    }
  }

  async compileDocument(params: {
    documentId?: string;
    dosyaId?: number;
    templateKey?: string;
    scope?: DocumentScopeInput | null;
    dataOverride?: Record<string, unknown>;
    orientation?: "portrait" | "landscape";
    personelListesi?: unknown[];
    firmaListesi?: unknown[];
    birimListesi?: unknown[];
    firstPageLimit?: number;
    skipProjection?: boolean;
  }): Promise<
    Result<
      {
        documentId?: string;
        templateId: string;
        title: string;
        orientation: "portrait" | "landscape";
        html: string;
      },
      AppError
    >
  > {
    if (!this.outputPort) {
      return failure(
        new AppError({
          code: "OUTPUT_PORT_UNCONFIGURED",
          message: "Belge çıktı derleyici portu (DocumentOutputCompilePort) yapılandırılmamış.",
        }),
      );
    }

    let instance: DocumentInstance | null = null;
    if (params.documentId || (params.dosyaId && params.templateKey)) {
      const docRes = await this.getDocument({
        documentId: params.documentId,
        dosyaId: params.dosyaId,
        templateKey: params.templateKey,
        scope: params.scope,
      });
      if (!docRes.success) return failure(docRes.error);
      instance = docRes.data;
    }

    const effectiveDosyaId = instance?.dosyaId ?? params.dosyaId ?? 0;
    const effectiveTemplate = instance?.sablonKodu ?? params.templateKey ?? "";
    const effectiveData = params.dataOverride ?? instance?.data;

    return await this.outputPort.compileHtml({
      dossierId: effectiveDosyaId,
      documentId: instance?.documentId ?? params.documentId,
      templateId: effectiveTemplate,
      dataOverride: effectiveData,
      orientation: params.orientation,
      personelListesi: params.personelListesi,
      firmaListesi: params.firmaListesi,
      birimListesi: params.birimListesi,
      firstPageLimit: params.firstPageLimit,
      skipProjection: params.skipProjection,
    });
  }
}
