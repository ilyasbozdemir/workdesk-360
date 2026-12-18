import {
  createHashHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Navigate,
} from "@tanstack/react-router";
import { screenwrapper } from "./components/layout/screenwrapper";
import { APP_ROUTES } from "./constants/routeConstants";
import { lazyRoute } from "./utils/lazyRoute";

// Lazy-loaded Screens
const DashboardScreen = lazyRoute(() =>
  import("./screens/dashboard/index2.screen")
);
const HarcamaMerkeziScreen = lazyRoute(() =>
  import("./screens/dashboard/HarcamaMerkeziScreen")
);
const HakedisScreen = lazyRoute(() =>
  import("./screens/hakedis/HakedisScreen")
);
const PiyasaFiyatArastirmasiScreen = lazyRoute(() =>
  import("./screens/dashboard/PiyasaFiyatArastirmasiScreen")
);
const DosyalarScreen = lazyRoute(() =>
  import("./screens/dosyalar/index.screen")
);
const FirmalarScreen = lazyRoute(() =>
  import("./screens/firmalar/index.screen")
);
const MevzuatScreen = lazyRoute(
  () => import("./screens/system/MevzuatScreen"),
  "MevzuatScreen",
);
const ChangelogScreen = lazyRoute(() =>
  import("./screens/system/ChangelogScreen")
);
const ImportScreen = lazyRoute(() => import("./screens/system/ImportScreen"));
const HizliDosyaEkleScreen = lazyRoute(() =>
  import("./screens/system/HizliDosyaEkle.screen")
);
const HariciDosyaAktarScreen = lazyRoute(() =>
  import("./screens/system/harici-aktarim")
);
const YardimScreen = lazyRoute(() => import("./screens/system/YardimScreen"));
const AyarlarScreen = lazyRoute(() => import("./screens/ayarlar/index.screen"));
const TemaScreen = lazyRoute(() => import("./screens/ayarlar/TemaScreen"));
const AmbarScreen = lazyRoute(() => import("./screens/ambar/index.screen"));
const TestEkranlariScreen = lazyRoute(() =>
  import("./screens/test-ekranlari/index.screen")
);
const BirimlerScreen = lazyRoute(() =>
  import("./screens/birimler/index.screen")
);
const PersonelScreen = lazyRoute(() =>
  import("./screens/personel/index.screen")
);
const KomisyonlarScreen = lazyRoute(() =>
  import("./screens/komisyonlar/index.v2.screen")
);
const KomisyonGorevleriScreen = lazyRoute(() =>
  import("./screens/komisyon-gorevleri/index.screen")
);
const MalzemelerScreen = lazyRoute(() =>
  import("./screens/malzemeler/index.screen")
);
const TasinirKodScreen = lazyRoute(() =>
  import("./screens/tasinirkod/index.screen")
);
const KurumScreen = lazyRoute(() => import("./screens/kurum/index.screen"));
const ProfilScreen = lazyRoute(() => import("./screens/profil/index.screen"));
const SablonlarScreen = lazyRoute(() =>
  import("./screens/sablonlar/index.screen")
);
const FormBuilderScreen = lazyRoute(() =>
  import("./screens/sablonlar/formBuilder.screen")
);
const DegiskenlerScreen = lazyRoute(() =>
  import("./screens/sablonlar/degiskenler.screen")
);
const RaporlarScreen = lazyRoute(() =>
  import("./screens/raporlar/index.screen")
);
const OkasKodScreen = lazyRoute(() => import("./screens/okaskod/index.screen"));
const ButceKodScreen = lazyRoute(() =>
  import("./screens/butcekod/index.screen")
);
const BkmybsMaliYonetimScreen = lazyRoute(() =>
  import("./screens/bkmybs-mali-yonetim/index.screen")
);
const PozlarScreen = lazyRoute(() => import("./screens/pozlar/index.screen"));
const YeniPozScreen = lazyRoute(() => import("./screens/pozlar/yeni.screen"));
const PozDetayScreen = lazyRoute(() => import("./screens/pozlar/detay.screen"));
const TopluPozEkleScreen = lazyRoute(() =>
  import("./screens/pozlar/toplu.screen")
);
const OlcuBirimleriScreen = lazyRoute(() =>
  import("./screens/olcubirimleri/index.screen")
);
const YeniMalzemeScreen = lazyRoute(() =>
  import("./screens/malzemeler/yeni.screen")
);
const DosyaManageScreen = lazyRoute(
  () => import("./screens/dosyalar/manage.screen"),
  "DosyaManageScreen",
);
const KomisyonDetayScreen = lazyRoute(() =>
  import("./screens/komisyonlar/detay.screen")
);
const DosyaDataInspectorScreen = lazyRoute(
  () => import("./screens/dosyalar/DosyaDataInspectorScreen"),
);
const NotlarVeGorevlerScreen = lazyRoute(() =>
  import("./screens/notlar/index.screen")
);
const PlaygroundScreen = lazyRoute(() =>
  import("./screens/playground/index.screen")
);
const ProjelerScreen = lazyRoute(() =>
  import("./screens/projeler/index.screen")
);
const DevletIhale2886Screen = lazyRoute(() =>
  import("./screens/devlet-ihale-2886/index.screen")
);
const HesaplamaAraclariScreen = lazyRoute(() =>
  import("./screens/araclar/HesaplamaAraclariScreen")
);
const TakipScreen = lazyRoute(
  () => import("./screens/system/TakipScreen"),
  "TakipScreen",
);
const DosyaDetayScreen = lazyRoute(() =>
  import("./screens/dosya/dosyaDetay/DosyaDetayScreen")
);
const EbysScreen = lazyRoute(() => import("./screens/ebys/index.screen"));
const ModulMagazasiScreen = lazyRoute(() =>
  import("./screens/modul-magazasi/index.screen")
);
const SurecStudyosuScreen = lazyRoute(() =>
  import("./screens/modul-magazasi/SurecStudyosuScreen")
);
const TaslakYoneticisi = lazyRoute(() =>
  import("./screens/system/TaslakYoneticisi")
);
const DenetimMasasiScreen = lazyRoute(() =>
  import("./screens/denetim-masasi/DenetimMasasi.screen")
);
const CiktiMerkeziScreen = lazyRoute(
  () => import("./screens/dosya/CiktiMerkezi.screen"),
  "CiktiMerkeziScreen",
);
const BelgeOnizlemeScreen = lazyRoute(
  () => import("./screens/dosya/BelgeOnizleme.screen"),
  "BelgeOnizlemeScreen",
);
const IhtiyacRaporlariScreen = lazyRoute(
  () => import("./screens/ihtiyac-raporlari/IhtiyacRaporlariScreen"),
);

