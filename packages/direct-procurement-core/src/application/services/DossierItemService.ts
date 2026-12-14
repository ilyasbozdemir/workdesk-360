import {
  AppError,
  failure,
  type Result,
  success,
  ValidationError,
} from "@worksuite-360/core";
import type {
  BatchInsertCommonData,
  BatchInsertDossierRow,
  DossierItemBundle,
  IDossierItemRepository,
  InsertDossierItemInput,
  UpdateDossierItemInput,
} from "../contracts/IDossierItemRepository";

/**
 * Doğrudan temin dosya kalemleri ve genel kütüphane (`TANIM_Kalem`)
 * işlemlerini Main DI + IPC üzerinde yöneten uygulama servisi.
 */
export class DossierItemService {
  private hasAutoSynced = false;

  constructor(private readonly repository: IDossierItemRepository) {}

  private validatePositiveId(val: number, name: string): ValidationError | null {
    if (!Number.isInteger(val) || val <= 0) {
      return new ValidationError(`Geçersiz ${name} değeri: ${String(val)}`);
    }
    return null;
  }

  private toAppError(err: unknown, code: string): AppError {
    if (err instanceof AppError) return err;
    return new AppError({
      code,
      message: err instanceof Error ? err.message : String(err),
    });
  }

  fetchBundle(dosyaId: number): Promise<DossierItemBundle> {
    return this.repository.fetchBundle(dosyaId);
  }

  async fetchBundleResult(dosyaId: number): Promise<Result<DossierItemBundle, AppError>> {
    const err = this.validatePositiveId(dosyaId, "dosyaId");
    if (err) return failure(err);
    try {
      return success(await this.repository.fetchBundle(dosyaId));
    } catch (e) {
      return failure(this.toAppError(e, "DOSSIER_ITEMS_FETCH_ERROR"));
    }
  }

  insertItem(input: InsertDossierItemInput): Promise<boolean> {
    return this.repository.insertItem(input);
  }

  async insertItemResult(input: InsertDossierItemInput): Promise<Result<boolean, AppError>> {
    const idErr = this.validatePositiveId(input.dosyaId, "dosyaId");
    if (idErr) return failure(idErr);
    if (!input.kalemAdi?.trim()) {
      return failure(new ValidationError("Kalem adı zorunludur."));
    }
    if (!Number.isFinite(Number(input.miktar)) || Number(input.miktar) <= 0) {
      return failure(new ValidationError("Miktar 0'dan büyük olmalıdır."));
    }
    try {
      return success(
        await this.repository.insertItem({
          ...input,
          kalemAdi: input.kalemAdi.trim(),
        }),
      );
    } catch (e) {
      return failure(this.toAppError(e, "DOSSIER_ITEM_INSERT_ERROR"));
    }
  }

  async updateItemResult(
    dosyaId: number,
    itemId: number,
    patch: UpdateDossierItemInput,
  ): Promise<Result<boolean, AppError>> {
    const dErr = this.validatePositiveId(dosyaId, "dosyaId");
    if (dErr) return failure(dErr);
    const iErr = this.validatePositiveId(itemId, "itemId");
    if (iErr) return failure(iErr);
    if (patch.kalem_adi !== undefined && !patch.kalem_adi.trim()) {
      return failure(new ValidationError("Kalem adı boş bırakılamaz."));
    }
    if (
      patch.miktar !== undefined &&
      (!Number.isFinite(Number(patch.miktar)) || Number(patch.miktar) <= 0)
    ) {
      return failure(new ValidationError("Miktar 0'dan büyük olmalıdır."));
    }
    try {
      return success(await this.repository.updateItem(dosyaId, itemId, patch));
    } catch (e) {
      return failure(this.toAppError(e, "DOSSIER_ITEM_UPDATE_ERROR"));
    }
  }

  async deleteItemResult(dosyaId: number, itemId: number): Promise<Result<boolean, AppError>> {
    const dErr = this.validatePositiveId(dosyaId, "dosyaId");
    if (dErr) return failure(dErr);
    const iErr = this.validatePositiveId(itemId, "itemId");
    if (iErr) return failure(iErr);
    try {
      return success(await this.repository.deleteItem(dosyaId, itemId));
    } catch (e) {
      return failure(this.toAppError(e, "DOSSIER_ITEM_DELETE_ERROR"));
    }
  }

  async reorderItemsResult(
    dosyaId: number,
    orderedIds: number[],
  ): Promise<Result<boolean, AppError>> {
    const dErr = this.validatePositiveId(dosyaId, "dosyaId");
    if (dErr) return failure(dErr);
    if (!Array.isArray(orderedIds) || orderedIds.length === 0) {
      return failure(new ValidationError("Sıralanacak kalem listesi boş olamaz."));
    }
    try {
      return success(await this.repository.reorderItems(dosyaId, orderedIds));
    } catch (e) {
      return failure(this.toAppError(e, "DOSSIER_ITEMS_REORDER_ERROR"));
    }
  }

  batchInsertItems(
    validRows: BatchInsertDossierRow[],
    commonData: BatchInsertCommonData,
    dosyaId: number | null,
    autoAddToLibrary: boolean,
  ): Promise<boolean> {
    return this.repository.batchInsertItems(
      validRows,
      commonData,
      dosyaId,
      autoAddToLibrary,
    );
  }

  async batchInsertItemsResult(
    validRows: BatchInsertDossierRow[],
    commonData: BatchInsertCommonData,
    dosyaId: number | null,
    autoAddToLibrary: boolean,
  ): Promise<Result<boolean, AppError>> {
    if (!Array.isArray(validRows) || validRows.length === 0) {
      return failure(new ValidationError("Toplu eklenecek en az bir geçerli satır gereklidir."));
    }
    if (dosyaId !== null) {
      const dErr = this.validatePositiveId(dosyaId, "dosyaId");
      if (dErr) return failure(dErr);
    }
    try {
      return success(
        await this.repository.batchInsertItems(
          validRows,
          commonData,
          dosyaId,
          autoAddToLibrary,
        ),
      );
    } catch (e) {
      return failure(this.toAppError(e, "DOSSIER_ITEMS_BATCH_INSERT_ERROR"));
    }
  }

  duplicateItems(dosyaId: number, selectedItems: any[]): Promise<boolean> {
    return this.repository.duplicateItems(dosyaId, selectedItems);
  }

  async duplicateItemsResult(
    dosyaId: number,
    selectedItems: any[],
  ): Promise<Result<boolean, AppError>> {
    const dErr = this.validatePositiveId(dosyaId, "dosyaId");
    if (dErr) return failure(dErr);
    try {
      return success(await this.repository.duplicateItems(dosyaId, selectedItems));
    } catch (e) {
      return failure(this.toAppError(e, "DOSSIER_ITEMS_DUPLICATE_ERROR"));
    }
  }

  async syncAllDossierItemsToLibrary(force = false): Promise<number> {
    if (!force && this.hasAutoSynced) return 0;
    this.hasAutoSynced = true;
    return this.repository.syncAllDossierItemsToLibrary();
  }

  async syncAllDossierItemsToLibraryResult(
    force = false,
  ): Promise<Result<number, AppError>> {
    try {
      return success(await this.syncAllDossierItemsToLibrary(force));
    } catch (e) {
      return failure(this.toAppError(e, "DOSSIER_ITEMS_SYNC_LIBRARY_ERROR"));
    }
  }
}
