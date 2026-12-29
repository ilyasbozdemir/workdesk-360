import { createRoute } from "@tanstack/react-router";
import { APP_ROUTES } from "../constants/routeConstants";
import { lazyRoute } from "../utils/lazyRoute";
import { rootRoute } from "./rootRoute";

const DosyalarScreen = lazyRoute(() =>
  import("../screens/dosyalar/index.screen")
);
const DosyaManageScreen = lazyRoute(
  () => import("../screens/dosyalar/manage.screen"),
  "DosyaManageScreen",
);
const DosyaSihirbaziScreen = lazyRoute(
  () => import("../screens/dosyalar/sihirbaz.screen"),
  "DosyaSihirbaziScreen",
);
const HizliDosyaEkleScreen = lazyRoute(() =>
  import("../screens/system/HizliDosyaEkle.screen")
);
const HariciDosyaAktarScreen = lazyRoute(() =>
  import("../screens/system/harici-aktarim")
);
const ImportScreen = lazyRoute(() => import("../screens/system/ImportScreen"));

export const dosyalarRoutes = [
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.DOSYALAR,
    component: DosyalarScreen,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.YENI_DOSYA,
    component: DosyaManageScreen,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.DOSYA_MANAGE,
    component: DosyaManageScreen,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.DOSYA_SIHIRBAZ,
    validateSearch: (
      search: Record<string, unknown>,
    ): { stage?: number; initialStage?: number } => ({
      stage: search?.stage != null ? Number(search.stage) : undefined,
      initialStage: search?.initialStage != null
        ? Number(search.initialStage)
        : undefined,
    }),
    component: DosyaSihirbaziScreen,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.HIZLI_DOSYA_EKLE,
    component: HizliDosyaEkleScreen,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.HARICI_DOSYA_AKTAR,
    component: HariciDosyaAktarScreen,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: APP_ROUTES.IMPORT,
    component: ImportScreen,
  }),
] as const;