// SubScreens
const HazirlikVeIhtiyac = lazyRoute(
  () => import("./screens/dosya/SubScreens.screen"),
  "HazirlikVeIhtiyac",
);
const PiyasaFiyatArastirmasi = lazyRoute(
  () => import("./screens/dosya/SubScreens.screen"),
  "PiyasaFiyatArastirmasi",
);
const SiparisVeSozlesme = lazyRoute(
  () => import("./screens/dosya/SubScreens.screen"),
  "SiparisVeSozlesme",
);
const KabulVeOdeme = lazyRoute(
  () => import("./screens/dosya/SubScreens.screen"),
  "KabulVeOdeme",
);
const KlasorVeKapaklar = lazyRoute(
  () => import("./screens/dosya/SubScreens.screen"),
  "KlasorVeKapaklar",
);
const YaklasikMaliyetCetveli = lazyRoute(
  () => import("./screens/dosya/SubScreens.screen"),
  "YaklasikMaliyetCetveli",
);
const FaturaVeIrsaliye = lazyRoute(
  () => import("./screens/dosya/SubScreens.screen"),
  "FaturaVeIrsaliye",
);
const ImzaliBelgeler = lazyRoute(
  () => import("./screens/dosya/SubScreens.screen"),
  "ImzaliBelgeler",
);
const DosyaEvrakAkisi = lazyRoute(
  () => import("./screens/dosya/SubScreens.screen"),
  "DosyaEvrakAkisiScreen",
);
const DosyaBelgeYonetimi = lazyRoute(
  () => import("./screens/dosya/SubScreens.screen"),
  "DosyaBelgeYonetimiScreen",
);

