import React, { lazy, useEffect, useState } from "react";
import { Globe, Info, Wifi, WifiOff } from "lucide-react";
import packageJson from "../../../../../package.json";
import { useOnlineStatus } from "../../hooks/useOnlineStatus";
import { useWorkspaceStore } from "../../store/workspaceStore";
import { useSettingsStore } from "../../store/settingsStore";
import { useTabStore } from "../../store/tabStore";
import { useShallow } from "zustand/react/shallow";
import { GoogleDriveFooterWidget } from "./GoogleDriveFooterWidget";

const AboutModal = lazy(() =>
  import("../ui/AboutModal").then((m) => ({ default: m.AboutModal }))
);
const NetworkSyncModal = lazy(() =>
  import("../network/NetworkSyncModal").then((m) => ({
    default: m.NetworkSyncModal,
  }))
);

export function Footer(): React.JSX.Element {
  const { activeMeta, activeDosyaId, fileName } = useWorkspaceStore(
    useShallow((s) => ({
      activeMeta: s.activeMeta,
      activeDosyaId: s.activeDosyaId,
      fileName: s.fileName,
    })),
  );
  const { institutionName, eButceKodu } = useSettingsStore(
    useShallow((s) => ({
      institutionName: s.institutionName,
      eButceKodu: s.eButceKodu,
    })),
  );
  const addTab = useTabStore((s) => s.addTab);
  const [showAbout, setShowAbout] = useState(false);
  const [showNetwork, setShowNetwork] = useState(false);
  const [appVersion, setAppVersion] = useState(packageJson.version);
  const [localIp, setLocalIp] = useState<string | null>(null);
  const isOnline = useOnlineStatus();

  const fetchVersion = (): void => {
    if ((window as any).api?.getAppVersion) {
      (window as any).api
        .getAppVersion()
        .then((v: string) => {
          if (v) setAppVersion(v);
        })
        .catch(console.error);
    }
  };

  useEffect(() => {
    fetchVersion();
    if ((window as any).api?.getLocalIp) {
      (window as any).api
        .getLocalIp()
        .then((ip: string) => {
          if (ip) setLocalIp(ip);
        })
        .catch(console.error);
    }
    const handleOpenNetworkSync = (): void => setShowNetwork(true);
    window.addEventListener("open-network-sync-modal", handleOpenNetworkSync);
    return () => {
      window.removeEventListener(
        "open-network-sync-modal",
        handleOpenNetworkSync,
      );
    };
  }, []);

  return (
    <footer className="h-8 shrink-0 bg-slate-100 dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800/80 px-4 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 select-none z-40">
      <div className="flex items-center space-x-2">
        {fileName && (
          <button
            type="button"
            onClick={() => addTab("/dosya/veritabani")}
            title="Veritabanı & Dosya Bilgileri"
            className="font-semibold text-slate-700 dark:text-slate-300 truncate max-w-[200px] hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer hover:underline"
          >
            📄 {fileName}
          </button>
        )}
        {activeDosyaId && (
          <>
            <span className="w-px h-3 bg-slate-300 dark:bg-slate-750"></span>
            {institutionName && (
              <span className="truncate max-w-[150px]" title={institutionName}>
                🏢 {institutionName}
              </span>
            )}
            {eButceKodu && (
              <>
                <span className="w-px h-3 bg-slate-300 dark:bg-slate-750">
                </span>
                <span className="flex items-center gap-1">
                  <span className="font-bold text-[9px] uppercase text-slate-450 dark:text-slate-500 tracking-wider">
                    Bütçe:
                  </span>
                  <span className="font-mono font-semibold text-slate-700 dark:text-slate-305">
                    {eButceKodu}
                  </span>
                </span>
              </>
            )}
          </>
        )}
        {!activeDosyaId && activeMeta?.updated_at && (
          <>
            <span className="w-px h-3 bg-slate-300 dark:bg-slate-705"></span>
            <span className="text-slate-650 dark:text-slate-400">
              Son Güncelleme:{" "}
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                {new Date(activeMeta.updated_at).toLocaleString("tr-TR")}
              </span>
            </span>
          </>
        )}
      </div>

      <div className="flex items-center justify-center">
        <GoogleDriveFooterWidget />
      </div>

      <div className="flex items-center space-x-2">
        <span
          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-medium border ${
            isOnline
              ? "bg-emerald-50/70 text-emerald-700 border-emerald-200/80 dark:bg-emerald-950/30 dark:text-emerald-300 dark:border-emerald-900/60"
              : "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800"
          }`}
          title={isOnline
            ? "İnternet bağlantısı aktif"
            : "İnternet bağlantısı yok — çevrimdışı modda çalışıyorsunuz"}
        >
          {isOnline
            ? (
              <>
                <span
                  className="w-1.5 h-1.5 rounded-full bg-emerald-500"
                  aria-hidden
                />
                <Globe className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                <span>İnternet Bağlı</span>
              </>
            )
            : (
              <>
                <span
                  className="w-1.5 h-1.5 rounded-full bg-amber-500"
                  aria-hidden
                />
                <WifiOff className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                <span>Çevrimdışı</span>
              </>
            )}
        </span>

        <span className="flex items-center gap-1.5 font-mono text-[11px]">
          <>v{appVersion}</>
        </span>

        <button
          onClick={() => setShowNetwork(true)}
          className="flex items-center space-x-1 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors cursor-pointer px-2 py-1 rounded-md hover:bg-emerald-50 dark:hover:bg-emerald-500/10 text-emerald-500 font-medium"
          title="Ağ Senkronizasyonu"
        >
          <Wifi className="w-3.5 h-3.5" />
          <span>Ağ Paylaşımı {localIp && `(${localIp})`}</span>
        </button>

        <button
          onClick={() => setShowAbout(true)}
          className="flex items-center space-x-1 hover:text-slate-800 dark:hover:text-slate-200 transition-colors cursor-pointer px-2 py-1 rounded-md hover:bg-slate-200 dark:hover:bg-slate-800"
          title="Hakkında & Lisans"
        >
          <Info className="w-3.5 h-3.5" />
          <span>Hakkında</span>
        </button>
      </div>

      <AboutModal isOpen={showAbout} onClose={() => setShowAbout(false)} />
      {showNetwork && <NetworkSyncModal
        onClose={() => setShowNetwork(false)}
      />}
    </footer>
  );
}
