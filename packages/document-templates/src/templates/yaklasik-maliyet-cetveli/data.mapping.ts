import type { ProcessMapping } from '../../resolver/types';

export const dataMapping: ProcessMapping = {
  antetSatirlari: {
    tablo: 'TANIM_Kurum',
    sutun: 'kurum_anteti',
    aciklama: 'Kurum Anteti'
  },
  kurumUst: {
    tablo: 'TANIM_Kurum',
    sutun: 'ust_kurum_adi',
    aciklama: 'Üst İdari Birim'
  },
  kurumAdi: {
    tablo: 'TANIM_Kurum',
    sutun: 'kurum_adi',
    aciklama: 'Kurum Adı'
  },
  mudurluk: {
    tablo: 'TANIM_Kurum',
    sutun: 'makam_adi',
    aciklama: 'Müdürlük / Makam'
  },
  isAdi: {
    tablo: 'DATA_TeminDosyasi',
    sutun: 'konu',
    aciklama: 'İşin Adı'
  },
  maliyetCetveliTarihi: {
    tablo: 'DATA_TeminDosyasi',
    sutun: 'maliyet_cetveli_tarihi',
    aciklama: 'Maliyet Cetveli Düzenleme Tarihi'
  },
  tarih: {
    tablo: 'DATA_TeminDosyasi',
    sutun: 'maliyet_cetveli_tarihi',
    aciklama: 'Maliyet Cetveli Düzenleme Tarihi'
  },
  dosyaTarihi: {
    tablo: 'DATA_TeminDosyasi',
    sutun: 'dosya_acilis_tarihi',
    aciklama: 'Dosya Tarihi'
  },
  genelToplam: {
    tablo: 'DATA_TeminDosyasi',
    sutun: 'yaklasik_maliyet',
    aciklama: 'Genel Yaklaşık Maliyet Toplamı'
  },
  baskanAdi: {
    tablo: 'DATA_TeminDosyasi',
    sutun: 'onay_personel_id',
    iliskiliTablo: 'TANIM_Personel',
    iliskiliSutun: 'ad_soyad',
    aciklama: 'Onaylayan Yetkili (Harcama Yetkilisi)'
  },
  baskanUnvan: {
    tablo: 'DATA_TeminDosyasi',
    sutun: 'onay_personel_id',
    iliskiliTablo: 'TANIM_Personel',
    iliskiliSutun: 'unvan',
    aciklama: 'Onaylayan Personel Ünvanı'
  },
  ihtiyacKalemleri: {
    tablo: 'DATA_TeminKalem',
    sutun: '*',
    iliskili_id: 'temin_dosya_id',
    altEslestirme: {
      siraNo: 'id',
      malzemeAdi: 'kalem_adi',
      ozelligi: 'aciklama',
      birimi: 'birim',
      miktar: 'miktar'
    },
    aciklama: 'Yaklaşık Maliyet Malzeme Kalemleri'
  },
  firmalar: {
    tablo: 'DATA_TeminFirma',
    sutun: '*',
    iliskili_id: 'temin_dosya_id',
    aciklama: 'Firma Listesi'
  },
  komisyon: {
    tablo: 'DATA_TeminKomisyon',
    sutun: '*',
    iliskili_id: 'temin_dosya_id',
    altEslestirme: {
      adSoyad: 'ad_soyad',
      unvan: 'unvan',
      gorevi: 'gorevi'
    },
    aciklama: 'Piyasa Fiyat Araştırma Görevlileri'
  },
  hesaplamaEsasi: {
    tablo: 'DATA_TeminDosyasi',
    sutun: 'hesaplama_esasi',
    aciklama: 'Hesaplama Esasi'
  },
  hesaplamaEsasiText: { aciklama: 'Hesaplama esası açıklama metni' },
  showOlurBlock: { aciklama: 'Olur bloğu gösterim bayrağı' },
  olurTarihi: { aciklama: 'Olur tarihi' },
  fiyatArastirmaGorevlileri: { aciklama: 'Piyasa Fiyat Araştırma Görevlileri' },
  fiyatKomisyonu: { aciklama: 'Fiyat Araştırma Komisyonu' },
  gorevlendirilenler: { aciklama: 'Görevlendirilen Personeller' },
  komisyonUyeleri: { aciklama: 'Komisyon Üyeleri' },
  piyasaFiyatArastirmaKomisyonu: { aciklama: 'Piyasa Fiyat Araştırma Komisyonu' },
  harcamaYetkilisiAdi: { aciklama: 'Harcama Yetkilisi Adı' },
  harcamaYetkilisiUnvan: { aciklama: 'Harcama Yetkilisi Unvanı' },
  firmaToplamlari: { aciklama: 'Firma Teklif Toplamları' },
  firmaToplamlariDetay: { aciklama: 'Firma Teklif Toplamları Detayı' },
  yaklasikMaliyet: { tablo: 'DATA_TeminDosyasi', sutun: 'yaklasik_maliyet', aciklama: 'Yaklaşık Maliyet' },
  invitedFirms: { aciklama: 'Davet Edilen Firmalar' },
  fileFirms: { aciklama: 'Dosya Firmaları' },
  istekliler: { aciklama: 'İstekli Firmalar' },
  calculatedTeklifler: { aciklama: 'Hesaplanmış Teklif Özeti' },
  isinAdi: { tablo: 'DATA_TeminDosyasi', sutun: 'konu', aciklama: 'İşin Adı' },
  dosyaKonusu: { tablo: 'DATA_TeminDosyasi', sutun: 'konu', aciklama: 'Dosya Konusu' },
};

export const YaklasikMaliyetCetveliMapping = dataMapping;
