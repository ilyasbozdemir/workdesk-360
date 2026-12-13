export interface DossierItemBundle {
  items: any[];
  units: { ad: string }[];
  libraryItems: any[];
  snapRows: any[];
  quoteCount: number;
}

export interface InsertDossierItemInput {
  dosyaId: number;
  kalemAdi: string;
  tipi: string;
  birim: string;
  miktar: number;
  kdvOrani: number;
  tasinirKodu?: string | null;
  okasKodu?: string | null;
  aciklama?: string | null;
  autoAddToLibrary: boolean;
}

export interface BatchInsertDossierRow {
  kalem_adi: string;
  tipi?: string;
  tasinir_kodu?: string;
  okas_kodu?: string;
  birim?: string;
  kdv_orani?: number;
  miktar: number;
  aciklama?: string;
}

export interface BatchInsertCommonData {
  tipi?: string;
  tasinir_kodu_prefix?: string;
  okas_kodu?: string;
  birim?: string;
  kdv_orani?: number;
}

export interface IDossierItemRepository {
  fetchBundle(dosyaId: number): Promise<DossierItemBundle>;
  insertItem(input: InsertDossierItemInput): Promise<boolean>;
  batchInsertItems(
    validRows: BatchInsertDossierRow[],
    commonData: BatchInsertCommonData,
    dosyaId: number | null,
    autoAddToLibrary: boolean,
  ): Promise<boolean>;
  duplicateItems(dosyaId: number, selectedItems: any[]): Promise<boolean>;
  syncAllDossierItemsToLibrary(): Promise<number>;
}
