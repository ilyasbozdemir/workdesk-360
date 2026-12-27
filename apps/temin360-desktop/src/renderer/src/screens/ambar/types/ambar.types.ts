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

export type AmbarInput = Omit<Ambar, 'id' | 'aktif_mi' | 'created_at'>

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
  hareket_turu: 'giris' | 'cikis' | 'zimmet' | 'iade' | 'hasar'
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

export interface TifKayit {
  id: number
  temin_dosya_id: number
  dosya_no?: string
  dosya_adi?: string
  ambar_id: number
  ambar_adi?: string
  fis_no?: string
  fis_tarihi?: string
  fis_turu: 'giris' | 'cikis'
  aciklama?: string
  olusturan_personel_id?: number
  durum: 'taslak' | 'onaylandi' | 'iptal'
  created_at?: string
  kalem_sayisi?: number
  toplam_tutar?: number
  kalemler?: TifKalem[]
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

export interface CreateTifInput {
  temin_dosya_id: number
  ambar_id: number
  fis_no: string
  fis_tarihi: string
  fis_turu: 'giris' | 'cikis'
  aciklama?: string
  kisi_veya_birim?: string
  raf_lokasyon?: string
  lot_no?: string
  son_kullanma_tarihi?: string
  durum?: 'taslak' | 'onaylandi'
  kalemler: Array<{
    temin_kalem_id?: number
    kalem_adi: string
    miktar: number
    olcu_birimi?: string
    birim_fiyat?: number
    tasinir_kodu?: string
  }>
}

export interface CreateHareketInput {
  ambar_id: number
  stok_id?: number
  temin_dosya_id?: number
  hareket_turu: 'giris' | 'cikis' | 'zimmet' | 'iade' | 'hasar'
  tasinir_kodu?: string
  kalem_adi: string
  miktar: number
  olcu_birimi?: string
  birim_fiyat?: number
  belge_turu?: string
  belge_no?: string
  kisi_veya_birim?: string
  raf_lokasyon?: string
  lot_no?: string
  son_kullanma_tarihi?: string
  aciklama?: string
}
