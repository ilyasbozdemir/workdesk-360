import type { ProcessMapping } from '../../resolver/types';

export const dataMapping: ProcessMapping = {
  kurumUst: {
    tablo: "TANIM_Kurum",
    sutun: "ust_kurum_adi",
    aciklama: "Üst İdari Birim",
  },
  kurumAdi: { tablo: "TANIM_Kurum", sutun: "kurum_adi", aciklama: "Kurum Adı" },
  mudurluk: {
    tablo: "TANIM_Kurum",
    sutun: "makam_adi",
    aciklama: "Müdürlük / Makam",
  },
  makam: {
    tablo: "TANIM_Kurum",
    sutun: "makam_adi",
    aciklama: "Sunulacak Makam",
  },
  vmakamina: {
    tablo: "TANIM_Kurum",
    sutun: "makam_adi",
    aciklama: "Sunulacak Makam",
  },
  makamAdi: {
    tablo: "TANIM_Kurum",
    sutun: "makam_adi",
    aciklama: "Sunulacak Makam",
  },
  idareAdi: { tablo: "TANIM_Kurum", sutun: "kurum_adi", aciklama: "İdare Adı" },
  evrakSayisi: {
    tablo: "DATA_TeminDosyasi",
    sutun: "evrak_sayisi",
    aciklama: "Evrak Sayısı",
  },
  teminNo: {
    tablo: "DATA_TeminDosyasi",
    sutun: "temin_no",
    aciklama: "Temin Numarası",
  },
  isAdi: { tablo: "DATA_TeminDosyasi", sutun: "konu", aciklama: "İşin Adı" },
  isinAciklamasi: {
    tablo: "DATA_TeminDosyasi",
    sutun: "isin_aciklamasi",
    aciklama: "İşin Açıklaması",
  },
  yaklasikMaliyet: {
    tablo: "DATA_TeminDosyasi",
    sutun: "yaklasik_maliyet",
    aciklama: "Yaklaşık Maliyet",
  },
  odenekTutari: {
    tablo: "DATA_TeminDosyasi",
    sutun: "odenek_tutari",
    aciklama: "Ödenek Tutarı",
  },
  butceTertibi: {
    tablo: "DATA_TeminDosyasi",
    sutun: "butce_tertibi",
    aciklama: "Bütçe Tertibi",
  },
  fiyatFarkiSartlari: {
    tablo: "DATA_TeminDosyasi",
    sutun: "fiyat_farki_dayanagi",
    aciklama: "Fiyat Farkı Verilecekse Şartları",
  },
  fiyatFarkiDayanagi: {
    tablo: "DATA_TeminDosyasi",
    sutun: "fiyat_farki_dayanagi",
    aciklama: "Fiyat Farkı Dayanağı",
  },
  teminSekli: {
    tablo: "DATA_TeminDosyasi",
    sutun: "ihale_sekli",
    aciklama: "Temin Åekli",
  },
  alimTuru: { tablo: "DATA_TeminDosyasi", sutun: "tur", aciklama: "Alım Türü" },
  tarih: {
    tablo: "DATA_TeminDosyasi",
    sutun: "dosya_acilis_tarihi",
    aciklama: "Onay Tarihi",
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
  baskanAdi: {
    tablo: "DATA_TeminDosyasi",
    sutun: "onaylayan_personel_ad",
    aciklama: "Başkan / Harcama Yetkilisi",
  },
  baskanUnvan: {
    tablo: "DATA_TeminDosyasi",
    sutun: "onaylayan_personel_unvan",
    aciklama: "Başkan Ünvanı",
  },
  komisyon: {
    tablo: "DATA_TeminKomisyon",
    sutun: "*",
    iliskili_id: "temin_dosya_id",
    altEslestirme: {
      adSoyad: "ad_soyad",
      unvan: "unvan",
      gorevi: "gorev",
      komisyonTuru: "komisyon_turu",
      komisyon_turu: "komisyon_turu",
      belgeKapsami: "belge_kapsami",
    },
  },
  avansSartlari: {
    tablo: "DATA_TeminDosyasi",
    sutun: "avans_verilecek_mi",
    aciklama: "Avans Verilecekse Şartları",
  },
  butceKodu: {
    tablo: "DATA_TeminDosyasi",
    sutun: "butce_kodu",
    aciklama: "Bütçe Kodu",
  },
  butce_kodu: {
    tablo: "DATA_TeminDosyasi",
    sutun: "butce_kodu",
    aciklama: "Bütçe Kodu",
  },
  butce_tertibi: { aciklama: 'Şablon alanı (butce_tertibi)' },
  customRows: { aciklama: 'Şablon alanı (customRows)' },
  dokumanHazirlik: { aciklama: 'Şablon alanı (dokumanHazirlik)' },
  dosyaKonusu: { aciklama: 'Şablon alanı (dosyaKonusu)' },
  ekler: { aciklama: 'Şablon alanı (ekler)' },
  fiyatArastirmaGorevlileri: { aciklama: 'Şablon alanı (fiyatArastirmaGorevlileri)' },
  fiyatFarkiVarMi: { aciklama: 'Şablon alanı (fiyatFarkiVarMi)' },
  fiyatKomisyonu: { aciklama: 'Şablon alanı (fiyatKomisyonu)' },
  fiyat_farki_dayanagi: { aciklama: 'Şablon alanı (fiyat_farki_dayanagi)' },
  fiyat_farki_var_mi: { aciklama: 'Şablon alanı (fiyat_farki_var_mi)' },
  gerceklestirmeGorevlisiAdi: { aciklama: 'Şablon alanı (gerceklestirmeGorevlisiAdi)' },
  gerceklestirmeGorevlisiUnvan: { aciklama: 'Şablon alanı (gerceklestirmeGorevlisiUnvan)' },
  gerceklestirmeGorevlisiUnvani: { aciklama: 'Şablon alanı (gerceklestirmeGorevlisiUnvani)' },
  gorevlendirilenler: { aciklama: 'Şablon alanı (gorevlendirilenler)' },
  harcamaYetkilisiAdi: { aciklama: 'Şablon alanı (harcamaYetkilisiAdi)' },
  harcamaYetkilisiUnvan: { aciklama: 'Şablon alanı (harcamaYetkilisiUnvan)' },
  harcamaYetkilisiUnvani: { aciklama: 'Şablon alanı (harcamaYetkilisiUnvani)' },
  kalemler: { aciklama: 'Şablon alanı (kalemler)' },
  kullanilabilirOdenek: { aciklama: 'Şablon alanı (kullanilabilirOdenek)' },
  kullanilabilir_odenek: { aciklama: 'Şablon alanı (kullanilabilir_odenek)' },
  muayeneKabulKomisyonu: { aciklama: 'Şablon alanı (muayeneKabulKomisyonu)' },
  muayeneKomisyonu: { aciklama: 'Şablon alanı (muayeneKomisyonu)' },
  odenekTertibi: { aciklama: 'Şablon alanı (odenekTertibi)' },
  odenek_tutari: { aciklama: 'Şablon alanı (odenek_tutari)' },
  projeNo: {
    tablo: "DATA_TeminDosyasi",
    sutun: "yatirim_proje_no",
    aciklama: "Yatırım Proje Numarası",
  },
  teklifSozlesmeTuru: { aciklama: 'Şablon alanı (teklifSozlesmeTuru)' },
  yaklasikMaliyetKomisyonu: { aciklama: 'Şablon alanı (yaklasikMaliyetKomisyonu)' },
  gorevlendirmeMetni: { aciklama: 'Şablon alanı (gorevlendirmeMetni)' },
  muayeneKomisyonMetni: { aciklama: 'Şablon alanı (muayeneKomisyonMetni)' },
  notlar: { aciklama: 'Şablon alanı (notlar)' },
};

export const DogrudanTeminOnayBelgesiMapping = dataMapping;

export const DogrudanTeminSonucOnayBelgesiMapping: ProcessMapping = {
  kurumUst: {
    tablo: "TANIM_Kurum",
    sutun: "ust_kurum_adi",
    aciklama: "Üst İdari Birim",
  },
  kurumAdi: { tablo: "TANIM_Kurum", sutun: "kurum_adi", aciklama: "Kurum Adı" },
  mudurluk: {
    tablo: "TANIM_Kurum",
    sutun: "makam_adi",
    aciklama: "Müdürlük / Makam",
  },
  idareAdi: { tablo: "TANIM_Kurum", sutun: "kurum_adi", aciklama: "İdare Adı" },
  evrakSayisi: {
    tablo: "DATA_TeminDosyasi",
    sutun: "evrak_sayisi",
    aciklama: "Evrak Sayısı",
  },
  isAdi: { tablo: "DATA_TeminDosyasi", sutun: "konu", aciklama: "İşin Adı" },
  isinAciklamasi: {
    tablo: "DATA_TeminDosyasi",
    sutun: "isin_aciklamasi",
    aciklama: "İşin Açıklaması",
  },
  yaklasikMaliyet: {
    tablo: "DATA_TeminDosyasi",
    sutun: "yaklasik_maliyet",
    aciklama: "Yaklaşık Maliyet",
  },
  teminSekli: {
    tablo: "DATA_TeminDosyasi",
    sutun: "ihale_sekli",
    aciklama: "Temin Åekli",
  },
  alimTuru: { tablo: "DATA_TeminDosyasi", sutun: "tur", aciklama: "Alım Türü" },
  tarih: {
    tablo: "DATA_TeminDosyasi",
    sutun: "dosya_acilis_tarihi",
    aciklama: "Onay Tarihi",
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
  baskanAdi: {
    tablo: "DATA_TeminDosyasi",
    sutun: "onaylayan_personel_ad",
    aciklama: "Başkan / Harcama Yetkilisi",
  },
  baskanUnvan: {
    tablo: "DATA_TeminDosyasi",
    sutun: "onaylayan_personel_unvan",
    aciklama: "Başkan Ünvanı",
  },
  komisyon: {
    tablo: "DATA_TeminKomisyon",
    sutun: "*",
    iliskili_id: "temin_dosya_id",
    altEslestirme: {
      adSoyad: "ad_soyad",
      unvan: "unvan",
      gorevi: "gorev",
    },
  },
};

export const IdareOnayBelgesiMapping: ProcessMapping = {
  kurumUst: {
    tablo: "TANIM_Kurum",
    sutun: "ust_kurum_adi",
    aciklama: "Üst İdari Birim",
  },
  kurumAdi: { tablo: "TANIM_Kurum", sutun: "kurum_adi", aciklama: "Kurum Adı" },
  mudurluk: {
    tablo: "TANIM_Kurum",
    sutun: "makam_adi",
    aciklama: "Müdürlük / Makam",
  },
  idareAdi: { tablo: "TANIM_Kurum", sutun: "kurum_adi", aciklama: "İdare Adı" },
  evrakSayisi: {
    tablo: "DATA_TeminDosyasi",
    sutun: "evrak_sayisi",
    aciklama: "Evrak Sayısı",
  },
  teminNo: {
    tablo: "DATA_TeminDosyasi",
    sutun: "temin_no",
    aciklama: "Temin Numarası",
  },
  isAdi: { tablo: "DATA_TeminDosyasi", sutun: "konu", aciklama: "İşin Adı" },
  isinAciklamasi: {
    tablo: "DATA_TeminDosyasi",
    sutun: "isin_aciklamasi",
    aciklama: "İşin Açıklaması",
  },
  yaklasikMaliyet: {
    tablo: "DATA_TeminDosyasi",
    sutun: "yaklasik_maliyet",
    aciklama: "Yaklaşık Maliyet",
  },
  odenekTutari: {
    tablo: "DATA_TeminDosyasi",
    sutun: "odenek_tutari",
    aciklama: "Ödenek Tutarı",
  },
  butceTertibi: {
    tablo: "DATA_TeminDosyasi",
    sutun: "butce_tertibi",
    aciklama: "Bütçe Tertibi",
  },
  fiyatFarkiSartlari: {
    tablo: "DATA_TeminDosyasi",
    sutun: "fiyat_farki_dayanagi",
    aciklama: "Fiyat Farkı Verilecekse Şartları",
  },
  fiyatFarkiDayanagi: {
    tablo: "DATA_TeminDosyasi",
    sutun: "fiyat_farki_dayanagi",
    aciklama: "Fiyat Farkı Dayanağı",
  },
  teminSekli: {
    tablo: "DATA_TeminDosyasi",
    sutun: "ihale_sekli",
    aciklama: "Temin Åekli",
  },
  tarih: {
    tablo: "DATA_TeminDosyasi",
    sutun: "dosya_acilis_tarihi",
    aciklama: "Onay Tarihi",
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
