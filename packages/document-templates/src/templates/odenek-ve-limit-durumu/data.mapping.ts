import type { ProcessMapping } from "../../resolver/types";

export const dataMapping: ProcessMapping = {
  antetSatirlari: {
    tablo: "TANIM_Kurum",
    sutun: "kurum_anteti",
    aciklama: "Kurum Anteti",
  },
  kurumAdi: {
    tablo: "TANIM_Kurum",
    sutun: "kurum_adi",
    aciklama: "Kurum Adı",
  },
  muhasebeBirimAdi: {
    tablo: "TANIM_Kurum",
    sutun: "muhasebe_birim_adi",
    aciklama: "Kurum Genel Muhasebe Birimi Adı (evrakı çıkaran birim)",
  },
  muhasebeBirimi: {
    tablo: "TANIM_Kurum",
    sutun: "muhasebe_birim_adi",
    aciklama: "Muhasebe Birimi",
  },
  dosyaKonusu: {
    deger: "Ödenek ve Limit Durumu",
    aciklama: "Belge Başlığı / Konusu",
  },
  konu: {
    deger: "Ödenek ve Limit Durumu",
    aciklama: "Belge Konusu",
  },
  evrakSayisi: {
    tablo: "DATA_TeminDosyasi",
    sutun: "evrak_sayisi",
    aciklama: "Evrak Sayısı",
  },
  tarih: {
    tablo: "DATA_TeminDosyasi",
    sutun: "dosya_acilis_tarihi",
    aciklama: "Belge / Dosya Tarihi",
  },
  isAdi: {
    tablo: "DATA_TeminDosyasi",
    sutun: "konu",
    aciklama: "İşin Adı",
  },
  alimTuru: {
    tablo: "DATA_TeminDosyasi",
    sutun: "tur",
    aciklama: "Alım Türü (Mal / Hizmet / Yapım)",
  },
  butceYili: {
    tablo: "DATA_TeminDosyasi",
    sutun: "butce_yili",
    aciklama: "Bütçe Yılı",
  },
  butceTertibi: {
    tablo: "DATA_TeminDosyasi",
    sutun: "butce_tertibi",
    aciklama: "Bütçe Tertibi",
  },
  odenekTertibi: {
    tablo: "DATA_TeminDosyasi",
    sutun: "butce_tertibi",
    aciklama: "Ödenek Tertibi (bütçe cevabından)",
  },
  kullanilabilirOdenek: {
    tablo: "DATA_TeminDosyasi",
    sutun: "kullanilabilir_odenek",
    aciklama: "Kullanılabilir Ödenek (KDV dahil)",
  },
  odenekTutari: {
    tablo: "DATA_TeminDosyasi",
    sutun: "odenek_tutari",
    aciklama: "Ödenek Tutarı",
  },
  yaklasikMaliyetKdvHaric: {
    tablo: "DATA_TeminDosyasi",
    sutun: "yaklasik_maliyet",
    aciklama: "Yaklaşık Maliyet (KDV hariç)",
  },
  yaklasikMaliyet: {
    tablo: "DATA_TeminDosyasi",
    sutun: "yaklasik_maliyet",
    aciklama: "Yaklaşık Maliyet",
  },
  yaklasikMaliyetKdvDahil: {
    aciklama: "Yaklaşık Maliyet (KDV dahil)",
  },
  kdvOrani: {
    deger: 20,
    aciklama: "Varsayılan KDV Oranı (%)",
  },
  odenekYeterliMi: {
    aciklama: "Ödenek yeterli mi? (Evet / Hayır)",
  },
  idareTipi: {
    deger: "diger",
    aciklama: "İdare tipi (buyuksehir / diger)",
  },
  md22dLimit: {
    aciklama: "Geçerli 22/d parasal limiti (KDV hariç)",
  },
  limitIcindeMi: {
    aciklama: "Limit içinde mi? (Evet / Hayır)",
  },
  yillikOdenek: {
    aciklama: "%10 hesabına esas yıllık ödenek",
  },
  azamiHarcama: {
    aciklama: "Azami harcama (%10)",
  },
  oncekiHarcamaToplami: {
    aciklama: "Önceki 22/d ve 21/f harcamaları toplamı (KDV hariç)",
  },
  oncekiDosyaSayisi: {
    aciklama: "Önceki 22/d ve 21/f dosya sayısı",
  },
  sonucAciklamasi: {
    aciklama: "Özet / Sonuç açıklaması",
  },
  muhasebeYetkilisiAdi: {
    tablo: "DATA_TeminKomisyon",
    sutun: "ad_soyad",
    aciklama: "Muhasebe Yetkilisi (komisyon/context)",
  },
  muhasebeYetkilisi: {
    tablo: "DATA_TeminKomisyon",
    sutun: "ad_soyad",
    aciklama: "Muhasebe Yetkilisi",
  },
  muhasebeYetkilisiUnvan: {
    tablo: "DATA_TeminKomisyon",
    sutun: "unvan",
    aciklama: "Muhasebe Yetkilisi Unvanı",
  },
  gerceklestirmeGorevlisiAdi: {
    tablo: "DATA_TeminDosyasi",
    sutun: "hazirlayan_personel_ad",
    aciklama: "Gerçekleştirme Görevlisi Adı",
  },
  gerceklestirmeGorevlisiUnvan: {
    deger: "Gerçekleştirme Görevlisi",
    aciklama: "Gerçekleştirme Görevlisi Unvanı",
  },
  hazirlayanPersonelAdi: {
    tablo: "DATA_TeminDosyasi",
    sutun: "hazirlayan_personel_ad",
    aciklama: "Hazırlayan Personel Adı",
  },
  hazirlayanPersonelUnvan: {
    tablo: "DATA_TeminDosyasi",
    sutun: "hazirlayan_personel_unvan",
    aciklama: "Hazırlayan Personel Unvanı",
  },
  harcamaYetkilisiAdi: {
    tablo: "DATA_TeminDosyasi",
    sutun: "onaylayan_personel_ad",
    aciklama: "Harcama Yetkilisi Adı",
  },
  harcamaYetkilisiUnvan: {
    tablo: "DATA_TeminDosyasi",
    sutun: "onaylayan_personel_unvan",
    aciklama: "Harcama Yetkilisi Unvanı",
  },
  onaylayanPersonelAdi: {
    tablo: "DATA_TeminDosyasi",
    sutun: "onaylayan_personel_ad",
    aciklama: "Harcama Yetkilisi / Onaylayan Adı",
  },
  onaylayanPersonelUnvan: {
    tablo: "DATA_TeminDosyasi",
    sutun: "onaylayan_personel_unvan",
    aciklama: "Harcama Yetkilisi / Onaylayan Unvanı",
  },
  olurTarihi: {
    aciklama: "OLUR Tarihi",
  },
};

export const OdenekVeLimitDurumuMapping = dataMapping;
