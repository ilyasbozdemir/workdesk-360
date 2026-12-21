import { createRoute } from "@tanstack/react-router";
import { APP_ROUTES } from "../constants/routeConstants";
import { lazyRoute } from "../utils/lazyRoute";
import { DosyaIndexRedirect } from "./DosyaIndexRedirect";
import { rootRoute } from "./rootRoute";

export const DosyaTakipTabFallback = lazyRoute(
  () => import("../screens/system/TakipScreen"),
  "TakipScreen",
);
const DosyaDataInspectorScreen = lazyRoute(() =>
  import("../screens/dosyalar/DosyaDataInspectorScreen")
);
export const DosyaDetayScreen = lazyRoute(() =>
  import("../screens/dosya/dosyaDetay/DosyaDetayScreen")
);
const CiktiMerkeziScreen = lazyRoute(
  () => import("../screens/dosya/CiktiMerkezi.screen"),
  "CiktiMerkeziScreen",
);
const BelgeOnizlemeScreen = lazyRoute(
  () => import("../screens/belge-onizleme/index.screen"),
  "BelgeOnizlemeScreen",
);

const HazirlikVeIhtiyac = lazyRoute(
  () => import("../screens/dosya/SubScreens.screen"),
  "HazirlikVeIhtiyac",
);
const PiyasaFiyatArastirmasi = lazyRoute(
  () => import("../screens/dosya/SubScreens.screen"),
  "PiyasaFiyatArastirmasi",
);
const SiparisVeSozlesme = lazyRoute(
  () => import("../screens/dosya/SubScreens.screen"),
  "SiparisVeSozlesme",
);
const KabulVeOdeme = lazyRoute(
  () => import("../screens/dosya/SubScreens.screen"),
  "KabulVeOdeme",
);
const KlasorVeKapaklar = lazyRoute(
  () => import("../screens/dosya/SubScreens.screen"),
  "KlasorVeKapaklar",
);
const YaklasikMaliyetCetveli = lazyRoute(
  () => import("../screens/dosya/SubScreens.screen"),
  "YaklasikMaliyetCetveli",
);
const FaturaVeIrsaliye = lazyRoute(
  () => import("../screens/dosya/SubScreens.screen"),
  "FaturaVeIrsaliye",
);
const ImzaliBelgeler = lazyRoute(
  () => import("../screens/dosya/SubScreens.screen"),
  "ImzaliBelgeler",
);
const DosyaEvrakAkisi = lazyRoute(
  () => import("../screens/dosya/SubScreens.screen"),
  "DosyaEvrakAkisiScreen",
);
const DosyaBelgeYonetimi = lazyRoute(
  () => import("../screens/dosya/SubScreens.screen"),
  "DosyaBelgeYonetimiScreen",
);
const DatabaseBrowserScreen = lazyRoute(
  () => import("../screens/dosya/SubScreens.screen"),
  "DatabaseBrowserScreen",
);

export const dosyaSubScreenRoutes = [
  createRoute({
    getParentRoute: () => rootRoute,
    path: "/dosya",
    component: DosyaIndexRedirect,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.DOSYA_KUNYE,
    component: DosyaDataInspectorScreen,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.DOSYA_DETAY,
    component: DosyaDetayScreen,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: "/dosya/detay-klasik",
    component: DosyaTakipTabFallback,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.HAZIRLIK_VE_IHTIYAC,
    component: HazirlikVeIhtiyac,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.PIYASA_FIYAT_ARASTIRMASI,
    component: PiyasaFiyatArastirmasi,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.SIPARIS_VE_SOZLESME,
    component: SiparisVeSozlesme,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.KABUL_VE_ODEME,
    component: KabulVeOdeme,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.KLASOR_VE_KAPAKLAR,
    component: KlasorVeKapaklar,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.YAKLASIK_MALIYET,
    component: YaklasikMaliyetCetveli,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.DOSYA_CIKTI_MERKEZI,
    component: CiktiMerkeziScreen,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.DOSYA_VERITABANI,
    component: DatabaseBrowserScreen,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.FATURA_VE_IRSALIYE,
    component: FaturaVeIrsaliye,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.IMZALI_BELGELER,
    component: ImzaliBelgeler,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.DOSYA_EVRAK_AKISI,
    component: DosyaEvrakAkisi,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.DOSYA_BELGE_YONETIMI,
    component: DosyaBelgeYonetimi,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.DOSYA_SUREC_HARITASI,
    component: DosyaBelgeYonetimi,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.BELGE_ONIZLEME,
    component: BelgeOnizlemeScreen,
  }),
] as const;
