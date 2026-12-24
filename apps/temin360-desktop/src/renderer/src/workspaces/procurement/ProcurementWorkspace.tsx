import React, { useEffect, useMemo } from "react";
import { Edit, Eye, Sparkles, X } from "lucide-react";
import { ActiveFileShortcuts } from "@renderer/components/layout/ActiveFileShortcuts";
import { useWorkspaceStore } from "@renderer/store/workspaceStore";
import { useSettingsStore } from "@renderer/store/settingsStore";
import { routeComponents } from "@renderer/routes";
import { normalizePath, useTabStore } from "@renderer/store/tabStore";
import { APP_ROUTES } from "@renderer/constants/routeConstants";
import { formatActiveDosyaLabel } from "@renderer/utils/formatDosyaNo";
import { formatTRY } from "@renderer/utils/formatters";
import { KurulumModal } from "@renderer/screens/kurulum/KurulumModal";
import { useWorkspaceSetupCheck } from "@renderer/screens/kurulum/useWorkspaceSetupCheck";

interface ProcurementWorkspaceProps {
  expiredPaths: Record<string, boolean>;
}

export const ProcurementWorkspace: React.FC<ProcurementWorkspaceProps> = (
  { expiredPaths },
) => {
  const {
    activeDosyaId,
    fileName,
    activeTeminNo,
    activeDosyaYili,
    activeYaklasikMaliyet,
  } = useWorkspaceStore();
  const loadActiveDosyaIdentity = useWorkspaceStore((s) =>
    s.loadActiveDosyaIdentity
  );
  const setActiveDosyaId = useWorkspaceStore((s) => s.setActiveDosyaId);
  const { alwaysShowQuickMenu } = useSettingsStore();
  const { tabs, activeTabPath, addTab } = useTabStore();

  // "Dosya Detayı" butonu (takip üst çubuğu) birleşik ekranı normal sekme olarak açar.
  useEffect(() => {
    const open = (): void => {
      addTab(APP_ROUTES.DOSYA_DETAY_MERKEZI);
    };
    window.addEventListener("dosya-detay:open", open);
    return () => window.removeEventListener("dosya-detay:open", open);
  }, [addTab]);
  const {
    needsSetup,
    isModalOpen,
    openSetupModal,
    closeSetupModal,
    recheckSetup,
  } = useWorkspaceSetupCheck();

  // 4734 İhale / Doğrudan Temin Modu
  const modeLabel = useMemo(() => {
    const saved = typeof window !== "undefined"
      ? localStorage.getItem("temin_procurement_mode")
      : null;
    if (saved === "devlet_ihale_2886") return "2886 Devlet İhale (Gelir)";
    if (saved === "ihale") return "4734 Açık İhale & İstisna";
    return "Doğrudan Temin (4734)";
  }, []);

  // İlk açılışta aktif dosya oturumdan gelir ve setActiveDosyaId çağrılmaz;
  // bu yüzden temin_no / bütçe yılını burada bir kez yükle.
  useEffect(() => {
    if (activeDosyaId && !activeTeminNo) {
      void loadActiveDosyaIdentity();
    }
  }, [activeDosyaId, activeTeminNo, loadActiveDosyaIdentity]);

  const isDosyaRoute = useMemo(() => {
    const cleanPath = normalizePath(activeTabPath).split("?")[0];
    return cleanPath.startsWith("/dosya") ||
      cleanPath === APP_ROUTES.YENI_DOSYA;
  }, [activeTabPath]);

  // Aktif dosya etiketi: ID yerine resmi temin numarası (varsa yıl ile birlikte).
  const activeDosyaLabel = useMemo(
    () =>
      formatActiveDosyaLabel({
        teminNo: activeTeminNo,
        butceYili: activeDosyaYili,
        dosyaId: activeDosyaId,
      }),
    [activeTeminNo, activeDosyaYili, activeDosyaId],
  );

  const activeDosyaMaliyetLabel = useMemo(() => {
    if (typeof activeYaklasikMaliyet !== "number") return null;
    return formatTRY(activeYaklasikMaliyet, { maximumFractionDigits: 0 });
  }, [activeYaklasikMaliyet]);

  // Aktif sekmenin başlığı
  const currentTabLabel = useMemo(() => {
    const activeTab = tabs.find((t) => t.path === activeTabPath);
    const cleanPath = normalizePath(activeTabPath).split("?")[0];

    if (cleanPath.startsWith("/mevzuat")) {
      return "Mevzuat ve Sistem Parametreleri";
    }
    if (cleanPath === APP_ROUTES.DOSYALAR) return "Doğrudan Temin Dosyaları";

    if (
      activeTab?.label && !activeTab.label.startsWith("/") &&
      activeTab.label !== "Doğrudan Temin"
    ) {
      return activeTab.label;
    }

    if (cleanPath === "/" || cleanPath === APP_ROUTES.DASHBOARD) {
      return "Gösterge Paneli";
    }
    if (cleanPath === APP_ROUTES.DOSYALAR) return "Doğrudan Temin Dosyaları";
    if (cleanPath === APP_ROUTES.PIYASA_FIYAT_ARASTIRMALARI_MASASI) {
      return "Piyasa Fiyat Araştırmaları Masası";
    }
    if (cleanPath === APP_ROUTES.SUREC_STUDYOSU) return "Süreç Stüdyosu";
    if (cleanPath === APP_ROUTES.ISLAK_IMZA) {
      return "Islak İmzalı Belge Yönetimi";
    }
    if (cleanPath === "/dosya" || cleanPath.startsWith("/dosya/")) {
      if (cleanPath === APP_ROUTES.BELGE_ONIZLEME) {
        return "A4 Belge Önizleme & Düzenleme";
      }
      if (cleanPath === APP_ROUTES.HAZIRLIK_VE_IHTIYAC) {
        return "1. İhtiyaç & Onay Aşaması";
      }
      if (cleanPath === APP_ROUTES.PIYASA_FIYAT_ARASTIRMASI) {
        return "2. Piyasa Fiyat Araştırması";
      }
      if (cleanPath === APP_ROUTES.SIPARIS_VE_SOZLESME) {
        return "3. Sipariş & Sözleşme";
      }
      if (cleanPath === APP_ROUTES.KABUL_VE_ODEME) {
        return "4. Muayene, Kabul & Ödeme";
      }
      if (cleanPath === APP_ROUTES.DOSYA_CIKTI_MERKEZI) {
        return "Çıktı & Belge Merkezi";
      }
      if (cleanPath === APP_ROUTES.DOSYA_BELGE_YONETIMI) {
        return "Dosya & Evrak Hazırlama";
      }
      return "Süreç Akışı & İşlemler";
    }
    if (cleanPath.startsWith("/malzemeler")) return "Malzeme & Kalemler";
    if (cleanPath.startsWith("/firmalar")) {
      return "İstekli Firmalar & Teklifler";
    }
    if (cleanPath.startsWith("/ihtiyac-raporlari")) return "İhtiyaç Raporları";
    if (cleanPath.startsWith("/komisyonlar")) return "Komisyon Yönetimi";
    if (cleanPath.startsWith("/rota-yonetimi")) {
      return "Belge Rota & Onay Akışı";
    }
    if (cleanPath.startsWith("/ambar")) return "Taşınır & Ambar Yönetimi";
    if (cleanPath.startsWith("/projeler")) return "Proje Yönetimi";
    if (cleanPath.startsWith("/sablonlar")) return "Şablon Yönetimi";
    if (cleanPath.startsWith("/ayarlar")) return "Sistem Ayarları";
    if (cleanPath.startsWith("/profil")) return "Kullanıcı Profili";
    if (cleanPath.startsWith("/yardim")) return "Yardım & Kılavuzlar";
    if (cleanPath.startsWith("/birimler")) return "Birim Yönetimi";
    if (cleanPath.startsWith("/personel")) return "Personel Yönetimi";
    if (cleanPath.startsWith("/kurum")) return "Kurum Bilgileri";
    if (cleanPath.startsWith("/devlet-ihale-2886")) {
      return "2886 Satış & Kiralama Masası";
    }
    if (cleanPath.startsWith("/ebys")) return "EBYS Resmî Yazışma";
    if (cleanPath.startsWith("/degiskenler")) {
      return "Özel Belge & Yer Tutucular";
    }
    if (cleanPath.startsWith("/mevzuat")) {
      return "Mevzuat ve Sistem Parametreleri";
    }
    if (cleanPath.startsWith(APP_ROUTES.BKMYBS_MALI_YONETIM)) {
      return "5018 BKMYBS & Mali Yönetim (Beta)";
    }
    return "Satın Alma İşlemleri";
  }, [tabs, activeTabPath]);

  return (
    <div className="flex flex-1 min-h-0 overflow-hidden relative">
      {/* Sol Hızlı Erişim Simgeleri */}
      {(activeDosyaId || alwaysShowQuickMenu) && <ActiveFileShortcuts />}

      {/* Ana Çalışma Alanı (Breadcrumb + Sekme İçeriği) */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
        {/* İç Çalışma Masası Üst Bilgi Barı (Mali Masası ile Birebir Uyumlu Breadcrumb) */}
        <div className="px-4 sm:px-5 py-1.5 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 shrink-0 flex items-center justify-between gap-3 select-none">
          <div className="flex items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => addTab("/")}
              className="font-bold text-slate-500 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer"
              title="Satın Alma Ana Sayfası"
            >
              Satın Alma Masası
            </button>
            <span className="text-slate-300 dark:text-slate-700">/</span>
            <button
              type="button"
              onClick={() => addTab(APP_ROUTES.DOSYALAR)}
              className="font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
              title={modeLabel}
              data-testid="procurement-mode-badge"
            >
              {modeLabel}
            </button>
            {isDosyaRoute && activeDosyaId && (
              <>
                <span className="text-slate-300 dark:text-slate-700">/</span>
                <button
                  type="button"
                  onClick={() => addTab("/dosya")}
                  className="font-semibold text-slate-700 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer"
                  title="Aktif Dosya Sürecine Git"
                >
                  Dosya {activeDosyaLabel}
                </button>
              </>
            )}
            {normalizePath(activeTabPath).split("?")[0] !==
                APP_ROUTES.DOSYALAR && (
              <>
                <span className="text-slate-300 dark:text-slate-700">/</span>
                <span className="font-bold text-slate-800 dark:text-slate-200 truncate max-w-xs md:max-w-md">
                  {currentTabLabel}
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-2">
            {needsSetup && (
              <button
                type="button"
                onClick={openSetupModal}
                className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-amber-500 hover:bg-amber-600 text-white flex items-center gap-1.5 shadow-xs transition-all cursor-pointer animate-pulse"
                title="Kurum, birim ve personeller henüz tanımlanmamış. Hızlı kurulum sihirbazını açın."
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>İlk Kurulumu Yap</span>
              </button>
            )}
            {activeDosyaId
              ? (
                <div className="inline-flex items-center gap-1 rounded-full border border-blue-200/80 bg-white/95 pl-2.5 pr-1 py-0.5 shadow-2xs ring-1 ring-blue-500/5 transition-colors hover:border-blue-300 dark:border-blue-800/70 dark:bg-slate-900/90 dark:hover:border-blue-700">
                  <button
                    type="button"
                    onClick={() => addTab(APP_ROUTES.DOSYA_DETAY_MERKEZI)}
                    aria-label={`Aktif dosya ${activeDosyaLabel} detayını aç`}
                    className="inline-flex items-center gap-1.5 rounded-full py-0.5 text-left transition-colors cursor-pointer group"
                  >
                    <span className="relative flex h-2 w-2 shrink-0">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-blue-400 opacity-60" />
                      <span className="relative inline-flex h-2 w-2 rounded-full bg-blue-600 dark:bg-blue-400" />
                    </span>
                    <span className="text-[10px] font-semibold tracking-wide text-slate-500 dark:text-slate-400">
                      Aktif
                    </span>
                    <span className="text-[11px] font-extrabold tabular-nums text-slate-900 transition-colors group-hover:text-blue-700 dark:text-white dark:group-hover:text-blue-300">
                      {activeDosyaLabel}
                    </span>
                    {activeDosyaMaliyetLabel && (
                      <span className="rounded-full bg-blue-50 px-2 py-0.5 font-mono text-[10px] font-bold tabular-nums text-blue-700 ring-1 ring-inset ring-blue-200/70 dark:bg-blue-950/60 dark:text-blue-300 dark:ring-blue-800/60">
                        {activeDosyaMaliyetLabel}
                      </span>
                    )}
                  </button>

                  <span className="mx-0.5 h-3.5 w-px bg-slate-200 dark:bg-slate-700" />

                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        addTab(APP_ROUTES.DOSYA_DETAY_MERKEZI);
                      }}
                      title="Detayı aç"
                      aria-label="Detayı aç"
                      className="flex h-6 w-6 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-blue-50 hover:text-blue-600 dark:text-slate-400 dark:hover:bg-blue-950/60 dark:hover:text-blue-400 cursor-pointer"
                    >
                      <Eye className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        addTab(`${APP_ROUTES.YENI_DOSYA}?id=${activeDosyaId}`);
                      }}
                      title="Düzenle"
                      aria-label="Dosyayı düzenle"
                      className="flex h-6 w-6 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-amber-50 hover:text-amber-600 dark:text-slate-400 dark:hover:bg-amber-950/60 dark:hover:text-amber-400 cursor-pointer"
                    >
                      <Edit className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveDosyaId(null);
                      }}
                      title="Kapat"
                      aria-label="Aktif dosyayı kapat"
                      className="flex h-6 w-6 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:text-slate-500 dark:hover:bg-rose-950/60 dark:hover:text-rose-400 cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )
              : (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[10px] font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-800/80 dark:text-slate-400">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  Satın Alma Oturumu: Aktif
                </span>
              )}
          </div>
        </div>

        {/* Ana Sayfa İçerik Alanı */}
        <main className="flex-1 min-h-0 relative overflow-hidden">
          {tabs.map((tab) => {
            const isActive = tab.path === activeTabPath;
            const isExpired = expiredPaths[tab.path];

            if (isExpired) return null;

            const cleanPath = normalizePath(tab.path).split("?")[0];
            const Component = routeComponents[cleanPath];
            if (!Component) return null;

            const isDossierScopedTab = cleanPath === "/dosya" ||
              cleanPath.startsWith("/dosya/") ||
              cleanPath.startsWith("/rota-yonetimi");
            const tabKey = isDossierScopedTab
              ? `${tab.path}::dosya_${activeDosyaId ?? "none"}`
              : tab.path;

            return (
              <div
                key={tabKey}
                style={{ display: isActive ? "block" : "none" }}
                aria-hidden={!isActive ? "true" : undefined}
                className={cleanPath === APP_ROUTES.BELGE_ONIZLEME ||
                    cleanPath === APP_ROUTES.DOSYA_BELGE_YONETIMI
                  ? "h-full w-full absolute inset-0 p-0 overflow-hidden"
                  : "h-full w-full absolute inset-0 p-6 overflow-auto custom-scrollbar"}
              >
                <Component />
              </div>
            );
          })}
        </main>
      </div>

      <KurulumModal
        isOpen={isModalOpen}
        onClose={closeSetupModal}
        onSuccess={() => {
          recheckSetup();
        }}
      />
    </div>
  );
};
