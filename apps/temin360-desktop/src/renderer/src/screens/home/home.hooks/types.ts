export interface BirimHarcamaStat {
  id: number
  birim_adi: string
  dosya_sayisi: number
  toplam_harcama: number
  yaklasik_maliyet?: number
  net_odenen?: number
  yuzde: number
}

export interface KikLimitStat {
  donem_kodu: string
  baslangic_tarihi: string
  bitis_tarihi: string
  limit: number
  tekAlimEsigi: number
  yillikOdenekToplam: number
  yuzdeOnTavan: number
  odenekKalemSayisi: number
  hasOdenekTanim: boolean
  harcananTutar: number
  kalanTutar: number
  tuketimYuzdesi: number
  durum: 'normal' | 'uyari' | 'kritik' | 'asildi' | 'tanimsiz'
  limitType: string
}

export interface DashboardStats {
  ihaleDosyaSayisi: number
  kayitliFirmaSayisi: number
  kayitliPersonelSayisi: number
  toplamYaklasikMaliyet: number
  malYaklasikMaliyet: number
  hizmetYaklasikMaliyet: number
  yapimYaklasikMaliyet: number
  danismanlikYaklasikMaliyet: number
  aylikHarcamalar: { ay: string; tutar: number }[]
  ihalelereSecilenFirmaSayisi: number
  ihalelereKatilanFirmaSayisi: number
  ihaleEdilenMalzemeSayisi: number

  // New Metrics
  kayitliBirimSayisi: number
  kayitliAmbarSayisi: number
  aktifDosyaSayisi: number
  tamamlananDosyaSayisi: number
  malDosyaSayisi: number
  hizmetDosyaSayisi: number
  yapimDosyaSayisi: number
  danismanlikDosyaSayisi: number
  enCokSecilenFirma: { unvan: string; count: number } | null
  enCokHarcamaYapanBirim: { birim_adi: string; total: number } | null

  // İhale Tipi Bazlı Metrikler
  dogrudanTeminSayisi: number
  dogrudanTeminMaliyet: number
  acikIhaleSayisi: number
  acikIhaleMaliyet: number
  pazarlikSayisi: number
  pazarlikMaliyet: number
  hakediseSayisi: number
  hakediseMaliyet: number

  // KİK 22/d Limit ve Birim Harcama Analizi
  birimHarcamalari: BirimHarcamaStat[]
  kikLimitStat: KikLimitStat | null
}

export interface ActiveDosyaSummary {
  kurumAdi: string
  kurumTuru: string
  dosyaNo: string
  konu: string
  tur: string
  birimAdi: string
  secilenFirma: string
  katilanFirmaSayisi: number
  malzemeSayisi: number
  yaklasikMaliyet: number
  butceKodu: string
  ihaleSekli: string
  kdv: string
  teklifSozlesmeTuru: string
  durumAsamaId: number | null
}

export interface Announcement {
  id: number | string
  title: string
  content: string
  date: string
  type: 'info' | 'success' | 'warning' | 'error'
  _rawDate?: number
}

export interface SmartAlert {
  id: string
  title: string
  message: string
  type: 'error' | 'warning' | 'info'
  actionLink: string
  actionSearch?: Record<string, string>
  actionText: string
}
