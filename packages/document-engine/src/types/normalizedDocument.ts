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
  unvan?: string
  ad?: string
}

export interface MasterDataBundle {
  personelListesi?: MasterPersonelRecord[]
  birimListesi?: MasterBirimRecord[]
  firmaListesi?: MasterFirmaRecord[]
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
  fiyatKomisyonu: NormalizedCommissionMember[]
  muayeneKomisyonu: NormalizedCommissionMember[]
  firmaIds: number[]
  kalemler: unknown[]
  snapshot?: DocumentSnapshotMeta | null
  [key: string]: unknown
}
