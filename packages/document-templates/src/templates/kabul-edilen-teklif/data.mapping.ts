import type { ProcessMapping } from '../../resolver/types';

export const dataMapping: ProcessMapping = {
  antetSatirlari: {
    tablo: "TANIM_Kurum",
    sutun: "kurum_anteti",
    aciklama: "Kurum Anteti",
  },
  kurumAdi: { tablo: "TANIM_Kurum", sutun: "kurum_adi", aciklama: "Kurum Adı" },
  evrakSayisi: {
    tablo: "DATA_TeminDosyasi",
    sutun: "evrak_sayisi",
    aciklama: "Evrak Sayısı",
  },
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
  baskanAdi: {
    tablo: "DATA_TeminDosyasi",
    sutun: "onaylayan_personel_ad",
    aciklama: "Onaylayan Yetkili",
  },
  baskanUnvan: {
    tablo: "DATA_TeminDosyasi",
    sutun: "onaylayan_personel_unvan",
    aciklama: "Onaylayan Yetkili Ünvanı",
  },
  teslimGun: {
    tablo: "DATA_TeminDosyasi",
    sutun: "teslim_gun",
    varsayilan: "7",
    aciklama: "Teslim Süresi (Gün)",
  },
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
  belgeTipi: { aciklama: 'Şablon alanı (belgeTipi)' },
  belgeTuru: { aciklama: 'Şablon alanı (belgeTuru)' },
  dosyaKonusu: { aciklama: 'Şablon alanı (dosyaKonusu)' },
  firmaUnvan: { aciklama: 'Şablon alanı (firmaUnvan)' },
  genelToplam: { aciklama: 'Şablon alanı (genelToplam)' },
  govdeMetni: { aciklama: 'Şablon alanı (govdeMetni)' },
  teminSekli: { aciklama: 'Şablon alanı (teminSekli)' },
  teslimAdresi: { aciklama: 'Şablon alanı (teslimAdresi)' },
  teslimGunu: { aciklama: 'Şablon alanı (teslimGunu)' },
  teslimYeri: { aciklama: 'Şablon alanı (teslimYeri)' },
  toplamBedel: { aciklama: 'Şablon alanı (toplamBedel)' },
  toplamTutar: { aciklama: 'Şablon alanı (toplamTutar)' },
  yukleniciAdresi: { aciklama: 'Şablon alanı (yukleniciAdresi)' },
  yukleniciFirma: { aciklama: 'Şablon alanı (yukleniciFirma)' },
  yukleniciIl: { aciklama: 'Şablon alanı (yukleniciIl)' },
  yukleniciIlce: { aciklama: 'Şablon alanı (yukleniciIlce)' },
};

export const KabulEdilenTeklifMapping = dataMapping;

export const KabulEdilenTeklifOdemeMapping: ProcessMapping = {
  antetSatirlari: {
    tablo: "TANIM_Kurum",
    sutun: "kurum_anteti",
    aciklama: "Kurum Anteti",
  },
  kurumAdi: { tablo: "TANIM_Kurum", sutun: "kurum_adi", aciklama: "Kurum Adı" },
  evrakSayisi: {
    tablo: "DATA_TeminDosyasi",
    sutun: "evrak_sayisi",
    aciklama: "Evrak Sayısı",
  },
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
  baskanAdi: {
    tablo: "DATA_TeminDosyasi",
    sutun: "onaylayan_personel_ad",
    aciklama: "Onaylayan Yetkili",
  },
  baskanUnvan: {
    tablo: "DATA_TeminDosyasi",
    sutun: "onaylayan_personel_unvan",
    aciklama: "Onaylayan Yetkili Ünvanı",
  },
  teslimGun: {
    tablo: "DATA_TeminDosyasi",
    sutun: "teslim_gun",
    varsayilan: "7",
    aciklama: "Teslim Süresi (Gün)",
  },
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
