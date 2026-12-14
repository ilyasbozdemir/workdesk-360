import type { ProcessMapping } from '../../resolver/types';

export const dataMapping: ProcessMapping = {
  antetSatirlari: {
    tablo: 'TANIM_Kurum',
    sutun: 'kurum_anteti',
    aciklama: 'Kurum Anteti',
  },
  kurumAdi: { tablo: 'TANIM_Kurum', sutun: 'kurum_adi', aciklama: 'Kurum Adı' },
  butceYili: {
    tablo: 'DATA_TeminDosyasi',
    sutun: 'butce_yili',
    aciklama: 'Bütçe Yılı',
  },
  dosyaTarihi: {
    tablo: 'DATA_TeminDosyasi',
    sutun: 'dosya_acilis_tarihi',
    aciklama: 'Dosya Tarihi',
  },
  alimTuru: {
    tablo: 'DATA_TeminDosyasi',
    sutun: 'tur',
    aciklama: 'Alım Türü',
  },
  teminSekli: {
    tablo: 'DATA_TeminDosyasi',
    sutun: 'ihale_usulu',
    aciklama: 'Alım Usulü',
  },
  isAdi: {
    tablo: 'DATA_TeminDosyasi',
    sutun: 'konu',
    aciklama: 'İşin Adı / Konusu',
  },
  isinAciklamasi: {
    tablo: 'DATA_TeminDosyasi',
    sutun: 'isin_aciklamasi',
    aciklama: 'İşin Açıklaması / Gerekçesi',
  },
  yaklasikMaliyet: {
    tablo: 'DATA_TeminDosyasi',
    sutun: 'yaklasik_maliyet',
    aciklama: 'Yaklaşık Maliyet',
  },
  sozlesmeBedeli: {
    varsayilan: '',
    aciklama: 'Sözleşme / Teklif Bedeli (kazanan tekliften hesaplanır)',
  },
  toplamTutar: {
    varsayilan: '',
    aciklama: 'Toplam Tutar (kazanan tekliften hesaplanır)',
  },
  firmaAdi: {
    varsayilan: '',
    aciklama: 'Yüklenici Firma Adı (kazanan firmadan çözümlenir)',
  },
  firmaVkn: {
    varsayilan: '',
    aciklama: 'Yüklenici Firma VKN / TCKN (kazanan firmadan çözümlenir)',
  },
  kdvOrani: {
    tablo: 'DATA_TeminDosyasi',
    sutun: 'kdv',
    varsayilan: '20',
    aciklama: 'KDV Oranı (%)',
  },
  solLogo: {
    tablo: 'TANIM_Kurum',
    sutun: 'logo_sol',
    aciklama: 'Sol Logo (Base64)',
  },
  sagLogo: {
    tablo: 'TANIM_Kurum',
    sutun: 'logo_sag',
    aciklama: 'Sağ Logo (Base64)',
  },
};

export const DogrudanTeminDosyasiMapping = dataMapping;
