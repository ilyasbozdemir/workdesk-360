import type { ProcessMapping } from '../../resolver/types';

export const dataMapping: ProcessMapping = {
  antetSatirlari: {
    tablo: "TANIM_Kurum",
    sutun: "kurum_anteti",
    aciklama: "Kurum Anteti",
  },
  kurumAdi: { tablo: "TANIM_Kurum", sutun: "kurum_adi", aciklama: "Kurum Adı" },
  evrakSayisi: {
    tablo: "DATA_TeminDosyasi",
    sutun: "evrak_sayisi",
    aciklama: "Evrak Sayısı",
  },
  baskanAdi: {
    tablo: "DATA_TeminDosyasi",
    sutun: "onaylayan_personel_ad",
    aciklama: "Onaylayan Yetkili",
  },
  baskanUnvan: {
    tablo: "DATA_TeminDosyasi",
    sutun: "onaylayan_personel_unvan",
    aciklama: "Onaylayan Yetkili Ünvanı",
  },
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
  faturaNo: { aciklama: 'Şablon alanı (faturaNo - sablon_tercihleri.kabulTutanaklari)' },
  faturaTarihi: { aciklama: 'Şablon alanı (faturaTarihi - sablon_tercihleri.kabulTutanaklari)' },
  genelToplam: { aciklama: 'Şablon alanı (genelToplam)' },
  irsaliyeNo: { aciklama: 'Şablon alanı (irsaliyeNo)' },
  irsaliyeTarihi: { aciklama: 'Şablon alanı (irsaliyeTarihi)' },
  kabulTarihi: {
    tablo: "DATA_TeminDosyasi",
    sutun: "teslim_tarihi",
    aciklama: "Teslim / Kabul Tarihi",
  },
  kdvDahilToplam: { aciklama: 'Şablon alanı (kdvDahilToplam)' },
  muayeneKomisyonu: {
    tablo: "DATA_TeminKomisyon",
    sutun: "*",
    iliskili_id: "temin_dosya_id",
    aciklama: "Muayene ve Kabul Komisyonu",
  },
  onaylayanlar: { aciklama: 'Şablon alanı (onaylayanlar)' },
  tutanakNotu: { aciklama: 'Şablon alanı (tutanakNotu)' },
  tutanakNo: { aciklama: 'Tutanak Numarası' },
  notlar: { aciklama: 'Tutanak Notları' },
  tutar: { aciklama: 'Şablon alanı (tutar)' },
  sablonTercihleri: {
    tablo: "DATA_TeminDosyasi",
    sutun: "sablon_tercihleri",
    aciklama: "4. Adım Kabul Tutanakları Verisi",
  },
  yukleniciFirma: {
    tablo: "DATA_TeminDosyasi",
    sutun: "firma_id",
    iliskiliTablo: "TANIM_Firma",
    iliskiliSutun: "unvan",
    varsayilan: "",
    aciklama: "Kazanan / Yüklenici Firma Unvanı",
  },
  kazananFirma: {
    tablo: "DATA_TeminDosyasi",
    sutun: "firma_id",
    iliskiliTablo: "TANIM_Firma",
    iliskiliSutun: "unvan",
    varsayilan: "",
    aciklama: "Kazanan Firma Unvanı",
  },
  enUygunFirmaAdi: { aciklama: 'Şablon alanı (enUygunFirmaAdi)' },
};

export const MuayeneKabulTutanagiMapping = dataMapping;

export const HizmetIsleriKabulTeklifBelgesiMapping: ProcessMapping = {
  kurumAdi: { tablo: "TANIM_Kurum", sutun: "kurum_adi", aciklama: "Kurum Adı" },
  dosyaKonusu: {
    deger: "Hizmet İşleri Kabul Teklif Belgesi",
    aciklama: "Belge Başlığı / Konusu",
  },
  baskanAdi: {
    tablo: "DATA_TeminDosyasi",
    sutun: "onaylayan_personel_ad",
    aciklama: "Onaylayan Yetkili",
  },
  baskanUnvan: {
    tablo: "DATA_TeminDosyasi",
    sutun: "onaylayan_personel_unvan",
    aciklama: "Onaylayan Yetkili Ünvanı",
  },
};

export const HizmetIsleriKabulTutanagiMapping: ProcessMapping = {
  kurumAdi: { tablo: "TANIM_Kurum", sutun: "kurum_adi", aciklama: "Kurum Adı" },
  dosyaKonusu: {
    deger: "Hizmet İşleri Kabul Tutanağı",
    aciklama: "Belge Başlığı / Konusu",
  },
  baskanAdi: {
    tablo: "DATA_TeminDosyasi",
    sutun: "onaylayan_personel_ad",
    aciklama: "Onaylayan Yetkili",
  },
  baskanUnvan: {
    tablo: "DATA_TeminDosyasi",
    sutun: "onaylayan_personel_unvan",
    aciklama: "Onaylayan Yetkili Ünvanı",
  },
};

export const HakedisRaporuMapping: ProcessMapping = {
  kurumAdi: { tablo: "TANIM_Kurum", sutun: "kurum_adi", aciklama: "Kurum Adı" },
  isinAdi: { tablo: "DATA_TeminDosyasi", sutun: "konu", aciklama: "İşin Adı" },
  onaylayanPersonelAdi: {
    tablo: "DATA_TeminDosyasi",
    sutun: "onaylayan_personel_ad",
    aciklama: "Onaylayan Yetkili",
  },
  onaylayanPersonelUnvan: {
    tablo: "DATA_TeminDosyasi",
    sutun: "onaylayan_personel_unvan",
    aciklama: "Onaylayan Yetkili Ünvanı",
  },
};
