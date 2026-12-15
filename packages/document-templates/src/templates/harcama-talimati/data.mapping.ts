import type { ProcessMapping } from '../../resolver/types';

export const dataMapping: ProcessMapping = {
  detsisNo: {
    tablo: 'TANIM_Kurum',
    sutun: 'detsis_kodu',
    aciklama: 'Kurum DETSİS Numarası'
  },
  sayisi: {
    tablo: 'DATA_TeminDosyasi',
    sutun: 'temin_no',
    aciklama: 'Temin Numarası'
  },
  evrakSayisi: {
    tablo: 'DATA_TeminDosyasi',
    sutun: 'evrak_sayisi',
    aciklama:
      'E-DETSİS-SDP-NO standart formatına uygun resmi evrak sayısı (örn: E-10234521-934.01-0001)'
  },
  dosyaTarihi: {
    tablo: 'DATA_TeminDosyasi',
    sutun: 'dosya_tarihi',
    aciklama: 'Dosya Tarihi'
  },
  tarih: {
    tablo: 'DATA_TeminDosyasi',
    sutun: 'dosya_acilis_tarihi',
    aciklama: 'Onay Tarihi'
  },
  idareAdi: {
    tablo: 'TANIM_Kurum',
    sutun: 'kurum_adi',
    aciklama: 'İdare Adı'
  },
  gerekce: {
    tablo: 'DATA_TeminDosyasi',
    sutun: 'isin_aciklamasi',
    aciklama: 'Alımın Gerekçesi ve Hukuki Dayanağı'
  },
  isAdi: {
    tablo: 'DATA_TeminDosyasi',
    sutun: 'konu',
    aciklama: 'İşin Adı'
  },
  sure: {
    tablo: 'DATA_TeminDosyasi',
    sutun: 'teslim_gun',
    aciklama: 'İşin Süresi'
  },
  teminSekli: {
    tablo: 'DATA_TeminDosyasi',
    sutun: 'ihale_sekli',
    aciklama: 'Temin Åekli / Usulü'
  },
  yaklasikMaliyet: {
    tablo: 'DATA_TeminDosyasi',
    sutun: 'yaklasik_maliyet',
    aciklama: 'Yaklaşık Maliyet'
  },
  odenekTutari: {
    tablo: 'DATA_TeminDosyasi',
    sutun: 'odenek_tutari',
    aciklama: 'Ödenek Tutarı'
  },
  butceTertibi: {
    tablo: 'DATA_TeminDosyasi',
    sutun: 'butce_tertibi',
    aciklama: 'Bütçe Tertibi'
  },
  aciklama: {
    tablo: 'DATA_TeminDosyasi',
    sutun: 'isin_aciklamasi',
    aciklama: 'İşin Açıklaması'
  },
  teklifEdenPersonelAdi: {
    tablo: 'DATA_TeminDosyasi',
    sutun: 'hazirlayan_personel_ad',
    aciklama: 'Teklif Eden Yetkili'
  },
  teklifEdenPersonelUnvan: {
    tablo: 'DATA_TeminDosyasi',
    sutun: 'hazirlayan_personel_unvan',
    aciklama: 'Teklif Eden Yetkili Ünvanı'
  },
  gerceklestirmeGorevlisiAdi: {
    tablo: 'DATA_TeminKomisyon',
    sutun: 'ad_soyad',
    aciklama: 'Gerçekleştirme Görevlileri'
  },
  gerceklestirmeGorevlisiUnvan: {
    tablo: 'DATA_TeminKomisyon',
    sutun: 'unvan',
    aciklama: 'Gerçekleştirme Görevlisi Ünvanı'
  },
  hazirlayanPersonelAdi: {
    tablo: 'DATA_TeminDosyasi',
    sutun: 'hazirlayan_personel_ad',
    aciklama: 'Hazırlayan Personel'
  },
  hazirlayanPersonelUnvan: {
    tablo: 'DATA_TeminDosyasi',
    sutun: 'hazirlayan_personel_unvan',
    aciklama: 'Hazırlayan Personel Ünvanı'
  },
  onaylayanPersonelAdi: {
    tablo: 'DATA_TeminDosyasi',
    sutun: 'onaylayan_personel_ad',
    aciklama: 'Harcama Yetkilisi / Onaylayan Yetkili'
  },
  onaylayanPersonelUnvan: {
    tablo: 'DATA_TeminDosyasi',
    sutun: 'onaylayan_personel_unvan',
    aciklama: 'Onaylayan Personel Ünvanı'
  },
  mutemetAdi: {
    tablo: 'DATA_TeminKomisyon',
    sutun: 'ad_soyad',
    aciklama: 'Harcama Yetkilisi Mutemedi / Muhasebe Yetkilisi'
  },
  mutemetUnvan: {
    tablo: 'DATA_TeminKomisyon',
    sutun: 'unvan',
    aciklama: 'Mutemet Ünvanı'
  },
  muhasebeYetkilisiAdi: {
    tablo: 'DATA_TeminKomisyon',
    sutun: 'ad_soyad',
    aciklama: 'Muhasebe Yetkilisi'
  },
  fiyatKomisyonu: {
    tablo: 'DATA_TeminKomisyon',
    sutun: '*',
    aciklama: 'Piyasa Fiyat Araştırması Görevlileri ve İdari Yetkililer'
  },
  baskanAdi: { aciklama: 'Şablon alanı (baskanAdi)' },
  gerceklestirmeGorevlileri: { aciklama: 'Şablon alanı (gerceklestirmeGorevlileri)' },
  gerceklestirmeGorevlisiUnvani: { aciklama: 'Şablon alanı (gerceklestirmeGorevlisiUnvani)' },
  harcamaYetkilisiAdi: { aciklama: 'Şablon alanı (harcamaYetkilisiAdi)' },
  harcamaYetkilisiUnvan: { aciklama: 'Şablon alanı (harcamaYetkilisiUnvan)' },
  harcamaYetkilisiUnvani: { aciklama: 'Şablon alanı (harcamaYetkilisiUnvani)' },
  ihaleSekli: { aciklama: 'Şablon alanı (ihaleSekli)' },
  isTutari: { aciklama: 'Şablon alanı (isTutari)' },
  isinAciklamasi: { aciklama: 'Şablon alanı (isinAciklamasi)' },
  isinAdi: { aciklama: 'Şablon alanı (isinAdi)' },
  kanunMaddesi: { aciklama: 'Şablon alanı (kanunMaddesi)' },
  konu: { aciklama: 'Şablon alanı (konu)' },
  maddeNo: { aciklama: 'Şablon alanı (maddeNo)' },
  miktar: { aciklama: 'Şablon alanı (miktar)' },
  muhasebeYetkilisi: { aciklama: 'Şablon alanı (muhasebeYetkilisi)' },
  olurTarihi: { aciklama: 'Şablon alanı (olurTarihi)' },
  sunumTarihi: { aciklama: 'Şablon alanı (sunumTarihi)' },
};

export const HarcamaTalimatiMapping = dataMapping;
