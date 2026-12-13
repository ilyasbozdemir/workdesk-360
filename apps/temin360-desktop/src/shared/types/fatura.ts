export type FaturaTuru = 'E_FATURA' | 'E_ARSIV' | 'KAGIT'
export type FaturaDurum = 'AKTIF' | 'IPTAL'
export type KdvDurumu = 'HARIC' | 'DAHIL'

export interface FaturaRecord {
  id: number
  temin_dosya_id: number | null
  firma_id: number | null
  tedarikci_vkn: string
  tedarikci_unvan: string | null
  fatura_turu: FaturaTuru
  seri_kodu: string | null
  fatura_yili: number
  sira_no: string | null
  fatura_no_orijinal: string
  fatura_no_normalize: string
  fatura_tarihi: string
  ara_toplam: string
  kdv_toplam: string
  genel_toplam: string
  kdv_durumu?: KdvDurumu
  kdv_orani?: number
  aciklama: string | null
  durum: FaturaDurum
  iptal_nedeni: string | null
  iptal_tarihi: string | null
  created_at: string
  updated_at: string
}

export interface CreateFaturaInput {
  temin_dosya_id?: number | null
  firma_id?: number | null
  tedarikci_vkn: string
  tedarikci_unvan?: string | null
  fatura_turu: FaturaTuru
  seri_kodu?: string | null
  sira_no?: string | null
  fatura_no_orijinal?: string | null
  fatura_tarihi: string
  ara_toplam?: string | null
  kdv_toplam?: string | null
  genel_toplam: string
  kdv_durumu?: KdvDurumu
  kdv_orani?: number
  aciklama?: string | null
  confirmSimilar?: boolean
}

export interface CheckFaturaDuplicateInput {
  tedarikci_vkn: string
  fatura_turu: FaturaTuru
  seri_kodu?: string | null
  sira_no?: string | null
  fatura_no_orijinal?: string | null
  fatura_tarihi: string
  genel_toplam?: string | null
}

export interface FaturaDuplicateCheckResult {
  success: boolean
  hardDuplicate: FaturaRecord | null
  similarInvoices: FaturaRecord[]
  normalizedNo: string
  faturaYili: number
  error?: string
}

export interface CreateFaturaResult {
  success: boolean
  code?: 'VALIDATION_ERROR' | 'DUPLICATE_INVOICE' | 'SIMILAR_INVOICE_WARNING' | 'DB_ERROR'
  fatura?: FaturaRecord
  hardDuplicate?: FaturaRecord | null
  similarInvoices?: FaturaRecord[]
  error?: string
}

export interface FaturaDuplicateGroup {
  tedarikci_vkn: string
  fatura_yili: number
  fatura_no_normalize: string
  count: number
  records: FaturaRecord[]
}
