import { createRoute } from "@tanstack/react-router";
import { APP_ROUTES } from "../constants/routeConstants";
import { lazyRoute } from "../utils/lazyRoute";
import { rootRoute } from "./rootRoute";

const HomeScreen = lazyRoute(() =>
  import("../screens/home/home.screen")
);
const HarcamaMerkeziScreen = lazyRoute(() =>
  import("../screens/harcama-merkezi/HarcamaMerkeziScreen")
);
const PiyasaFiyatArastirmasiScreen = lazyRoute(() =>
  import("../screens/piyasa-fiyat-arastirmasi/PiyasaFiyatArastirmasiScreen")
);
const TakipScreen = lazyRoute(
  () => import("../screens/dosyalar/index.screen"),
);
const DenetimMasasiScreen = lazyRoute(() =>
  import("../screens/denetim-masasi/DenetimMasasi.screen")
);
const CiktiMerkeziScreen = lazyRoute(
  () => import("../screens/dosya/CiktiMerkezi.screen"),
  "CiktiMerkeziScreen",
);
const HesaplamaAraclariScreen = lazyRoute(() =>
  import("../screens/araclar/HesaplamaAraclariScreen")
);
const RaporlarScreen = lazyRoute(() =>
  import("../screens/raporlar/index.screen")
);
const IhtiyacRaporlariScreen = lazyRoute(() =>
  import("../screens/ihtiyac-raporlari/IhtiyacRaporlariScreen")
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
