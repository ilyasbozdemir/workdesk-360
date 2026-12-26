import { createRoute } from "@tanstack/react-router";
import { APP_ROUTES } from "../constants/routeConstants";
import { lazyRoute } from "../utils/lazyRoute";
import { rootRoute } from "./rootRoute";

const FirmalarScreen = lazyRoute(() =>
  import("../screens/firmalar/index.screen")
);
const PersonelScreen = lazyRoute(() =>
  import("../screens/personel/index.screen")
);
const KomisyonlarScreen = lazyRoute(() =>
  import("../screens/komisyonlar/index.v2.screen")
);
const KomisyonDetayScreen = lazyRoute(() =>
  import("../screens/komisyonlar/detay.screen")
);
const KomisyonGorevleriScreen = lazyRoute(() =>
  import("../screens/komisyon-gorevleri/index.screen")
);
const BirimlerScreen = lazyRoute(() =>
  import("../screens/birimler/index.screen")
);
const AmbarScreen = lazyRoute(() => import("../screens/ambar/index.screen"));
const MalzemelerScreen = lazyRoute(() =>
  import("../screens/malzemeler/index.screen")
);
const YeniMalzemeScreen = lazyRoute(() =>
  import("../screens/malzemeler/yeni.screen")
);
const OlcuBirimleriScreen = lazyRoute(() =>
  import("../screens/olcubirimleri/index.screen")
);
const TasinirKodScreen = lazyRoute(() =>
  import("../screens/tasinirkod/index.screen")
);
const OkasKodScreen = lazyRoute(() =>
  import("../screens/okaskod/index.screen")
);
const ButceKodScreen = lazyRoute(() =>
  import("../screens/butcekod/index.screen")
);
const BkmybsMaliYonetimScreen = lazyRoute(() =>
  import("../screens/bkmybs-mali-yonetim/index.screen")
);
const PozlarScreen = lazyRoute(() => import("../screens/pozlar/index.screen"));
const YeniPozScreen = lazyRoute(() => import("../screens/pozlar/yeni.screen"));
const PozDetayScreen = lazyRoute(() =>
  import("../screens/pozlar/detay.screen")
);
const TopluPozEkleScreen = lazyRoute(() =>
  import("../screens/pozlar/toplu.screen")
);
const KurumScreen = lazyRoute(() => import("../screens/kurum/index.screen"));
const KurulumScreen = lazyRoute(() =>
  import("../screens/kurulum/index.screen")
);
const RotaYonetimiScreen = lazyRoute(() =>
  import("../screens/rota-yonetimi/index.screen")
);

export const tanimlarRoutes = [
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.FIRMALAR,
    validateSearch: (
      search: Record<string, unknown>
    ): { firmaId?: number; tab?: string; firmaAdi?: string } => ({
      firmaId: search.firmaId ? Number(search.firmaId) || undefined : undefined,
      tab: typeof search.tab === "string" ? search.tab : undefined,
      firmaAdi: typeof search.firmaAdi === "string" ? search.firmaAdi : undefined,
    }),
    component: FirmalarScreen,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.PERSONEL,
    component: PersonelScreen,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.KOMISYONLAR,
    component: KomisyonlarScreen,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.KOMISYON_DETAY,
    component: KomisyonDetayScreen,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.KOMISYON_GOREVLERI,
    component: KomisyonGorevleriScreen,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.BIRIMLER,
    component: BirimlerScreen,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.AMBAR,
    component: AmbarScreen,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.MALZEMELER,
    component: MalzemelerScreen,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.YENI_MALZEME,
    component: YeniMalzemeScreen,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.OLCU_BIRIMLERI,
    component: OlcuBirimleriScreen,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.TASINIR_KOD,
    component: TasinirKodScreen,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.OKAS_KOD,
    component: OkasKodScreen,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.BUTCE_KOD,
    component: ButceKodScreen,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.BKMYBS_MALI_YONETIM,
    component: BkmybsMaliYonetimScreen,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.POZLAR,
    component: PozlarScreen,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.YENI_POZ,
    component: YeniPozScreen,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.POZ_DETAY,
    component: PozDetayScreen,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.TOPLU_POZ_EKLE,
    component: TopluPozEkleScreen,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.KURUM,
    component: KurumScreen,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.KURULUM_SIHIRBAZI,
    component: KurulumScreen,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.ROTA_YONETIMI,
    component: RotaYonetimiScreen,
  }),
] as const;
