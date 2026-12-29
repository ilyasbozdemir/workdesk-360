import { createRoute } from "@tanstack/react-router";
import { APP_ROUTES } from "../constants/routeConstants";
import { lazyRoute } from "../utils/lazyRoute";
import { rootRoute } from "./rootRoute";

const AyarlarScreen = lazyRoute(() =>
  import("../screens/ayarlar/index.screen")
);
const TemaScreen = lazyRoute(() => import("../screens/ayarlar/TemaScreen"));
const ProfilScreen = lazyRoute(() => import("../screens/profil/index.screen"));
const MevzuatScreen = lazyRoute(
  () => import("../screens/system/MevzuatScreen"),
  "MevzuatScreen",
);
const ChangelogScreen = lazyRoute(() =>
  import("../screens/system/ChangelogScreen")
);
const YardimScreen = lazyRoute(() => import("../screens/system/YardimScreen"));
const NotlarVeGorevlerScreen = lazyRoute(() =>
  import("../screens/notlar/index.screen")
);
const PlaygroundScreen = lazyRoute(() =>
  import("../screens/playground/index.screen")
);
const TestEkranlariScreen = lazyRoute(() =>
  import("../screens/test-ekranlari/index.screen")
);
const TeminAsistanScreen = lazyRoute(() =>
  import("../screens/asistan/index.screen")
);

export const sistemRoutes = [
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.AYARLAR,
    component: AyarlarScreen,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.TEMA,
    component: TemaScreen,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.PROFIL,
    component: ProfilScreen,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.MEVZUAT,
    component: MevzuatScreen,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.CHANGELOG,
    component: ChangelogScreen,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.YARDIM,
    component: YardimScreen,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.NOTLAR,
    component: NotlarVeGorevlerScreen,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.PLAYGROUND,
    component: PlaygroundScreen,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.TEST_EKRANLARI,
    component: TestEkranlariScreen,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.ASISTAN,
    component: TeminAsistanScreen,
  }),
] as const;
