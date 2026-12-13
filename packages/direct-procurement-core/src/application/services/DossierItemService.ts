import type {
  BatchInsertCommonData,
  BatchInsertDossierRow,
  DossierItemBundle,
  IDossierItemRepository,
  InsertDossierItemInput,
} from "../contracts/IDossierItemRepository";

/**
 * Doğrudan temin dosya kalemleri ve genel kütüphane (`TANIM_Kalem`)
 * işlemlerini sınıf/nesne yapısıyla yöneten uygulama servisi.
 */
export class DossierItemService {
  private hasAutoSynced = false;

  constructor(private readonly repository: IDossierItemRepository) {}

  fetchBundle(dosyaId: number): Promise<DossierItemBundle> {
    return this.repository.fetchBundle(dosyaId);
  }

  insertItem(input: InsertDossierItemInput): Promise<boolean> {
    return this.repository.insertItem(input);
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

  duplicateItems(dosyaId: number, selectedItems: any[]): Promise<boolean> {
    return this.repository.duplicateItems(dosyaId, selectedItems);
  }

  async syncAllDossierItemsToLibrary(force = false): Promise<number> {
    if (!force && this.hasAutoSynced) return 0;
    this.hasAutoSynced = true;
    return this.repository.syncAllDossierItemsToLibrary();
  }
}
