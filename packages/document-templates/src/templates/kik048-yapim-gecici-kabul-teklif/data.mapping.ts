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
};

export const Kik048YapimGeciciKabulTeklifMapping = dataMapping;
