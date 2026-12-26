import type { ProcessMapping } from '../../resolver/types';

export const dataMapping: ProcessMapping = {
  kurumAdi: { tablo: "TANIM_Kurum", sutun: "kurum_adi", aciklama: "Kurum Adı" },
  idareAdresi: {
    tablo: "TANIM_Kurum",
    sutun: "adres",
    aciklama: "İdare Adresi",
  },
  idareTelefon: {
    tablo: "TANIM_Kurum",
    sutun: "telefon",
    aciklama: "İdare Telefonu",
  },
  idareFaks: { tablo: "TANIM_Kurum", sutun: "faks", aciklama: "İdare Faksı" },
  idareEposta: {
    tablo: "TANIM_Kurum",
    sutun: "eposta",
    aciklama: "İdare E-Posta",
  },
  isinAdi: { tablo: "DATA_TeminDosyasi", sutun: "konu", aciklama: "İşin Adı" },
  genelToplam: {
    tablo: "DATA_TeminDosyasi",
    sutun: "yaklasik_maliyet",
    aciklama: "Sözleşme Genel Toplamı",
  },
  baskanAdi: {
    tablo: "DATA_TeminDosyasi",
    sutun: "onaylayan_personel_ad",
    aciklama: "İdare Yetkilisi",
  },
  baskanUnvan: {
    tablo: "DATA_TeminDosyasi",
    sutun: "onaylayan_personel_unvan",
    aciklama: "İdare Yetkilisi Ünvanı",
  },
  dosyaKonusu: { aciklama: 'Şablon alanı (dosyaKonusu)' },
  firmaUnvan: { aciklama: 'Şablon alanı (firmaUnvan)' },
  gecikmeCezaOrani: { aciklama: 'Şablon alanı (gecikmeCezaOrani)' },
  idareAdi: { aciklama: 'Şablon alanı (idareAdi)' },
  ihtiyacKalemleri: { aciklama: 'Şablon alanı (ihtiyacKalemleri)' },
  sozlesmeSuresi: { aciklama: 'Şablon alanı (sozlesmeSuresi)' },
  sozlesmeTarihi: { aciklama: 'Şablon alanı (sozlesmeTarihi)' },
  teslimGun: { aciklama: 'Şablon alanı (teslimGun)' },
  yukleniciAdresi: { aciklama: 'Şablon alanı (yukleniciAdresi)' },
  yukleniciEposta: { aciklama: 'Şablon alanı (yukleniciEposta)' },
  yukleniciFaks: { aciklama: 'Şablon alanı (yukleniciFaks)' },
  yukleniciFirma: { aciklama: 'Şablon alanı (yukleniciFirma)' },
  yukleniciIl: { aciklama: 'Şablon alanı (yukleniciIl)' },
  yukleniciIlce: { aciklama: 'Şablon alanı (yukleniciIlce)' },
  sozlesmeTipi: { aciklama: 'Sözleşme varyantı (normal | uzun | alternatif)' },
  maddeler: { aciklama: 'Görünür sözleşme maddeleri dizisi' },
  sozlesmeTuruAciklama: { aciklama: 'Şablon alanı (sozlesmeTuruAciklama)' },
  idareVergiDairesi: { aciklama: 'Şablon alanı (idareVergiDairesi)' },
  idareVergiNo: { aciklama: 'Şablon alanı (idareVergiNo)' },
  yukleniciVergiDairesi: { aciklama: 'Şablon alanı (yukleniciVergiDairesi)' },
  yukleniciVergiNo: { aciklama: 'Şablon alanı (yukleniciVergiNo)' },
  nitelikAciklama: { aciklama: 'Şablon alanı (nitelikAciklama)' },
  digerGiderler: { aciklama: 'Şablon alanı (digerGiderler)' },
  malTeslimYeri: { aciklama: 'Şablon alanı (malTeslimYeri)' },
  iseBaslamaTarihi: { aciklama: 'Şablon alanı (iseBaslamaTarihi)' },
  teslimProgrami: { aciklama: 'Şablon alanı (teslimProgrami)' },
  odemeYeri: { aciklama: 'Şablon alanı (odemeYeri)' },
  odemeSartlari: { aciklama: 'Şablon alanı (odemeSartlari)' },
  odemeSartlari2: { aciklama: 'Şablon alanı (odemeSartlari2)' },
  avansSartlari: { aciklama: 'Şablon alanı (avansSartlari)' },
  destekHizmetleri: { aciklama: 'Şablon alanı (destekHizmetleri)' },
  iadeSartlari: { aciklama: 'Şablon alanı (iadeSartlari)' },
  fiyatFarki: { aciklama: 'Şablon alanı (fiyatFarki)' },
  sureUzatimi: { aciklama: 'Şablon alanı (sureUzatimi)' },
  yukleniciYukumlulukleri: { aciklama: 'Şablon alanı (yukleniciYukumlulukleri)' },
  muayene: { aciklama: 'Şablon alanı (muayene)' },
  digerHususlar: { aciklama: 'Şablon alanı (digerHususlar)' },
  mahkemeAdi: { aciklama: 'Şablon alanı (mahkemeAdi)' },
  nushaSayisi: { aciklama: 'Şablon alanı (nushaSayisi)' },
  yukleniciTelefon: { aciklama: 'Şablon alanı (yukleniciTelefon)' },
};

