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
  sonTeklifVermeTarihi: {
    tablo: "DATA_TeminDosyasi",
    sutun: "son_teklif_verme_tarihi",
    aciklama: "Son Teklif Verme Tarihi",
  },
  sonTeklifVermeSaati: {
    tablo: "DATA_TeminDosyasi",
    sutun: "son_teklif_verme_tarihi",
    aciklama: "Son Teklif Verme Saati",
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
  kurumAdres: {
    tablo: "TANIM_Kurum",
    sutun: "adres",
    aciklama: "Kurum Adresi",
  },
  kurumTelefon: {
    tablo: "TANIM_Kurum",
    sutun: "telefon",
    aciklama: "Kurum Telefonu",
  },
  kurumWeb: {
    tablo: "TANIM_Kurum",
    sutun: "web_sitesi",
    aciklama: "Kurum Web Sitesi",
  },
  kurumEposta: {
    tablo: "TANIM_Kurum",
    sutun: "eposta",
    aciklama: "Kurum E-Posta",
  },
  kurumKep: {
    tablo: "TANIM_Kurum",
    sutun: "kep_adresi",
    aciklama: "Kurum KEP Adresi",
  },
  kurumIci: { deger: false },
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
  taahhutMetni: {
    deger:
      "Yukarıda belirtilen ve idarenizce satın alınacak olan malların / hizmetlerin cinsi, özellikleri, miktarı ve diğer şartlarını okudum. KDV hariç yukarıda yazılı toplam bedelle vermeyi kabul ve taahhüt ediyorum.",
    aciklama: "Taahhüt Metni",
  },
  aciklama: { aciklama: "Açıklama Notu" },
  dosyaKonusu: { aciklama: "Dosya Konusu" },
  dosyaNo: { aciklama: "Dosya Numarası" },
  teminNo: { aciklama: "Temin Numarası" },
  firmaId: { aciklama: "Muhatap Firma ID" },
  firmaUnvani: { aciklama: "Firma Unvanı" },
  firmaAdresi: { aciklama: "Firma Adresi" },
  firmaSehir: { aciklama: "Firma İl / İlçe" },
  firmaVergiNo: { aciklama: "Firma Vergi No" },
  vergiNo: { aciklama: "Vergi Dairesi / No" },
  tebligatAdresi: { aciklama: "Tebligat Adresi" },
  telefonFaks: { aciklama: "Telefon / Faks" },
  eposta: { aciklama: "E-Posta" },
  selectedFirma: { aciklama: "Seçili Firma" },
  sonTeklifTarihi: { aciklama: "Son Teklif Tarihi" },
  teklifSahibi: { aciklama: "Teklif Sahibi" },
  toplamTutar: { aciklama: "Toplam Tutar" },
};
