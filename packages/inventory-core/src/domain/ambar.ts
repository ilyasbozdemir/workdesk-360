export type HareketTuru = 'giris' | 'cikis' | 'zimmet' | 'iade' | 'hasar'
export type TifTuru = 'giris' | 'cikis'
export type TifDurum = 'taslak' | 'onaylandi' | 'iptal'

export const AMBAR_COLUMNS = [
  'ambar_adi',
  'aciklama',
  'adres',
  'semt',
  'posta_kodu',
  'sehir',
  'telefon',
  'faks',
  'web_adresi',
  'email',
  'tasinir_kodu',
  'tasinir_adi'
] as const

export const VALID_HAREKET_TURLERI: ReadonlySet<string> = new Set<HareketTuru>([
  'giris',
  'cikis',
  'zimmet',
  'iade',
  'hasar'
])

export const VALID_TIF_TURLERI: ReadonlySet<string> = new Set<TifTuru>(['giris', 'cikis'])

export const VALID_TIF_DURUMLARI: ReadonlySet<string> = new Set<TifDurum>([
  'taslak',
  'onaylandi',
  'iptal'
])

export interface Ambar {
  id: number
  ambar_adi: string
  aciklama: string
  adres: string
  semt: string
  posta_kodu: string
  sehir: string
  telefon: string
  faks: string
  web_adresi: string
  email: string
  tasinir_kodu: string
  tasinir_adi: string
  aktif_mi: number
  created_at: string
}

export interface AmbarStok {
  id: number
  ambar_id: number
  ambar_adi?: string
  tasinir_kodu?: string
  kalem_adi: string
  olcu_birimi?: string
  toplam_miktar: number
  birim_fiyat?: number
  toplam_tutar?: number
  son_guncelleme?: string
}

export interface AmbarHareket {
  id: number
  ambar_id: number
  ambar_adi?: string
  stok_id?: number
  temin_dosya_id?: number
  dosya_no?: string
  dosya_adi?: string
  hareket_turu: HareketTuru
  tasinir_kodu?: string
  kalem_adi: string
  miktar: number
  olcu_birimi?: string
  birim_fiyat?: number
  toplam_tutar?: number
  belge_turu?: string
  belge_no?: string
  kisi_veya_birim?: string
  raf_lokasyon?: string
  lot_no?: string
  son_kullanma_tarihi?: string
  aciklama?: string
  islem_tarihi?: string
}

export interface TifKalem {
  id?: number
  tif_id?: number
  temin_kalem_id?: number
  kalem_adi: string
  miktar: number
  olcu_birimi?: string
  birim_fiyat?: number
  tasinir_kodu?: string
}

export interface TifKayit {
  id: number
  temin_dosya_id: number
  dosya_no?: string
  dosya_adi?: string
  ambar_id: number
  ambar_adi?: string
  fis_no?: string
  fis_tarihi?: string
  fis_turu: TifTuru
  aciklama?: string
  olusturan_personel_id?: number
  durum: TifDurum
  created_at?: string
  kalem_sayisi?: number
  toplam_tutar?: number
  kalemler?: TifKalem[]
}

export function isStockIncreasingMovement(hareketTuru: HareketTuru): boolean {
  return hareketTuru === 'giris' || hareketTuru === 'iade'
}

export function calculateStockDelta(hareketTuru: HareketTuru, miktar: number): number {
  const numeric = Number(miktar) || 0
  return isStockIncreasingMovement(hareketTuru) ? numeric : -numeric
}

export function assertPositiveInt(value: unknown, label: string): number {
  const num = Number(value)
  if (!Number.isInteger(num) || num <= 0) {
    throw new Error(`Geçersiz ${label}.`)
  }
  return num
}

