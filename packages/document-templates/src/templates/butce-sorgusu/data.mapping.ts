import type { ProcessMapping } from '../../resolver/types';

export const dataMapping: ProcessMapping = {
  antetSatirlari: {
    tablo: "TANIM_Kurum",
    sutun: "kurum_anteti",
    aciklama: "Kurum Anteti",
  },
  kurumAdi: { tablo: "TANIM_Kurum", sutun: "kurum_adi", aciklama: "Kurum Adı" },
  dosyaKonusu: { deger: "Bütçe Sorgusu", aciklama: "Belge Başlığı / Konusu" },
  evrakSayisi: {
    tablo: "DATA_TeminDosyasi",
    sutun: "evrak_sayisi",
    aciklama: "Evrak Sayısı",
  },
  butceYili: {
    tablo: "DATA_TeminDosyasi",
    sutun: "butce_yili",
    aciklama: "Bütçe Yılı",
  },
  butceTertibi: {
    tablo: "DATA_TeminDosyasi",
    sutun: "butce_tertibi",
    aciklama: "Bütçe Tertibi",
  },
  isAdi: { tablo: "DATA_TeminDosyasi", sutun: "konu", aciklama: "İşin Adı" },
  harcamaYetkilisiAdi: {
    tablo: "DATA_TeminDosyasi",
    sutun: "onaylayan_personel_ad",
    aciklama: "Harcama Yetkilisi (Onaylayan)",
  },
  harcamaYetkilisiUnvan: {
    tablo: "DATA_TeminDosyasi",
    sutun: "onaylayan_personel_unvan",
    aciklama: "Harcama Yetkilisi Ünvanı",
  },
  onaylayanPersonelAdi: {
    tablo: "DATA_TeminDosyasi",
    sutun: "onaylayan_personel_ad",
    aciklama: "Harcama Yetkilisi",
  },
  onaylayanPersonelUnvan: {
    tablo: "DATA_TeminDosyasi",
    sutun: "onaylayan_personel_unvan",
    aciklama: "Harcama Yetkilisi Ünvanı",
  },
  baskanAdi: {
    tablo: "DATA_TeminDosyasi",
    sutun: "onaylayan_personel_ad",
    aciklama: "Harcama Yetkilisi",
  },
  baskanUnvan: {
    tablo: "DATA_TeminDosyasi",
    sutun: "onaylayan_personel_unvan",
    aciklama: "Harcama Yetkilisi Ünvanı",
  },
  hazirlayanPersonelAdi: {
    tablo: "DATA_TeminDosyasi",
    sutun: "onaylayan_personel_ad",
    aciklama: "Harcama Yetkilisi",
  },
  hazirlayanPersonelUnvan: {
    tablo: "DATA_TeminDosyasi",
    sutun: "onaylayan_personel_unvan",
    aciklama: "Harcama Yetkilisi Ünvanı",
  },
  butceKodu: { aciklama: 'Şablon alanı (butceKodu)' },
  idareAdi: { aciklama: 'Şablon alanı (idareAdi)' },
  konu: { aciklama: 'Şablon alanı (konu)' },
  kullanilabilirOdenek: {
    tablo: "DATA_TeminDosyasi",
    sutun: "kullanilabilir_odenek",
    aciklama: "Kullanılabilir Ödenek (Mali Hizmetler cevabı)",
  },
  muhatapBirim: {
    tablo: "TANIM_Kurum",
    sutun: "muhasebe_birim_adi",
    aciklama: "Muhatap / Muhasebe Birimi (Kurum Genel Ayarı)",
  },
  muhasebeBirimAdi: {
    tablo: "TANIM_Kurum",
    sutun: "muhasebe_birim_adi",
    aciklama: "Kurum Genel Muhasebe Birimi Adı",
  },
  muhasebeBirimi: {
    tablo: "TANIM_Kurum",
    sutun: "muhasebe_birim_adi",
    aciklama: "Muhasebe Birimi",
  },
  odenekTertibi: {
    tablo: "DATA_TeminDosyasi",
    sutun: "butce_tertibi",
    aciklama: "Bütçe Tertibi (Mali Hizmetler cevabı)",
  },
  odenekTutari: {
    tablo: "DATA_TeminDosyasi",
    sutun: "kullanilabilir_odenek",
    aciklama: "Kullanılabilir Ödenek Tutarı",
  },
  sunumMakami: { aciklama: 'Şablon alanı (sunumMakami)' },
};

export const ButceSorgusuMapping = dataMapping;
