import { createRoute } from "@tanstack/react-router";
import { APP_ROUTES } from "../constants/routeConstants";
import { lazyRoute } from "../utils/lazyRoute";
import { rootRoute } from "./rootRoute";

const SablonlarScreen = lazyRoute(() =>
  import("../screens/sablonlar/index.screen")
);
const FormBuilderScreen = lazyRoute(() =>
  import("../screens/sablonlar/formBuilder.screen")
);
const DegiskenlerScreen = lazyRoute(() =>
  import("../screens/sablonlar/degiskenler.screen")
);
const TaslakYoneticisi = lazyRoute(() =>
  import("../screens/system/TaslakYoneticisi")
);
const BelgelerimScreen = lazyRoute(() =>
  import("../screens/belgelerim/BelgelerimScreen")
);
const IslakImzaScreen = lazyRoute(() =>
  import("../screens/islak-imza/islak-imzali-belge.screen")
);

export const sablonlarRoutes = [
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.SABLONLAR,
    component: SablonlarScreen,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.FORM_BUILDER,
    component: FormBuilderScreen,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.DEGISKENLER,
    component: DegiskenlerScreen,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.TASLAK_YONETIM,
    component: TaslakYoneticisi,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.BELGELERIM,
    component: BelgelerimScreen,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.ISLAK_IMZA,
    component: IslakImzaScreen,
  }),
] as const;
