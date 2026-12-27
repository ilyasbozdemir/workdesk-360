import { createRoute } from "@tanstack/react-router";
import { APP_ROUTES } from "../constants/routeConstants";
import { lazyRoute } from "../utils/lazyRoute";
import { rootRoute } from "./rootRoute";

const HomeScreen = lazyRoute(() =>
  import("../screens/home/index.screen")
);
const HarcamaMerkeziScreen = lazyRoute(() =>
  import("../screens/harcama-merkezi/index.screen")
);
const PiyasaFiyatArastirmasiScreen = lazyRoute(() =>
  import("../screens/piyasa-fiyat-arastirmasi/index.screen")
);
const TakipScreen = lazyRoute(
  () => import("../screens/dosyalar/index.screen"),
);
const DenetimMasasiScreen = lazyRoute(() =>
  import("../screens/denetim-masasi/index.screen")
);
const DosyaKapatmaMerkeziScreen = lazyRoute(() =>
  import("../screens/dosya-kapatma-merkezi/index.screen")
);
const CiktiMerkeziScreen = lazyRoute(
  () => import("../screens/dosya/CiktiMerkezi.screen"),
  "CiktiMerkeziScreen",
);
const HesaplamaAraclariScreen = lazyRoute(() =>
  import("../screens/araclar/index.screen")
);
const RaporlarScreen = lazyRoute(() =>
  import("../screens/raporlar/index.screen")
);
const IhtiyacRaporlariScreen = lazyRoute(() =>
  import("../screens/ihtiyac-raporlari/index.screen")
);

export const dashboardRoutes = [
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.DASHBOARD,
    component: HomeScreen,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.HARCAMA_MERKEZI,
    component: HarcamaMerkeziScreen,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.PIYASA_FIYAT_ARASTIRMALARI_MASASI,
    component: PiyasaFiyatArastirmasiScreen,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.TAKIP,
    component: TakipScreen,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.DENETIM_MASASI,
    component: DenetimMasasiScreen,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.DOSYA_KAPATMA_MERKEZI,
    component: DosyaKapatmaMerkeziScreen,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.CIKTI_MERKEZI_DASHBOARD,
    component: CiktiMerkeziScreen,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.HESAPLAMA_ARACLARI,
    component: HesaplamaAraclariScreen,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.RAPORLAR,
    component: RaporlarScreen,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.IHTIYAC_RAPORLARI,
    component: IhtiyacRaporlariScreen,
  }),
] as const;
