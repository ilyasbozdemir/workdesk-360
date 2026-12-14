import type { ProcessMapping } from '../../resolver/types';

export const dataMapping: ProcessMapping = {
  isinAdi: { tablo: "DATA_TeminDosyasi", sutun: "konu", aciklama: "İşin Adı" },
  dosyaKonusu: {
    tablo: "DATA_TeminDosyasi",
    sutun: "konu",
    aciklama: "Dosya Konusu",
  },
  kurumAdi: { tablo: "TANIM_Kurum", sutun: "kurum_adi", aciklama: "Kurum Adı" },
  sozlesmeTarihi: {
    tablo: "DATA_TeminDosyasi",
    sutun: "sozlesme_tarihi",
    aciklama: "Sözleşme Tarihi",
  },
  sozlesmeBedeli: {
    varsayilan: "",
    aciklama: "Sözleşme Bedeli (kazanan tekliften hesaplanır)",
  },
  bitimItibarTarihi: { aciklama: 'Şablon alanı (bitimItibarTarihi)' },
  geciciKabulItibarTarihi: { aciklama: 'Şablon alanı (geciciKabulItibarTarihi)' },
  incelemeTarihAraligi: { aciklama: 'Şablon alanı (incelemeTarihAraligi)' },
  isinBitirildigiTarih: { aciklama: 'Şablon alanı (isinBitirildigiTarih)' },
  isinSuresiGun: { aciklama: 'Şablon alanı (isinSuresiGun)' },
  komisyon: { aciklama: 'Şablon alanı (komisyon)' },
  kusurVeNoksanlar: { aciklama: 'Şablon alanı (kusurVeNoksanlar)' },
  makamOluruTarihi: { aciklama: 'Şablon alanı (makamOluruTarihi)' },
  nushaSayisi: { aciklama: 'Şablon alanı (nushaSayisi)' },
  onayMakami: { aciklama: 'Şablon alanı (onayMakami)' },
  sozlesmeyeGoreBitisTarihi: { aciklama: 'Şablon alanı (sozlesmeyeGoreBitisTarihi)' },
  sureUzatimiDahilBitisTarihi: { aciklama: 'Şablon alanı (sureUzatimiDahilBitisTarihi)' },
  varsaSureUzatimlari: { aciklama: 'Şablon alanı (varsaSureUzatimlari)' },
  yukleniciFirma: { aciklama: 'Şablon alanı (yukleniciFirma)' },
};

export const Kik049YapimGeciciKabulTutanagiMapping = dataMapping;
