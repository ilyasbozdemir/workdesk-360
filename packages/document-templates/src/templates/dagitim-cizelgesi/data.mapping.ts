import type { ProcessMapping } from "../../resolver/types";

export const dataMapping: ProcessMapping = {
  antetSatirlari: {
    tablo: "TANIM_Kurum",
    sutun: "kurum_anteti",
    aciklama: "Kurum Anteti",
  },
  idareAdi: {
    tablo: "TANIM_Kurum",
    sutun: "kurum_adi",
    aciklama: "İdarenin Adı",
  },
  dogrudanTeminNo: {
    tablo: "DATA_TeminDosyasi",
    sutun: "temin_no",
    aciklama: "Doğrudan Temin Numarası",
  },
  isinAdi: {
    tablo: "DATA_TeminDosyasi",
    sutun: "konu",
    aciklama: "İşin Adı",
  },
  alimTuru: {
    tablo: "DATA_TeminDosyasi",
    sutun: "alim_turu",
    aciklama: "Alım Türü (Mal / Hizmet / Yapım / Danışmanlık)",
  },
  kurumIci: { deger: true },
  ihtiyacKalemleri: {
    tablo: "DATA_TeminKalem",
    sutun: "*",
    iliskili_id: "temin_dosya_id",
    altEslestirme: {
      malzemeAdi: "kalem_adi",
      ozelligi: "aciklama",
      birimi: "birim",
      miktar: "miktar",
    },
  },
  firmalar: {
    tablo: "DATA_TeminFirma",
    sutun: "*",
    iliskili_id: "temin_dosya_id",
    altEslestirme: {
      unvan: "firma_unvani",
    },
  },
  dosyaKonusu: { aciklama: "Dosya Konusu" },
  dosyaNo: { aciklama: "Dosya Numarası" },
  teminNo: { aciklama: "Temin Numarası" },
  kalemSayisi: { aciklama: "Toplam Kalem Sayısı" },
  alimTuruEtiketi: { aciklama: "Alım Türü Etiketi" },
  satirSayisi: { aciklama: "Çizelge Satır Sayısı" },
  satirlar: { aciklama: "Dağıtım Çizelgesi Satırları" },
  teslimBeyanMetni: { aciklama: "Alt Teslim Alma Beyan Metni" },
};
