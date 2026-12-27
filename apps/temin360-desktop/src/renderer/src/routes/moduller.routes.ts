import { createRoute } from "@tanstack/react-router";
import { APP_ROUTES } from "../constants/routeConstants";
import { lazyRoute } from "../utils/lazyRoute";
import { rootRoute } from "./rootRoute";

const ProjelerScreen = lazyRoute(() =>
  import("../screens/projeler/index.screen")
);
const DevletIhale2886Screen = lazyRoute(() =>
  import("../screens/devlet-ihale-2886/index.screen")
);
const HakedisScreen = lazyRoute(() =>
  import("../screens/hakedis/index.screen")
);
const EbysScreen = lazyRoute(() => import("../screens/ebys/index.screen"));
const ModulMagazasiScreen = lazyRoute(() =>
  import("../screens/modul-magazasi/index.screen")
);
const SurecStudyosuScreen = lazyRoute(() =>
  import("../screens/modul-magazasi/SurecStudyosuScreen")
);
const TakvimScreen = lazyRoute(() =>
  import("../screens/takvim/index.screen")
);
const BildirimlerScreen = lazyRoute(() =>
  import("../screens/bildirimler/index.screen")
);

export const modullerRoutes = [
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.PROJELER,
    component: ProjelerScreen,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.DEVLET_IHALE_2886,
    component: DevletIhale2886Screen,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.HAKEDIS,
    component: HakedisScreen,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.EBYS,
    component: EbysScreen,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.MODUL_MAGAZASI,
    component: ModulMagazasiScreen,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.SUREC_STUDYOSU,
    component: SurecStudyosuScreen,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.TAKVIM,
    component: TakvimScreen,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.BILDIRIMLER,
    component: BildirimlerScreen,
  }),
] as const;
