import React from "react";
import { lazyRoute } from "../../utils/lazyRoute";
import {
  DT_EDITION_BLOCKED_ROUTES,
  IS_DT_EDITION,
} from "../../../../shared/edition";

export const routeComponents: Record<string, () => React.ReactElement> = {
  "/": lazyRoute(() => import("../../screens/dashboard/index2.screen")),
  "/projeler": lazyRoute(() => import("../../screens/projeler/index.screen")),
  "/hesaplama-araclari": lazyRoute(() =>
    import("../../screens/araclar/HesaplamaAraclariScreen")
  ),
  "/dosyalar": lazyRoute(() => import("../../screens/dosyalar/index.screen")),
  "/dosyalar/yeni": lazyRoute(
    () => import("../../screens/dosyalar/manage.screen"),
    "DosyaManageScreen",
  ),
  "/dosyalar/manage": lazyRoute(
    () => import("../../screens/dosyalar/manage.screen"),
    "DosyaManageScreen",
  ),
  "/dosyalar/sihirbaz": lazyRoute(
    () => import("../../screens/dosyalar/sihirbaz.screen"),
    "DosyaSihirbaziScreen",
  ),
  "/devlet-ihale-2886": lazyRoute(() =>
    import("../../screens/devlet-ihale-2886/index.screen")
  ),
  "/firmalar": lazyRoute(() => import("../../screens/firmalar/index.screen")),
  "/personel": lazyRoute(() => import("../../screens/personel/index.screen")),
  "/sablonlar": lazyRoute(() => import("../../screens/sablonlar/index.screen")),
  "/form-builder": lazyRoute(() =>
    import("../../screens/sablonlar/formBuilder.screen")
  ),
  "/degiskenler": lazyRoute(() =>
    import("../../screens/sablonlar/degiskenler.screen")
  ),
  "/komisyonlar": lazyRoute(() =>
    import("../../screens/komisyonlar/index.v2.screen")
  ),
  "/komisyonlar/detay": lazyRoute(() =>
    import("../../screens/komisyonlar/detay.screen")
  ),
  "/komisyon-gorevleri": lazyRoute(() =>
    import("../../screens/komisyon-gorevleri/index.screen")
  ),
  "/takip": lazyRoute(
    () => import("../../screens/system/TakipScreen"),
    "TakipScreen",
  ),
  "/taslakyonetim": lazyRoute(() =>
    import("../../screens/system/TaslakYoneticisi")
  ),
  "/denetim-masasi": lazyRoute(() =>
    import("../../screens/denetim-masasi/DenetimMasasi.screen")
  ),
  "/raporlar": lazyRoute(() => import("../../screens/raporlar/index.screen")),
  "/okaskod": lazyRoute(() => import("../../screens/okaskod/index.screen")),
  "/butcekod": lazyRoute(() => import("../../screens/butcekod/index.screen")),
  "/bkmybs-mali-yonetim": lazyRoute(
    () => import("../../screens/bkmybs-mali-yonetim/index.screen"),
  ),
  "/pozlar": lazyRoute(() => import("../../screens/pozlar/index.screen")),
  "/pozlar/yeni": lazyRoute(() => import("../../screens/pozlar/yeni.screen")),
  "/pozlar/detay": lazyRoute(() => import("../../screens/pozlar/detay.screen")),
  "/pozlar/toplu": lazyRoute(() => import("../../screens/pozlar/toplu.screen")),
  "/mevzuat": lazyRoute(
    () => import("../../screens/system/MevzuatScreen"),
    "MevzuatScreen",
  ),
  "/changelog": lazyRoute(() => import("../../screens/system/ChangelogScreen")),
  "/import": lazyRoute(() => import("../../screens/system/ImportScreen")),
  "/hizli-dosya-ekle": lazyRoute(() =>
    import("../../screens/system/HizliDosyaEkle.screen")
  ),
  "/harici-dosya-aktar": lazyRoute(
    () => import("../../screens/system/harici-aktarim/HariciDosyaAktarScreen"),
  ),
  "/ayarlar": lazyRoute(() => import("../../screens/ayarlar/index.screen")),
  "/tema": lazyRoute(() => import("../../screens/ayarlar/TemaScreen")),
  "/birimler": lazyRoute(() => import("../../screens/birimler/index.screen")),
  "/ambar": lazyRoute(() => import("../../screens/ambar/index.screen")),
  "/malzemeler": lazyRoute(() =>
    import("../../screens/malzemeler/index.screen")
  ),
  "/tasinirkod": lazyRoute(() =>
    import("../../screens/tasinirkod/index.screen")
  ),
  "/kurum": lazyRoute(() => import("../../screens/kurum/index.screen")),
  "/kurulum": lazyRoute(() => import("../../screens/kurulum/index.screen")),
  "/profil": lazyRoute(() => import("../../screens/profil/index.screen")),
  "/dosya/kunye": lazyRoute(() =>
    import("../../screens/dosyalar/DosyaDataInspectorScreen")
  ),
  "/dosya/detay": lazyRoute(() =>
    import("../../screens/dosya/dosyaDetay/DosyaDetayScreen")
  ),
  "/dosya/detay-klasik": lazyRoute(() =>
    import("../../screens/dosya/dosyaDetay/KlasikDosyaDetay.screen")
  ),
  "/dosya": lazyRoute(
    () => import("../../screens/system/TakipScreen"),
    "TakipScreen",
  ),
  "/dosya/hazirlik-ve-ihtiyac": lazyRoute(
    () => import("../../screens/dosya/SubScreens.screen"),
    "HazirlikVeIhtiyac",
  ),
  "/dosya/surec-haritasi": lazyRoute(
    () => import("../../screens/dosya/SubScreens.screen"),
    "DosyaBelgeYonetimiScreen",
  ),
  "/dosya/piyasa-fiyat-arastirmasi": lazyRoute(
    () => import("../../screens/dosya/SubScreens.screen"),
    "PiyasaFiyatArastirmasi",
  ),
  "/dosya/siparis-ve-sozlesme": lazyRoute(
    () => import("../../screens/dosya/SubScreens.screen"),
    "SiparisVeSozlesme",
  ),
  "/dosya/kabul-ve-odeme": lazyRoute(
    () => import("../../screens/dosya/SubScreens.screen"),
    "KabulVeOdeme",
  ),
  "/dosya/klasor-ve-kapaklar": lazyRoute(
    () => import("../../screens/dosya/SubScreens.screen"),
    "KlasorVeKapaklar",
  ),
  "/dosya/firmalar-maliyet/yaklasik": lazyRoute(
    () => import("../../screens/dosya/SubScreens.screen"),
    "YaklasikMaliyetCetveli",
  ),
  "/dosya/cikti-merkezi": lazyRoute(
    () => import("../../screens/dosya/CiktiMerkezi.screen"),
    "CiktiMerkeziScreen",
  ),
  "/dosya/veritabani": lazyRoute(
    () => import("../../screens/dosya/SubScreens.screen"),
    "DatabaseBrowserScreen",
  ),
  "/cikti-merkezi": lazyRoute(
    () => import("../../screens/dosya/CiktiMerkezi.screen"),
    "CiktiMerkeziScreen",
  ),
  "/dosya/fatura-ve-irsaliye": lazyRoute(
    () => import("../../screens/dosya/SubScreens.screen"),
    "FaturaVeIrsaliye",
  ),
  "/dosya/imzali-belgeler": lazyRoute(
    () => import("../../screens/dosya/SubScreens.screen"),
    "ImzaliBelgeler",
  ),
  "/dosya/evrak-akisi": lazyRoute(
    () => import("../../screens/dosya/SubScreens.screen"),
    "DosyaEvrakAkisiScreen",
  ),
  "/dosya/belge-yonetimi": lazyRoute(
    () => import("../../screens/dosya/SubScreens.screen"),
    "DosyaBelgeYonetimiScreen",
  ),
  "/test-ekranlari": lazyRoute(
    () => import("../../screens/test-ekranlari/index.screen"),
    "Test_Ekranlari",
  ),
  "/olcubirimleri": lazyRoute(() =>
    import("../../screens/olcubirimleri/index.screen")
  ),
  "/malzemeler/yeni": lazyRoute(() =>
    import("../../screens/malzemeler/yeni.screen")
  ),
  "/hakedis": lazyRoute(() => import("../../screens/hakedis/HakedisScreen")),
  "/notlar": lazyRoute(() => import("../../screens/notlar/index.screen")),
  "/harcama-merkezi": lazyRoute(() =>
    import("../../screens/dashboard/HarcamaMerkeziScreen")
  ),
  "/yardim": lazyRoute(() => import("../../screens/system/YardimScreen")),
  "/ebys": lazyRoute(() => import("../../screens/ebys/index.screen")),
  "/dosya/belge-onizleme": lazyRoute(() =>
    import("../../screens/dosya/BelgeOnizleme.screen")
  ),
  "/modul-magazasi": lazyRoute(() =>
    import("../../screens/modul-magazasi/index.screen")
  ),
  "/belgelerim": lazyRoute(() =>
    import("../../screens/belgelerim/BelgelerimScreen")
  ),
  "/ihtiyac-raporlari": lazyRoute(
    () => import("../../screens/ihtiyac-raporlari/IhtiyacRaporlariScreen"),
  ),
  "/rota-yonetimi": lazyRoute(() =>
    import("../../screens/rota-yonetimi/index.screen")
  ),
  "/piyasa-fiyat-arastirmasi": lazyRoute(() =>
    import("../../screens/dashboard/PiyasaFiyatArastirmasiScreen")
  ),
  "/surec-studyosu": lazyRoute(() =>
    import("../../screens/modul-magazasi/SurecStudyosuScreen")
  ),
  "/islak-imza": lazyRoute(() =>
    import("../../screens/islak-imza/islak-imzali-belge.screen")
  ),
  "/playground": lazyRoute(() =>
    import("../../screens/playground/index.screen")
  ),
};

// Doğrudan Temin (4734 m.22) sürümünde kapsam dışı ekranlar (2886, EBYS) kayıt edilmez
if (IS_DT_EDITION) {
  for (const route of DT_EDITION_BLOCKED_ROUTES) {
    delete routeComponents[route];
  }
}
