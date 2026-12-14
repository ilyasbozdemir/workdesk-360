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
  geciciKabulItibarTarihi: { aciklama: 'Şablon alanı (geciciKabulItibarTarihi)' },
  geciciKabulTarihi: { aciklama: 'Şablon alanı (geciciKabulTarihi)' },
  incelemeTarihAraligi: { aciklama: 'Şablon alanı (incelemeTarihAraligi)' },
  isinBitirildigiTarih: { aciklama: 'Şablon alanı (isinBitirildigiTarih)' },
  isinSuresiGun: { aciklama: 'Şablon alanı (isinSuresiGun)' },
  kesinKabulZamaniTarihi: { aciklama: 'Şablon alanı (kesinKabulZamaniTarihi)' },
  komisyon: { aciklama: 'Şablon alanı (komisyon)' },
  kusurVeNoksanlar: { aciklama: 'Şablon alanı (kusurVeNoksanlar)' },
  makamOnayiTarihi: { aciklama: 'Şablon alanı (makamOnayiTarihi)' },
  nushaSayisi: { aciklama: 'Şablon alanı (nushaSayisi)' },
  onayMakami: { aciklama: 'Şablon alanı (onayMakami)' },
  sozlesmeyeGoreBitimTarihi: { aciklama: 'Şablon alanı (sozlesmeyeGoreBitimTarihi)' },
  teminatSuresi: { aciklama: 'Şablon alanı (teminatSuresi)' },
  uzatilmisSurelereGoreBitisTarihi: { aciklama: 'Şablon alanı (uzatilmisSurelereGoreBitisTarihi)' },
  varsaGeciciKabuldenOncekiSureUzatimi: { aciklama: 'Şablon alanı (varsaGeciciKabuldenOncekiSureUzatimi)' },
  varsaGeciciKabuldenSonrakiSureUzatimi: { aciklama: 'Şablon alanı (varsaGeciciKabuldenSonrakiSureUzatimi)' },
  yukleniciFirma: { aciklama: 'Şablon alanı (yukleniciFirma)' },
};

export const Kik051YapimKesinKabulTutanagiMapping = dataMapping;
