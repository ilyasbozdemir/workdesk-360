import type { ProcessMapping } from '../../resolver/types';

export const dataMapping: ProcessMapping = {
  antetSatirlari: {
    tablo: "TANIM_Kurum",
    sutun: "kurum_anteti",
    aciklama: "Kurum Anteti",
  },
  kurumAdi: { tablo: "TANIM_Kurum", sutun: "kurum_adi", aciklama: "Kurum Adı" },
  dosyaKonusu: { deger: "Ödeme Yazısı", aciklama: "Belge Başlığı / Konusu" },
  evrakSayisi: {
    tablo: "DATA_TeminDosyasi",
    sutun: "evrak_sayisi",
    aciklama: "Evrak Sayısı",
  },
  dosyaTarihi: {
    tablo: "DATA_TeminDosyasi",
    sutun: "dosya_acilis_tarihi",
    aciklama: "Dosya Tarihi",
  },
  isinAdi: { tablo: "DATA_TeminDosyasi", sutun: "konu", aciklama: "İşin Adı" },
  muhasebeYetkilisiAdi: { aciklama: 'Muhasebe Yetkilisi (komisyon/context)' },
  muhasebeYetkilisiUnvan: { aciklama: 'Muhasebe Yetkilisi Ünvanı (komisyon/context)' },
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
  butceKodu: {
    tablo: "DATA_TeminDosyasi",
    sutun: "ekonomik_kod",
    aciklama: "Bütçe / Ekonomik Kod",
  },
  harcamaKalemi: {
    tablo: "DATA_TeminDosyasi",
    sutun: "butce_kodu",
    aciklama: "Harcama Kalemi / Bütçe Kodu",
  },
  makamAdi: {
    tablo: "DATA_TeminDosyasi",
    sutun: "sunulacak_makam",
    aciklama: "Sunulacak Makam",
  },
  yukleniciFirma: {
    tablo: "DATA_TeminDosyasi",
    sutun: "firma_id",
    iliskiliTablo: "TANIM_Firma",
    iliskiliSutun: "unvan",
    varsayilan: "",
    aciklama: "Alacaklı / Yüklenici Firma Unvanı",
  },
  sablonTercihleri: {
    tablo: "DATA_TeminDosyasi",
    sutun: "sablon_tercihleri",
    aciklama: "4. Adım Kabul ve Fatura Verisi",
  },
  genelToplam: { aciklama: 'Şablon alanı (genelToplam)' },
  kdvDahilToplam: { aciklama: 'Şablon alanı (kdvDahilToplam)' },
  neyimizin: { aciklama: 'Şablon alanı (neyimizin)' },
};

export const OdemeYazisiMapping = dataMapping;

export const OdemeEmriBelgesiMapping: ProcessMapping = {
  kurumAdi: { tablo: "TANIM_Kurum", sutun: "kurum_adi", aciklama: "Kurum Adı" },
  dosyaKonusu: {
    deger: "Ödeme Emri Belgesi",
    aciklama: "Belge Başlığı / Konusu",
  },
  butceYili: {
    tablo: "DATA_TeminDosyasi",
    sutun: "butce_yili",
    aciklama: "Bütçe Yılı",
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
  onaylayanPersonelAdi: {
    tablo: "DATA_TeminDosyasi",
    sutun: "onaylayan_personel_ad",
    aciklama: "Onaylayan Yetkili",
  },
  onaylayanPersonelUnvan: {
    tablo: "DATA_TeminDosyasi",
    sutun: "onaylayan_personel_unvan",
    aciklama: "Onaylayan Yetkili Ünvanı",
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
  gerceklestirmeGorevlisiAdi: {
    tablo: "DATA_TeminDosyasi",
    sutun: "hazirlayan_personel_ad",
    aciklama: "Gerçekleştirme Görevlisi",
  },
  gerceklestirmeGorevlisiUnvan: {
    tablo: "DATA_TeminDosyasi",
    sutun: "hazirlayan_personel_unvan",
    aciklama: "Gerçekleştirme Görevlisi Ünvanı",
  },
};
