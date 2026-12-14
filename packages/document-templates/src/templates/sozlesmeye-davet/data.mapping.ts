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
  dosyaKonusu: { aciklama: 'Şablon alanı (dosyaKonusu)' },
  firmaUnvan: { aciklama: 'Şablon alanı (firmaUnvan)' },
  genelToplam: { aciklama: 'Şablon alanı (genelToplam)' },
  isinAdi: { aciklama: 'Şablon alanı (isinAdi)' },
  pulBedeli: { aciklama: 'Şablon alanı (pulBedeli)' },
  sozlesmeBedeli: { aciklama: 'Şablon alanı (sozlesmeBedeli)' },
  yukleniciAdresi: { aciklama: 'Şablon alanı (yukleniciAdresi)' },
  yukleniciFirma: { aciklama: 'Şablon alanı (yukleniciFirma)' },
  yukleniciIl: { aciklama: 'Şablon alanı (yukleniciIl)' },
  yukleniciIlce: { aciklama: 'Şablon alanı (yukleniciIlce)' },
};

export const SozlesmeyeDavetMapping = dataMapping;
