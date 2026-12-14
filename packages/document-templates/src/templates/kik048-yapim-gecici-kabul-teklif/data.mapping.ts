import type { ProcessMapping } from '../../resolver/types';

export const dataMapping: ProcessMapping = {
  isinAdi: { tablo: "DATA_TeminDosyasi", sutun: "konu", aciklama: "İşin Adı" },
  dosyaKonusu: {
    tablo: "DATA_TeminDosyasi",
    sutun: "konu",
    aciklama: "Dosya Konusu",
  },
  sozlesmeTarihi: {
    tablo: "DATA_TeminDosyasi",
    sutun: "temin_tarihi",
    aciklama: "Sözleşme / Temin Tarihi",
  },
  sozlesmeBedeli: {
    varsayilan: "",
    aciklama: "Sözleşme Bedeli (kazanan tekliften hesaplanır)",
  },
  sozlesmeyeGoreBitisTarihi: {
    tablo: "DATA_TeminDosyasi",
    sutun: "teslim_tarihi",
    aciklama: "Sözleşmeye Göre Bitiş Tarihi",
  },
  gorevliler: { aciklama: 'Şablon alanı (gorevliler)' },
  isinBitirildigiTarih: { aciklama: 'Şablon alanı (isinBitirildigiTarih)' },
  isinSuresiGun: { aciklama: 'Şablon alanı (isinSuresiGun)' },
  kabuleHazirDurumu: { aciklama: 'Şablon alanı (kabuleHazirDurumu)' },
  komisyon: { aciklama: 'Şablon alanı (komisyon)' },
  onIncelemeTarihi: { aciklama: 'Şablon alanı (onIncelemeTarihi)' },
  sureUzatimiDahilBitisTarihi: { aciklama: 'Şablon alanı (sureUzatimiDahilBitisTarihi)' },
  talimatVerenMakam: { aciklama: 'Şablon alanı (talimatVerenMakam)' },
  tamamlanmaDurumu: { aciklama: 'Şablon alanı (tamamlanmaDurumu)' },
  varsaSureUzatimlari: { aciklama: 'Şablon alanı (varsaSureUzatimlari)' },
  yukleniciDilekceTarihi: { aciklama: 'Şablon alanı (yukleniciDilekceTarihi)' },
  yukleniciFirma: { aciklama: 'Şablon alanı (yukleniciFirma)' },
};

export const Kik048YapimGeciciKabulTeklifMapping = dataMapping;
