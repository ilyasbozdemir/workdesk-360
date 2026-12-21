import type { ProcessMapping } from '../../resolver/types';

export const dataMapping: ProcessMapping = {
  antetSatirlari: {
    tablo: "TANIM_Kurum",
    sutun: "kurum_anteti",
    aciklama: "Kurum Anteti",
  },
  isinAdi: { tablo: "DATA_TeminDosyasi", sutun: "konu", aciklama: "İşin Adı" },
  hazirlayanPersonelAdi: {
    tablo: "DATA_TeminDosyasi",
    sutun: "hazirlayan_personel_ad",
    aciklama: "Hazırlayan Personel",
  },
  hazirlayanPersonelUnvan: {
    tablo: "DATA_TeminDosyasi",
    sutun: "hazirlayan_personel_unvan",
    aciklama: "Hazırlayan Personel Ünvanı",
  },
  kurumAdres: {
    tablo: "TANIM_Kurum",
    sutun: "adres",
    aciklama: "Kurum Adresi",
  },
  kurumTelefon: {
    tablo: "TANIM_Kurum",
    sutun: "telefon",
    aciklama: "Kurum Telefonu",
  },
  kurumEposta: {
    tablo: "TANIM_Kurum",
    sutun: "eposta",
    aciklama: "Kurum E-Posta",
  },
  kurumKep: {
    tablo: "TANIM_Kurum",
    sutun: "kep_adresi",
    aciklama: "Kurum KEP Adresi",
  },
  kurumIci: { deger: true },
  ihtiyacKalemleri: {
    tablo: "DATA_TeminKalem",
    sutun: "*",
    iliskili_id: "temin_dosya_id",
    altEslestirme: {
      malzemeAdi: "kalem_adi",
      ozelligi: "aciklama",
      birimi: "birim",
      miktar: "miktar",
    },
  },
  aciklama: { aciklama: 'Şablon alanı (aciklama)' },
  bitisTarihi: {
    tablo: "DATA_TeminDosyasi",
    sutun: "teslim_tarihi",
    aciklama: "Tahmini Bitiş / Teslim Tarihi",
  },
  dosyaKonusu: { aciklama: 'Şablon alanı (dosyaKonusu)' },
  email: { aciklama: 'Şablon alanı (email)' },
  eposta: { aciklama: 'Şablon alanı (eposta)' },
  faks: { aciklama: 'Şablon alanı (faks)' },
  firmaId: { aciklama: 'Muhatap firma kimliği (TANIM_Firma.id)' },
  firmaAdresi: { aciklama: 'Şablon alanı (firmaAdresi)' },
  firmaSehir: { aciklama: 'Şablon alanı (firmaSehir)' },
  firmaUnvani: { aciklama: 'Şablon alanı (firmaUnvani)' },
  firmaVergiNo: { aciklama: 'Şablon alanı (firmaVergiNo)' },
  hitap: { aciklama: 'Şablon alanı (hitap)' },
  ortaklar: { aciklama: 'Şablon alanı (ortaklar)' },
  selectedFirma: { aciklama: 'Şablon alanı (selectedFirma)' },
  sonTarih: { aciklama: 'Şablon alanı (sonTarih)' },
  sonTeklifTarihi: {
    tablo: "DATA_TeminDosyasi",
    sutun: "son_teklif_verme_tarihi",
    aciklama: "Son Teklif Verme Tarihi",
  },
  son_teklif_verme_tarihi: {
    tablo: "DATA_TeminDosyasi",
    sutun: "son_teklif_verme_tarihi",
    aciklama: "Son Teklif Verme Tarih ve Saati",
  },
  tcKimlikNo: { aciklama: 'Şablon alanı (tcKimlikNo)' },
  tebligatAdresi: { aciklama: 'Şablon alanı (tebligatAdresi)' },
  teklifGecerlilikTarihi: { aciklama: 'Şablon alanı (teklifGecerlilikTarihi)' },
  teklifRakamla: { aciklama: 'Şablon alanı (teklifRakamla)' },
  teklifSahibi: { aciklama: 'Şablon alanı (teklifSahibi)' },
  teklifSonTarihi: { aciklama: 'Şablon alanı (teklifSonTarihi)' },
  teklifYaziyla: { aciklama: 'Şablon alanı (teklifYaziyla)' },
  telefon: { aciklama: 'Şablon alanı (telefon)' },
  telefonFaks: { aciklama: 'Şablon alanı (telefonFaks)' },
  toplamTutar: { aciklama: 'Şablon alanı (toplamTutar)' },
  uyruk: { aciklama: 'Şablon alanı (uyruk)' },
  vergiNo: { aciklama: 'Şablon alanı (vergiNo)' },
};

export const BirimFiyatTeklifMektubuMapping = dataMapping;

export const BirimFiyatTeklifCetveliMapping: ProcessMapping = {
  antetSatirlari: {
    tablo: "TANIM_Kurum",
    sutun: "kurum_anteti",
    aciklama: "Kurum Anteti",
  },
  dosyaKonusu: {
    deger: "Birim Fiyat Teklif Cetveli",
    aciklama: "Belge Başlığı / Konusu",
  },
  idareAdi: { tablo: "TANIM_Kurum", sutun: "kurum_adi", aciklama: "İdare Adı" },
  isinAdi: { tablo: "DATA_TeminDosyasi", sutun: "konu", aciklama: "İşin Adı" },
  hazirlayanPersonelAdi: {
    tablo: "DATA_TeminDosyasi",
    sutun: "hazirlayan_personel_ad",
    aciklama: "Hazırlayan Personel",
  },
  hazirlayanPersonelUnvan: {
    tablo: "DATA_TeminDosyasi",
    sutun: "hazirlayan_personel_unvan",
    aciklama: "Hazırlayan Personel Ünvanı",
  },
  kurumAdres: {
    tablo: "TANIM_Kurum",
    sutun: "adres",
    aciklama: "Kurum Adresi",
  },
  kurumTelefon: {
    tablo: "TANIM_Kurum",
    sutun: "telefon",
    aciklama: "Kurum Telefonu",
  },
  kurumEposta: {
    tablo: "TANIM_Kurum",
    sutun: "eposta",
    aciklama: "Kurum E-Posta",
  },
  kurumKep: {
    tablo: "TANIM_Kurum",
    sutun: "kep_adresi",
    aciklama: "Kurum KEP Adresi",
  },
  kurumIci: { deger: true },
  ihtiyacKalemleri: {
    tablo: "DATA_TeminKalem",
    sutun: "*",
    iliskili_id: "temin_dosya_id",
    altEslestirme: {
      malzemeAdi: "kalem_adi",
      ozelligi: "aciklama",
      birimi: "birim",
      miktar: "miktar",
    },
  },
};

export const TeklifMektubuMapping: ProcessMapping = {
  antetSatirlari: {
    tablo: "TANIM_Kurum",
    sutun: "kurum_anteti",
    aciklama: "Kurum Anteti",
  },
  kurumAdi: { tablo: "TANIM_Kurum", sutun: "kurum_adi", aciklama: "Kurum Adı" },
  isinAdi: { tablo: "DATA_TeminDosyasi", sutun: "konu", aciklama: "İşin Adı" },
};
