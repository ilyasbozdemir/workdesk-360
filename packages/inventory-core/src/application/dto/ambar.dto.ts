import type { Ambar, HareketTuru, TifDurum, TifTuru } from '../../domain/ambar'

export type AmbarInput = Omit<Ambar, 'id' | 'aktif_mi' | 'created_at'>

export interface UpdateAmbarPayload {
  id: number
  data: Partial<AmbarInput>
}

export interface CreateHareketInput {
  ambar_id: number
  stok_id?: number
  temin_dosya_id?: number
  hareket_turu: HareketTuru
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

export interface CreateTifKalemInput {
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
  fis_turu: TifTuru
  aciklama?: string
  kisi_veya_birim?: string
  raf_lokasyon?: string
  lot_no?: string
  son_kullanma_tarihi?: string
  durum?: Exclude<TifDurum, 'iptal'>
  kalemler: CreateTifKalemInput[]
}

export interface UpdateTifDurumPayload {
  id: number
  durum: TifDurum
}

export type InventoryIpcResult<T = unknown> =
  | { success: true; data: T }
  | { success: false; error: string }
