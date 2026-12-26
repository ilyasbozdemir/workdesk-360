export type PlanTipi = 'kamu' | 'ozel'

export type HesapTuru = 'aktif' | 'pasif' | 'gelir' | 'gider' | 'butce' | 'nazim' | 'ozkaynak'

export type FisTuru =
  | 'mahsup'
  | 'tahsil'
  | 'tediye'
  | 'mif'
  | 'oeb'
  | 'acilis'
  | 'kapanis'

export type FisDurumu = 'taslak' | 'kesinlesti' | 'iptal'

export interface HesapPlaniItem {
  id: number
  kod: string
  ad: string
  ust_kod: string | null
  seviye: number
  tur: HesapTuru
  plan_tipi: PlanTipi
  alt_hesap_mi: number
  aktif: number
  aciklama: string | null
}

export interface CreateHesapInput {
  kod: string
  ad: string
  ust_kod?: string | null
  tur: HesapTuru
  plan_tipi: PlanTipi
  alt_hesap_mi?: boolean
  aciklama?: string | null
}

export interface YevmiyeSatir {
  id: number
  fis_id: number
  sira_no: number
  hesap_kodu: string
  hesap_adi?: string
  borc_kurus: number
  alacak_kurus: number
  tertip_kodu: string | null
  aciklama: string | null
}

export interface YevmiyeFis {
  id: number
  yevmiye_no: string | null
  tarih: string
  donem_yil: number
  plan_tipi: PlanTipi
  fis_turu: FisTuru
  durum: FisDurumu
  aciklama: string
  toplam_borc_kurus: number
  toplam_alacak_kurus: number
  storno_ref_id: number | null
  kaynak_app: string | null
  kaynak_ref_id: string | null
  olusturma_zamani: string
  kesinlesme_zamani: string | null
  satirlar?: YevmiyeSatir[]
}

export interface YevmiyeSatirInput {
  hesap_kodu: string
  borc_kurus: number
  alacak_kurus: number
  tertip_kodu?: string | null
  aciklama?: string | null
}

export interface CreateYevmiyeFisInput {
  tarih: string
  plan_tipi: PlanTipi
  fis_turu: FisTuru
  aciklama: string
  kaynak_app?: string | null
  kaynak_ref_id?: string | null
  satirlar: YevmiyeSatirInput[]
}

export interface MizanRow {
  hesap_kodu: string
  hesap_adi: string
  tur: HesapTuru
  toplam_borc_kurus: number
  toplam_alacak_kurus: number
  borc_bakiye_kurus: number
  alacak_bakiye_kurus: number
}

export interface MizanSummary {
  plan_tipi: PlanTipi
  baslangic_tarihi: string | null
  bitis_tarihi: string | null
  rows: MizanRow[]
  genel_toplam_borc_kurus: number
  genel_toplam_alacak_kurus: number
  genel_borc_bakiye_kurus: number
  genel_alacak_bakiye_kurus: number
  dengeli_mi: boolean
}

export interface KebirHareket {
  satir_id: number
  fis_id: number
  yevmiye_no: string | null
  tarih: string
  fis_turu: FisTuru
  fis_aciklama: string
  satir_aciklama: string | null
  tertip_kodu: string | null
  borc_kurus: number
  alacak_kurus: number
  yuruyen_bakiye_kurus: number
}

export interface KebirSummary {
  hesap: HesapPlaniItem | null
  hareketler: KebirHareket[]
  toplam_borc_kurus: number
  toplam_alacak_kurus: number
  kapanis_bakiye_kurus: number
}

export interface DashboardSummary {
  plan_tipi: PlanTipi
  hesap_sayisi: number
  toplam_fis: number
  taslak_fis: number
  kesinlesen_fis: number
  iptal_fis: number
  toplam_borc_kurus: number
  toplam_alacak_kurus: number
  dengeli_mi: boolean
  toplam_odenek_kurus: number
  toplam_harcanan_kurus: number
  toplam_bloke_kurus: number
  toplam_serbest_kurus: number
  toplam_teminat_kurus: number
  son_fisler: YevmiyeFis[]
}

export interface ButceTertip {
  id: number
  yil: number
  kurumsal_kod: string
  fonksiyonel_kod: string
  finansman_kod: string
  ekonomik_kod: string
  aciklama: string
  baslangic_odenek_kurus: number
  harcanan_kurus: number
  bloke_kurus: number
  aktif: number
}

export interface CreateButceTertipInput {
  yil: number
  kurumsal_kod: string
  fonksiyonel_kod: string
  finansman_kod: string
  ekonomik_kod: string
  aciklama: string
  baslangic_odenek_kurus: number
  harcanan_kurus?: number
  bloke_kurus?: number
}

export type TeminatTuru = 'gecici' | 'kesin' | 'ek_kesin' | 'emanet'
export type TeminatDurumu = 'aktif' | 'iade_edildi' | 'gelir_kaydedildi'

export interface EmanetTeminat {
  id: number
  tur: TeminatTuru
  mektup_no: string
  dosya_no: string
  istekli_unvan: string
  banka_adi: string
  tutar_kurus: number
  vade_tarihi: string
  durum: TeminatDurumu
  aciklama: string | null
}

export interface CreateEmanetTeminatInput {
  tur: TeminatTuru
  mektup_no: string
  dosya_no: string
  istekli_unvan: string
  banka_adi: string
  tutar_kurus: number
  vade_tarihi: string
  aciklama?: string | null
}

export interface TeminImportResult {
  canceled: boolean
  filePath?: string
  kurumAdi?: string
  maliYil?: number
  muhasebeBirimKodu?: string
  muhasebeBirimAdi?: string
  harcamaBirimKodu?: string
  harcamaBirimAdi?: string
  importedBudgetCount: number
}

export function tlToKurus(value: number | string): number {
  const normalized =
    typeof value === 'string' ? Number(value.replace(/\./g, '').replace(',', '.')) : value
  if (!Number.isFinite(normalized)) return 0
  return Math.round(normalized * 100)
}

export function kurusToTl(kurus: number): number {
  return kurus / 100
}

export function formatKurus(kurus: number): string {
  return new Intl.NumberFormat('tr-TR', {
    style: 'currency',
    currency: 'TRY',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format((kurus || 0) / 100)
}