const rootRoute = createRootRoute({
  component: screenwrapper,
});

const hesaplamaAraclariRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: APP_ROUTES.HESAPLAMA_ARACLARI,
  component: HesaplamaAraclariScreen,
});

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: APP_ROUTES.DASHBOARD,
  component: DashboardScreen,
});

const harcamaMerkeziRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: APP_ROUTES.HARCAMA_MERKEZI,
  component: HarcamaMerkeziScreen,
});

const piyasaFiyatArastirmalariMasasiRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: APP_ROUTES.PIYASA_FIYAT_ARASTIRMALARI_MASASI,
  component: PiyasaFiyatArastirmasiScreen,
});

const projelerRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: APP_ROUTES.PROJELER,
  component: ProjelerScreen,
});

const devletIhale2886Route = createRoute({
  getParentRoute: () => rootRoute,
  path: APP_ROUTES.DEVLET_IHALE_2886,
  component: DevletIhale2886Screen,
});

const dosyalarRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: APP_ROUTES.DOSYALAR,
  component: DosyalarScreen,
});

const yeniDosyaRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: APP_ROUTES.YENI_DOSYA,
  component: DosyaManageScreen,
});

const dosyaManageRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: APP_ROUTES.DOSYA_MANAGE,
  component: DosyaManageScreen,
});

const dosyaSihirbazRoute = createRoute({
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
  component: DosyaManageScreen,
});

const firmalarRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: APP_ROUTES.FIRMALAR,
  component: FirmalarScreen,
});

const personelRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: APP_ROUTES.PERSONEL,
  component: PersonelScreen,
});

const sablonlarRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: APP_ROUTES.SABLONLAR,
  component: SablonlarScreen,
});

const formBuilderRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: APP_ROUTES.FORM_BUILDER,
  component: FormBuilderScreen,
});

const degiskenlerRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: APP_ROUTES.DEGISKENLER,
  component: DegiskenlerScreen,
});

const komisyonlarRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: APP_ROUTES.KOMISYONLAR,
  component: KomisyonlarScreen,
});

const komisyonDetayRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: APP_ROUTES.KOMISYON_DETAY,
  component: KomisyonDetayScreen,
});

const komisyonGorevleriRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: APP_ROUTES.KOMISYON_GOREVLERI,
  component: KomisyonGorevleriScreen,
});

const takipRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: APP_ROUTES.TAKIP,
  component: TakipScreen,
});

const taslakYonetimiRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: APP_ROUTES.TASLAK_YONETIM,
  component: TaslakYoneticisi,
});

const denetimMasasiRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: APP_ROUTES.DENETIM_MASASI,
  component: DenetimMasasiScreen,
});

const ciktiMerkeziDashboardRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: APP_ROUTES.CIKTI_MERKEZI_DASHBOARD,
  component: CiktiMerkeziScreen,
});

const raporlarRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: APP_ROUTES.RAPORLAR,
  component: RaporlarScreen,
});

const ihtiyacRaporlariRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: APP_ROUTES.IHTIYAC_RAPORLARI,
  component: IhtiyacRaporlariScreen,
});

const okasKodRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: APP_ROUTES.OKAS_KOD,
  component: OkasKodScreen,
});

const butceKodRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: APP_ROUTES.BUTCE_KOD,
  component: ButceKodScreen,
});

const bkmybsMaliYonetimRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: APP_ROUTES.BKMYBS_MALI_YONETIM,
  component: BkmybsMaliYonetimScreen,
});

const pozlarRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: APP_ROUTES.POZLAR,
  component: PozlarScreen,
});

const yeniPozRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: APP_ROUTES.YENI_POZ,
  component: YeniPozScreen,
});

const pozDetayRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: APP_ROUTES.POZ_DETAY,
  component: PozDetayScreen,
});

const topluPozRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: APP_ROUTES.TOPLU_POZ_EKLE,
  component: TopluPozEkleScreen,
});

const mevzuatRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: APP_ROUTES.MEVZUAT,
  component: MevzuatScreen,
});

const changelogRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: APP_ROUTES.CHANGELOG,
  component: ChangelogScreen,
});

const yardimRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: APP_ROUTES.YARDIM,
  component: YardimScreen,
});

const importRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: APP_ROUTES.IMPORT,
  component: ImportScreen,
});

const hizliDosyaEkleRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: APP_ROUTES.HIZLI_DOSYA_EKLE,
  component: HizliDosyaEkleScreen,
});

const hariciDosyaAktarRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: APP_ROUTES.HARICI_DOSYA_AKTAR,
  component: HariciDosyaAktarScreen,
});

const ayarlarRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: APP_ROUTES.AYARLAR,
  component: AyarlarScreen,
});

const temaRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: APP_ROUTES.TEMA,
  component: TemaScreen,
});

const birimlerRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: APP_ROUTES.BIRIMLER,
  component: BirimlerScreen,
});

const ambarRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: APP_ROUTES.AMBAR,
  component: AmbarScreen,
});

const testEkranlariRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: APP_ROUTES.TEST_EKRANLARI,
  component: TestEkranlariScreen,
});

const malzemelerRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: APP_ROUTES.MALZEMELER,
  component: MalzemelerScreen,
});

const tasinirkodRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: APP_ROUTES.TASINIR_KOD,
  component: TasinirKodScreen,
});

const kurumRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: APP_ROUTES.KURUM,
  component: KurumScreen,
});

const profilRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: APP_ROUTES.PROFIL,
  component: ProfilScreen,
});

const dosyaRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/dosya",
  component: () => <Navigate to={APP_ROUTES.TAKIP} replace />,
});

const dosyaKunyeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: APP_ROUTES.DOSYA_KUNYE,
  component: DosyaDataInspectorScreen,
});

const dosyaDetayRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: APP_ROUTES.DOSYA_DETAY,
  component: DosyaDetayScreen,
});

// Dosya Aşamaları
const hazirlikVeIhtiyacRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: APP_ROUTES.HAZIRLIK_VE_IHTIYAC,
  component: HazirlikVeIhtiyac,
});

const piyasaFiyatArastirmasiRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: APP_ROUTES.PIYASA_FIYAT_ARASTIRMASI,
  component: PiyasaFiyatArastirmasi,
});

const siparisVeSozlesmeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: APP_ROUTES.SIPARIS_VE_SOZLESME,
  component: SiparisVeSozlesme,
});

const kabulVeOdemeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: APP_ROUTES.KABUL_VE_ODEME,
  component: KabulVeOdeme,
});

const klasorVeKapaklarRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: APP_ROUTES.KLASOR_VE_KAPAKLAR,
  component: KlasorVeKapaklar,
});

// Diğer Alt Modüller
const yaklasikMaliyetRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: APP_ROUTES.YAKLASIK_MALIYET,
  component: YaklasikMaliyetCetveli,
});

const ciktiMerkeziRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: APP_ROUTES.DOSYA_CIKTI_MERKEZI,
  component: CiktiMerkeziScreen,
});

const olcubirimleriRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: APP_ROUTES.OLCU_BIRIMLERI,
  component: OlcuBirimleriScreen,
});

const yeniMalzemeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: APP_ROUTES.YENI_MALZEME,
  component: YeniMalzemeScreen,
});

const faturaVeIrsaliyeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: APP_ROUTES.FATURA_VE_IRSALIYE,
  component: FaturaVeIrsaliye,
});

const belgeOnizlemeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: APP_ROUTES.BELGE_ONIZLEME,
  component: BelgeOnizlemeScreen,
});

const imzaliBelgelerRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: APP_ROUTES.IMZALI_BELGELER,
  component: ImzaliBelgeler,
});

const dosyaEvrakAkisiRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: APP_ROUTES.DOSYA_EVRAK_AKISI,
  component: DosyaEvrakAkisi,
});

const dosyaBelgeYonetimiRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: APP_ROUTES.DOSYA_BELGE_YONETIMI,
  component: DosyaBelgeYonetimi,
});

const dosyaSurecHaritasiRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: APP_ROUTES.DOSYA_SUREC_HARITASI,
  component: DosyaBelgeYonetimi,
});

const hakedisRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: APP_ROUTES.HAKEDIS,
  component: HakedisScreen,
});

const notlarRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: APP_ROUTES.NOTLAR,
  component: NotlarVeGorevlerScreen,
});

const playgroundRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: APP_ROUTES.PLAYGROUND,
  component: PlaygroundScreen,
});

const ebysRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: APP_ROUTES.EBYS,
  component: EbysScreen,
});

const BelgelerimScreen = lazyRoute(() =>
  import("./screens/belgelerim/BelgelerimScreen")
);

const modulMagazasiRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: APP_ROUTES.MODUL_MAGAZASI,
  component: ModulMagazasiScreen,
});

const surecStudyosuRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: APP_ROUTES.SUREC_STUDYOSU,
  component: SurecStudyosuScreen,
});

const belgelerimRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: APP_ROUTES.BELGELERIM,
  component: BelgelerimScreen,
});

const IslakImzaScreen = lazyRoute(() =>
  import("./screens/islak-imza/islak-imzali-belge.screen")
);

const islakImzaRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: APP_ROUTES.ISLAK_IMZA,
  component: IslakImzaScreen,
});

const routeTree = rootRoute.addChildren([
  indexRoute,
  harcamaMerkeziRoute,
  piyasaFiyatArastirmalariMasasiRoute,
  belgelerimRoute,
  projelerRoute,
  devletIhale2886Route,
  dosyalarRoute,
  yeniDosyaRoute,
  dosyaSihirbazRoute,
  dosyaManageRoute,
  firmalarRoute,
  personelRoute,
  sablonlarRoute,
  formBuilderRoute,
  degiskenlerRoute,
  komisyonlarRoute,
  komisyonDetayRoute,
  komisyonGorevleriRoute,
  takipRoute,
  taslakYonetimiRoute,
  denetimMasasiRoute,
  ciktiMerkeziDashboardRoute,
  raporlarRoute,
  okasKodRoute,
  butceKodRoute,
  bkmybsMaliYonetimRoute,
  pozlarRoute,
  yeniPozRoute,
  pozDetayRoute,
  topluPozRoute,
  mevzuatRoute,
  changelogRoute,
  importRoute,
  hizliDosyaEkleRoute,
  hariciDosyaAktarRoute,
  ayarlarRoute,
  temaRoute,
  birimlerRoute,
  ambarRoute,
  malzemelerRoute,
  yeniMalzemeRoute,
  tasinirkodRoute,
  olcubirimleriRoute,
  kurumRoute,
  profilRoute,
  dosyaRoute,
  dosyaKunyeRoute,
  dosyaDetayRoute,
  hazirlikVeIhtiyacRoute,
  piyasaFiyatArastirmasiRoute,
  siparisVeSozlesmeRoute,
  kabulVeOdemeRoute,
  klasorVeKapaklarRoute,
  yaklasikMaliyetRoute,
  ciktiMerkeziRoute,
  faturaVeIrsaliyeRoute,
  imzaliBelgelerRoute,
  dosyaEvrakAkisiRoute,
  dosyaBelgeYonetimiRoute,
  dosyaSurecHaritasiRoute,
  hakedisRoute,
  notlarRoute,
  playgroundRoute,
  yardimRoute,
  hesaplamaAraclariRoute,
  ebysRoute,
  modulMagazasiRoute,
  surecStudyosuRoute,
  belgeOnizlemeRoute,
  islakImzaRoute,
  ihtiyacRaporlariRoute,
  testEkranlariRoute,
]);

const hashHistory = createHashHistory();

export const router = createRouter({
  routeTree,
  history: hashHistory,
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
