import type { ProcessMapping } from '../../resolver/types';

export const dataMapping: ProcessMapping = {
  antetSatirlari: {
    tablo: 'TANIM_Kurum',
    sutun: 'kurum_anteti',
    aciklama: 'Dosyanın antet satırları'
  },
  dosyaKonusu: {
    deger: 'Son Alım Fiyat Cetveli',
    aciklama: 'Belgenin konusu'
  },
  evrakSayisi: {
    tablo: 'DATA_TeminDosyasi',
    sutun: 'evrak_sayisi',
    aciklama: 'DETSİS No - Yıl - Dosya No birleşimi'
  },
  tarih: {
    tablo: 'DATA_TeminDosyasi',
    sutun: 'dosya_acilis_tarihi',
    aciklama: 'Dosya tarihi'
  },
  kurumIci: {
    deger: true,
    aciklama: 'Kurum içi mi?'
  },
  kurumAdres: {
    tablo: 'TANIM_Kurum',
    sutun: 'adres',
    varsayilan: '[Adres Belirtilmedi]',
    aciklama: 'Kurum adresi'
  },
  kurumTelefon: {
    tablo: 'TANIM_Kurum',
    sutun: 'telefon',
    varsayilan: '[Telefon Belirtilmedi]',
    aciklama: 'Kurum telefonu'
  },
  kurumWeb: {
    tablo: 'TANIM_Kurum',
    sutun: 'web_sitesi',
    varsayilan: '[Web Adresi Belirtilmedi]',
    aciklama: 'Kurum web sitesi'
  },
  kurumEposta: {
    tablo: 'TANIM_Kurum',
    sutun: 'eposta',
    varsayilan: '[E-Posta Belirtilmedi]',
    aciklama: 'Kurum e-posta adresi'
  },
  kurumKep: {
    tablo: 'TANIM_Kurum',
    sutun: 'kep_adresi',
    varsayilan: '[Kep Adresi Belirtilmedi]',
    aciklama: 'Kurum kep adresi'
  },
  hazirlayanPersonelAdi: {
    tablo: 'TANIM_Personel',
    sutun: 'ad_soyad',
    aciklama: 'Hazırlayan personelin adı soyadı'
  },
  hazirlayanPersonelUnvan: {
    tablo: 'TANIM_Personel',
    sutun: 'unvan',
    aciklama: 'Hazırlayan personelin ünvanı'
  },
  hazirlayanTelefon: {
    tablo: 'TANIM_Personel',
    sutun: 'telefon',
    varsayilan: '',
    aciklama: 'Hazırlayan personelin telefonu'
  },
  hazirlayanEposta: {
    tablo: 'TANIM_Personel',
    sutun: 'eposta',
    varsayilan: '',
    aciklama: 'Hazırlayan personelin e-postası'
  },
  kontrolEdenPersonelAdi: {
    tablo: 'TANIM_Personel',
    sutun: 'ad_soyad',
    aciklama: 'Kontrol eden personelin adı soyadı'
  },
  kontrolEdenPersonelUnvan: {
    tablo: 'TANIM_Personel',
    sutun: 'unvan',
    aciklama: 'Kontrol eden personelin ünvanı'
  },
  fiyatKalemleri: {
    tablo: 'DATA_TeminKalem',
    sutun: '*',
    iliskili_id: 'temin_dosya_id',
    altEslestirme: {
      siraNo: 'sira_no',
      malzemeKodu: 'tasinir_kodu',
      malzemeAdi: 'kalem_adi',
      ozelligi: 'aciklama',
      birimi: 'birim',
      kdvOrani: 'kdv_orani',
      miktar: 'miktar'
    },
    aciklama: 'Son alım fiyat cetveli kalemleri'
  },
  baskanAdi: { aciklama: 'Şablon alanı (baskanAdi)' },
  baskanUnvan: { aciklama: 'Şablon alanı (baskanUnvan)' },
  bilgiNotuAlt: { aciklama: 'Şablon alanı (bilgiNotuAlt)' },
  bilgiNotuUst: { aciklama: 'Şablon alanı (bilgiNotuUst)' },
  birimAmiriAdi: { aciklama: 'Şablon alanı (birimAmiriAdi)' },
  birimAmiriUnvan: { aciklama: 'Şablon alanı (birimAmiriUnvan)' },
  genelToplam: { aciklama: 'Şablon alanı (genelToplam)' },
  harcamaYetkilisiAdi: { aciklama: 'Şablon alanı (harcamaYetkilisiAdi)' },
  harcamaYetkilisiUnvan: { aciklama: 'Şablon alanı (harcamaYetkilisiUnvan)' },
  hazirlayanAdi: { aciklama: 'Şablon alanı (hazirlayanAdi)' },
  hazirlayanUnvan: { aciklama: 'Şablon alanı (hazirlayanUnvan)' },
  ihtiyacKalemleri: { aciklama: 'Şablon alanı (ihtiyacKalemleri)' },
  isinAdi: { aciklama: 'Şablon alanı (isinAdi)' },
  kontrolEdenAdi: { aciklama: 'Şablon alanı (kontrolEdenAdi)' },
  kontrolEdenUnvan: { aciklama: 'Şablon alanı (kontrolEdenUnvan)' },
  personelAdi: { aciklama: 'Şablon alanı (personelAdi)' },
  personelUnvan: { aciklama: 'Şablon alanı (personelUnvan)' },
  sunanPersonelAdi: { aciklama: 'Şablon alanı (sunanPersonelAdi)' },
  sunanPersonelUnvan: { aciklama: 'Şablon alanı (sunanPersonelUnvan)' },
  talepEdenPersonelAdi: { aciklama: 'Şablon alanı (talepEdenPersonelAdi)' },
  talepEdenPersonelUnvan: { aciklama: 'Şablon alanı (talepEdenPersonelUnvan)' },
  yiUfeEkiAciklama: { aciklama: 'Şablon alanı (yiUfeEkiAciklama)' },
  yiUfeEkiGoster: { aciklama: 'Şablon alanı (yiUfeEkiGoster)' },
  yiUfeEndeksleri: { aciklama: 'Şablon alanı (yiUfeEndeksleri)' },
  yiUfeHedefAy: { aciklama: 'Şablon alanı (yiUfeHedefAy)' },
  yiUfeHedefYil: { aciklama: 'Şablon alanı (yiUfeHedefYil)' },
};

export const SonAlimFiyatCetveliMapping = dataMapping;