export const DogrudanTeminSozlesmesiMapping = dataMapping;

export const DogrudanTeminSozlesmesiAlternatifMapping: ProcessMapping = {
  kurumAdi: { tablo: "TANIM_Kurum", sutun: "kurum_adi", aciklama: "Kurum Adı" },
  idareAdresi: {
    tablo: "TANIM_Kurum",
    sutun: "adres",
    aciklama: "İdare Adresi",
  },
  idareTelefon: {
    tablo: "TANIM_Kurum",
    sutun: "telefon",
    aciklama: "İdare Telefonu",
  },
  idareFaks: { tablo: "TANIM_Kurum", sutun: "faks", aciklama: "İdare Faksı" },
  idareEposta: {
    tablo: "TANIM_Kurum",
    sutun: "eposta",
    aciklama: "İdare E-Posta",
  },
  isinAdi: { tablo: "DATA_TeminDosyasi", sutun: "konu", aciklama: "İşin Adı" },
  genelToplam: {
    tablo: "DATA_TeminDosyasi",
    sutun: "yaklasik_maliyet",
    aciklama: "Sözleşme Genel Toplamı",
  },
  baskanAdi: {
    tablo: "DATA_TeminDosyasi",
    sutun: "onaylayan_personel_ad",
    aciklama: "İdare Yetkilisi",
  },
  baskanUnvan: {
    tablo: "DATA_TeminDosyasi",
    sutun: "onaylayan_personel_unvan",
    aciklama: "İdare Yetkilisi Ünvanı",
  },
};

export const DogrudanTeminSozlesmesiUzunMapping: ProcessMapping = {
  kurumAdi: { tablo: "TANIM_Kurum", sutun: "kurum_adi", aciklama: "Kurum Adı" },
  idareAdresi: {
    tablo: "TANIM_Kurum",
    sutun: "adres",
    aciklama: "İdare Adresi",
  },
  idareTelefon: {
    tablo: "TANIM_Kurum",
    sutun: "telefon",
    aciklama: "İdare Telefonu",
  },
  idareFaks: { tablo: "TANIM_Kurum", sutun: "faks", aciklama: "İdare Faksı" },
  idareEposta: {
    tablo: "TANIM_Kurum",
    sutun: "eposta",
    aciklama: "İdare E-Posta",
  },
  isinAdi: { tablo: "DATA_TeminDosyasi", sutun: "konu", aciklama: "İşin Adı" },
  genelToplam: {
    tablo: "DATA_TeminDosyasi",
    sutun: "yaklasik_maliyet",
    aciklama: "Sözleşme Genel Toplamı",
  },
  baskanAdi: {
    tablo: "DATA_TeminDosyasi",
    sutun: "onaylayan_personel_ad",
    aciklama: "İdare Yetkilisi",
  },
  baskanUnvan: {
    tablo: "DATA_TeminDosyasi",
    sutun: "onaylayan_personel_unvan",
    aciklama: "İdare Yetkilisi Ünvanı",
  },
};
