import type { ColumnType, Generated } from "kysely";

export type TimestampColumn = ColumnType<string, string | undefined, string | undefined>;

export interface TanimKurumTable {
  id: Generated<number>;
  kurum_adi: string;
  ust_kurum_adi: string | null;
  kurum_tipi: string | null;
  alt_kurum_tipi: string | null;
  vergi_no: string | null;
  vergi_dairesi: string | null;
  adres: string | null;
  telefon: string | null;
  eposta: string | null;
  il: string | null;
  ilce: string | null;
  aktif_mi: number | null;
  varsayilan_mi: number | null;
}

export interface TanimBirimTable {
  id: Generated<number>;
  kurum_id: number | null;
  birim_adi: string;
  birim_kodu: string | null;
  harcama_yetkilisi_id: number | null;
  harcama_yetkilisi_unvan: string | null;
  gerceklestirme_gorevlisi_id: number | null;
  gerceklestirme_gorevlisi_unvan: string | null;
  aktif_mi: number | null;
}

export interface TanimPersonelTable {
  id: Generated<number>;
  ad_soyad: string;
  unvan: string | null;
  gorev: string | null;
  birim: string | null;
  birim_id: number | null;
  kurum_id: number | null;
  tc_kimlik: string | null;
  sicil_no: string | null;
  sicil_no_bidx?: string | null;
  telefon: string | null;
  eposta: string | null;
  eposta_bidx?: string | null;
  aktif_mi: number | null;
}

export interface TanimFirmaTable {
  id: Generated<number>;
  firma_kodu: string | null;
  unvan: string;
  vergi_no: string | null;
  vergi_no_bidx?: string | null;
  tc_kimlik_no_bidx?: string | null;
  vergi_dairesi: string | null;
  ilgili_adi: string | null;
  telefon: string | null;
  email: string | null;
  adres: string | null;
  iban: string | null;
  iban_bidx?: string | null;
  varsayilan_fatura_seri: string | null;
  aktif_mi: number | null;
}

export interface TanimKalemTable {
  id: Generated<number>;
  kalem_adi: string;
  aciklama: string | null;
  birim: string | null;
  tasinir_kodu: string | null;
  kdv_orani: number | null;
  kategori: string | null;
  aktif_mi: number | null;
}

export interface DataTeminDosyasiTable {
  id: Generated<number>;
  temin_no: string | null;
  konu: string;
  tur: string | null;
  ihale_sekli: string | null;
  durum_asama_id: number | null;
  status: string | null;
  butce_yili: number | null;
  butce_tertibi: string | null;
  kullanilabilir_odenek: string | null;
  dosya_acilis_tarihi: string | null;
  kurum_id: number | null;
  birim_id: number | null;
  birim_adi: string | null;
  yaklasik_maliyet: number | null;
  is_deleted: number | null;
  created_at: TimestampColumn;
  updated_at: TimestampColumn;
}

export interface DataTeminKalemTable {
  id: Generated<number>;
  temin_dosya_id: number;
  sira_no: number | null;
  kalem_adi: string;
  aciklama: string | null;
  birim: string | null;
  miktar: number;
  tasinir_kodu: string | null;
  kdv_orani: number | null;
  yaklasik_birim_fiyat: number | null;
}

export interface DataTeminFirmaTable {
  id: Generated<number>;
  temin_dosya_id: number;
  firma_id: number;
  toplam_teklif: number | null;
  kazanan_mi: number | null;
  teklif_tarihi: string | null;
  aciklama: string | null;
}

export interface DataTeklifTable {
  id: Generated<number>;
  temin_dosya_id: number;
  kalem_id: number;
  firma_id: number;
  birim_fiyat: number;
  toplam_tutar: number | null;
  kazanan_mi: number | null;
}

export interface DataTeminBelgeSnapshotTable {
  id: Generated<number>;
  document_id: string;
  dosya_id: number;
  sablon_id: number | null;
  sablon_kodu: string;
  scope_type: "general" | "firm" | "custom";
  scope_id: string | null;
  scope_key: string;
  title: string | null;
  veri_json: string | null;
  version: number;
  sablon_versiyon: number | null;
  is_locked: number;
  created_at: TimestampColumn;
  updated_at: TimestampColumn;
}

export interface FaturalarTable {
  id: Generated<number>;
  temin_dosya_id: number | null;
  firma_id: number | null;
  tedarikci_vkn: string;
  tedarikci_vkn_bidx?: string | null;
  tedarikci_unvan: string | null;
  fatura_turu: "E_FATURA" | "E_ARSIV" | "KAGIT";
  seri_kodu: string | null;
  fatura_yili: number;
  sira_no: string | null;
  fatura_no_orijinal: string;
  fatura_no_normalize: string;
  fatura_tarihi: string;
  ara_toplam: string;
  kdv_toplam: string;
  genel_toplam: string;
  kdv_durumu: "HARIC" | "DAHIL";
  kdv_orani: number;
  aciklama: string | null;
  durum: "AKTIF" | "IPTAL";
  iptal_nedeni: string | null;
  iptal_tarihi: string | null;
  created_at: TimestampColumn;
  updated_at: TimestampColumn;
}

export interface KyselyDatabase {
  TANIM_Kurum: TanimKurumTable;
  TANIM_Birim: TanimBirimTable;
  TANIM_Personel: TanimPersonelTable;
  TANIM_Firma: TanimFirmaTable;
  TANIM_Kalem: TanimKalemTable;
  DATA_TeminDosyasi: DataTeminDosyasiTable;
  DATA_TeminKalem: DataTeminKalemTable;
  DATA_TeminFirma: DataTeminFirmaTable;
  DATA_Teklif: DataTeklifTable;
  DATA_TeminBelgeSnapshot: DataTeminBelgeSnapshotTable;
  faturalar: FaturalarTable;
}
