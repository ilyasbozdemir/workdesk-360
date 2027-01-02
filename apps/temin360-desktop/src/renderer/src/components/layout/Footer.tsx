import React, { lazy, useEffect, useMemo, useState } from "react";
import { DesktopFooter, type DesktopFooterMetaItem } from "@worksuite-360/ui";
import packageJson from "../../../../../package.json";
import { useWorkspaceStore } from "../../store/workspaceStore";
import { useSettingsStore } from "../../store/settingsStore";
import { useTabStore } from "../../store/tabStore";
import { useShallow } from "zustand/react/shallow";
import { GoogleDriveFooterWidget } from "./GoogleDriveFooterWidget";
import { SyncPopover } from "./header/SyncPopover";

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

  const metaItems = useMemo<DesktopFooterMetaItem[]>(() => {
    const items: DesktopFooterMetaItem[] = [];
    if (activeDosyaId && eButceKodu) {
      items.push({ label: "Bütçe", value: eButceKodu, mono: true });
    } else if (!activeDosyaId && activeMeta?.updated_at) {
      items.push({
        label: "Son Güncelleme",
        value: new Date(activeMeta.updated_at).toLocaleString("tr-TR"),
      });
    }
    return items;
  }, [activeDosyaId, eButceKodu, activeMeta?.updated_at]);

  return (
    <>
      <DesktopFooter
        fileName={fileName || undefined}
        fileTitle="Veritabanı & Dosya Bilgileri"
        onFileClick={fileName ? () => addTab("/dosya/veritabani") : undefined}
        institutionName={activeDosyaId ? institutionName || undefined : undefined}
        metaItems={metaItems}
        center={<GoogleDriveFooterWidget />}
        right={
          <SyncPopover
            placement="footer"
            localIp={localIp}
            onOpenNetworkSync={() => setShowNetwork(true)}
          />
        }
        version={appVersion}
        aboutLabel="Hakkında"
        onAboutClick={() => setShowAbout(true)}
      />

      <AboutModal isOpen={showAbout} onClose={() => setShowAbout(false)} />
      {showNetwork && (
        <NetworkSyncModal onClose={() => setShowNetwork(false)} />
      )}
    </>
  );
}
