export type NormalizedAlimTuru = 'mal' | 'hizmet' | 'yapim' | 'danismanlik'

export interface NormalizedCommissionMember {
  personelId: number
  rol: 'Başkan' | 'Üye' | string
  asil: boolean
  imzaTuru: string
  aktifKatilim: boolean
}

export interface DocumentSnapshotMeta {
  locked: boolean
  lockedAt?: string
  schemaVersion: 2
  historicalData?: Record<string, unknown>
}

export interface MasterPersonelRecord {
  id: number
  ad_soyad?: string
  adSoyad?: string
  unvan?: string
  unvani?: string
  birim_id?: number | null
}

export interface MasterBirimRecord {
  id: number
  ad?: string
  birim_adi?: string
  makam_adi?: string
}

export interface MasterFirmaRecord {
  id: number
  firma_id?: number
  unvan?: string
  firma_adi?: string
  ad?: string
  adres?: string
  ilce?: string
  il?: string
  sehir?: string
  vergi_no?: string
  vergi_dairesi?: string
  telefon?: string
  faks?: string
  email?: string
  eposta?: string
  ilgili_adi?: string
}

export interface MasterKurumRecord {
  kurumAdi?: string
  mudurluk?: string
  detsisNo?: string
  kurumUst?: string[]
  solLogo?: string
  sagLogo?: string
}

export interface MasterDataBundle {
  kurum?: MasterKurumRecord
  personelListesi?: MasterPersonelRecord[]
  birimListesi?: MasterBirimRecord[]
  firmaListesi?: MasterFirmaRecord[]
  kalemler?: unknown[]
}

export interface DocumentLookupBundle {
  sunulacakMakam?: string
  templateOptions?: Array<{ id: string; label?: string; title?: string }>
  [key: string]: unknown
}

export interface DocumentRuntimeState {
  selectedDocId?: string | null
  orientation?: 'portrait' | 'landscape' | string
  previewScale?: number
  isEditingMode?: boolean
  isLoading?: boolean
  isDirty?: boolean
  localShowLogoLeft?: boolean
  localShowLogoRight?: boolean
  hasSavedSnapshot?: boolean
  isBaseDefaultAntet?: boolean
  hasLiveDossierCommission?: boolean
  kurumIciManualOverride?: boolean
  [key: string]: unknown
}

export interface DocumentDataLayers {
  record: Record<string, unknown> & { schemaVersion: 2; kurumUst: string[] }
  view: Record<string, unknown>
  form: Record<string, unknown>
  lookup: DocumentLookupBundle
  master: MasterDataBundle
  runtime: DocumentRuntimeState
}

export interface DogrudanTeminDocumentV2 {
  schemaVersion: 2
  templateId: string
  dosyaId: number
  birimId: number | null
  dosyaNo: string
  evrakSayisi: string
  butceYili: number | null
  dosyaTarihi: string
  onayTarihi: string
  konu: string
  isAdi: string
  alimTuru: NormalizedAlimTuru
  teminSekli: string
  yaklasikMaliyet: number
  odenekTutari: number
  butceTertibi: string
  fiyatFarki: { sartlari: string; dayanagi: string }
  kurumUst: string[]
  onaylayanId: number | null
  hazirlayanId: number | null
  talepEdenId: number | null
  gerceklestirmeGorevlisiId?: number | null
  muhasebeYetkilisiId?: number | null
  teklifEdenId?: number | null
  fiyatKomisyonu: NormalizedCommissionMember[]
  muayeneKomisyonu: NormalizedCommissionMember[]
  firmaIds: number[]
  firmaId?: number | null
  kalemler: unknown[]
  snapshot?: DocumentSnapshotMeta | null
  [key: string]: unknown
}
