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
  dosyaKonusu: {
    tablo: "DATA_TeminDosyasi",
    sutun: "konu",
    aciklama: "İşin Konusu",
  },
  isinAdi: {
    tablo: "DATA_TeminDosyasi",
    sutun: "konu",
    aciklama: "İşin Adı",
  },
  yukleniciFirma: {
    tablo: "DATA_TeminDosyasi",
    sutun: "firma_id",
    iliskiliTablo: "TANIM_Firma",
    iliskiliSutun: "unvan",
    varsayilan: "",
    aciklama: "Kazanan / Yüklenici Firma Unvanı",
  },
  yukleniciAdresi: {
    tablo: "DATA_TeminDosyasi",
    sutun: "firma_id",
    iliskiliTablo: "TANIM_Firma",
    iliskiliSutun: "adres",
    varsayilan: "",
    aciklama: "Kazanan / Yüklenici Firma Adresi",
  },
  yukleniciIlce: {
    tablo: "DATA_TeminDosyasi",
    sutun: "firma_id",
    iliskiliTablo: "TANIM_Firma",
    iliskiliSutun: "ilce",
    varsayilan: "",
    aciklama: "Kazanan / Yüklenici Firma İlçesi",
  },
  yukleniciIl: {
    tablo: "DATA_TeminDosyasi",
    sutun: "firma_id",
    iliskiliTablo: "TANIM_Firma",
    iliskiliSutun: "il",
    varsayilan: "",
    aciklama: "Kazanan / Yüklenici Firma İli",
  },
  firmaUnvan: { aciklama: 'Şablon alanı (firmaUnvan)' },
  genelToplam: { aciklama: 'Şablon alanı (genelToplam)' },
  pulBedeli: { aciklama: 'Şablon alanı (pulBedeli)' },
  sozlesmeBedeli: { aciklama: 'Şablon alanı (sozlesmeBedeli)' },
};

export const SozlesmeyeDavetMapping = dataMapping;
