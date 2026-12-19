import React, { useEffect, useMemo, useState } from "react";
import { Layers, Maximize2 } from "lucide-react";
import { useGlobalDocumentPreviewStore } from "../../store/globalDocumentPreviewStore";
import { useTabStore } from "../../store/tabStore";
import { useWorkspaceStore } from "../../store/workspaceStore";
import { DocumentPreviewModalV3 } from "./components/DocumentPreviewModalV3";
import { DocumentPreviewModalV3Sandbox } from "./components/DocumentPreviewModalV3Sandbox";
import { DocumentPreviewModalV4 } from "./components/DocumentPreviewModalV4";
import {
  DocumentPreviewVersion,
  PREVIEW_VERSION_EVENT,
  getStoredDocumentPreviewVersion,
  parseDocumentPreviewVersion,
  setStoredDocumentPreviewVersion,
} from "../../constants/documentPreviewVersion";
import { APP_ROUTES } from "@renderer/constants/routeConstants";
import type { DocumentSource } from "./components/DocumentPreviewModalV3/types";

export function BelgeOnizlemeScreen(): React.JSX.Element | null {
  const [previewVersion, setPreviewVersion] = useState<DocumentPreviewVersion>(
    getStoredDocumentPreviewVersion,
  );

  useEffect(() => {
    const onVersionChange = (event: Event): void => {
      const detail = (event as CustomEvent<string>).detail;
      const parsed = parseDocumentPreviewVersion(detail);
      if (parsed) {
        setPreviewVersion(parsed);
      }
    };
    window.addEventListener(PREVIEW_VERSION_EVENT, onVersionChange);
    return () => {
      window.removeEventListener(PREVIEW_VERSION_EVENT, onVersionChange);
    };
  }, []);

  const handleChangePreviewVersion = (next: DocumentPreviewVersion): void => {
    setPreviewVersion(next);
    setStoredDocumentPreviewVersion(next);
  };

  const {
    tabs,
    activeTabId,
    isBalloon,
    setIsBalloon,
    switchTab,
    closeTab,
    openDocument,
    closeDocument,
  } = useGlobalDocumentPreviewStore();
  const { activeTabPath, closeTab: closeAppTab } = useTabStore();
  const storeActiveDosyaId = useWorkspaceStore((s) => s.activeDosyaId);

  // URL'den olası parametreleri oku
  const searchParams = useMemo(() => {
    return new URLSearchParams(activeTabPath.split("?")[1] || "");
  }, [activeTabPath]);

  const urlDocId = searchParams.get("doc") || searchParams.get("documentId") ||
    null;
  const urlDosyaId = storeActiveDosyaId ||
    (searchParams.get("id") ? Number(searchParams.get("id")) : null);
  const urlRaporId = searchParams.get("raporId")
    ? Number(searchParams.get("raporId"))
    : null;
  const urlSourceKind = searchParams.get("sourceKind") ||
    (urlRaporId ? "ihtiyacRaporu" : urlDosyaId ? "dosya" : undefined);
  const urlTitle = searchParams.get("title")
    ? decodeURIComponent(searchParams.get("title") || "")
    : undefined;

  const urlSource: DocumentSource | undefined = useMemo(() => {
    if (urlSourceKind === "ihtiyacRaporu" && urlRaporId) {
      return { kind: "ihtiyacRaporu", raporId: urlRaporId };
    }
    if (urlDosyaId) {
      return { kind: "dosya", dosyaId: urlDosyaId };
    }
    return undefined;
  }, [urlSourceKind, urlRaporId, urlDosyaId]);

  // Eğer store'da henüz sekme yoksa ama URL'de parametre varsa otomatik olarak store'a yükle
  useEffect(() => {
    if (tabs.length === 0 && urlDocId) {
      openDocument({
        documentId: urlDocId,
        dosyaId: urlDosyaId,
        raporId: urlRaporId,
        source: urlSource,
        documentTitle: urlTitle,
      });
    }
  }, [
    tabs.length,
    urlDocId,
    urlDosyaId,
    urlRaporId,
    urlSource,
    urlTitle,
    openDocument,
  ]);

  const activeTab = useMemo(() => {
    if (activeTabId) {
      const match = tabs.find((t) => t.tabId === activeTabId);
      if (match) return match;
    }
    if (urlDocId) {
      const match = tabs.find((t) => t.documentId === urlDocId);
      if (match) return match;
    }
    return tabs[0] || null;
  }, [tabs, activeTabId, urlDocId]);

  // Aktif sekme değiştiğinde üst sekme başlığını güncelle
  useEffect(() => {
    if (activeTab && activeTabPath.startsWith(APP_ROUTES.BELGE_ONIZLEME)) {
      const docTitle = activeTab.documentTitle || activeTab.documentId;
      useTabStore.getState().updateTabLabel(activeTabPath, `📄 ${docTitle}`);
    }
  }, [activeTab, activeTabPath]);

  // İç sekmeyi değiştirme
  const handleSwitchTab = (tabId: string): void => {
    switchTab(tabId);
    const target = tabs.find((t) => t.tabId === tabId);
    if (target && activeTabPath.startsWith(APP_ROUTES.BELGE_ONIZLEME)) {
      const docTitle = target.documentTitle || target.documentId;
      useTabStore.getState().updateTabLabel(activeTabPath, `📄 ${docTitle}`);
    }
  };

  // İç sekmeyi kapatma (son sekme kapandığında üst sekmeyi de kapat)
  const handleCloseInnerTab = (tabId: string): void => {
    const targetTab = tabs.find((t) => t.tabId === tabId);
    if (
      targetTab?.editorState?.isDirty &&
      typeof window !== "undefined" &&
      !window.confirm(
        "Belgede kaydedilmemiş değişiklikler var. Sekmeyi kapatmak istediğinize emin misiniz?",
      )
    ) {
      return;
    }
    const isLastTab = tabs.length <= 1;
    closeTab(tabId);
    if (isLastTab) {
      if (activeTabPath.startsWith(APP_ROUTES.BELGE_ONIZLEME)) {
        const nextPath = closeAppTab(activeTabPath);
        if (nextPath && typeof window !== "undefined") {
          window.location.hash = nextPath;
        }
      }
    }
  };

  // Tüm önizleme ekranını kapatma
  const handleClose = (): void => {
    if (
      tabs.some((t) => t.editorState?.isDirty) &&
      typeof window !== "undefined" &&
      !window.confirm(
        "Açık belgelerde kaydedilmemiş değişiklikler var. Önizlemeyi kapatmak istediğinize emin misiniz?",
      )
    ) {
      return;
    }
    closeDocument();
    if (activeTabPath.startsWith(APP_ROUTES.BELGE_ONIZLEME)) {
      const nextPath = closeAppTab(activeTabPath);
      if (nextPath && typeof window !== "undefined") {
        window.location.hash = nextPath;
      }
    }
  };

  // Yüzen balon modundaysa, iki host'un aynı anda render edilmesini engelle
  if (isBalloon) {
    return (
      <div className="h-full w-full flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 gap-3 p-6">
        <div className="w-12 h-12 rounded-2xl bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shadow-xs">
          <Layers className="w-6 h-6" />
        </div>
        <div className="text-center">
          <h3 className="font-bold text-sm text-slate-800 dark:text-slate-100">
            Belge Yüzen Balon Modunda Açık
          </h3>
          <p className="text-xs text-slate-400 mt-1 max-w-sm">
            {activeTab?.documentTitle || activeTab?.documentId || "Belge"}{" "}
            ekranın sağ alt köşesinde kompakt balon olarak görüntüleniyor.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setIsBalloon(false)}
          className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer flex items-center gap-2"
        >
          <Maximize2 className="w-4 h-4" />
          <span>Tam Boyuta Genişlet</span>
        </button>
      </div>
    );
  }

  const urlVersion = searchParams.get("v");
  const effectiveVersion: DocumentPreviewVersion =
    parseDocumentPreviewVersion(urlVersion) ?? previewVersion;

  const ActivePreviewModal = effectiveVersion === DocumentPreviewVersion.V4
    ? DocumentPreviewModalV4
    : effectiveVersion === DocumentPreviewVersion.V3_SANDBOX
    ? DocumentPreviewModalV3Sandbox
    : DocumentPreviewModalV3;

  const versionSwitcher = (
    <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-[70] flex items-center gap-1 rounded-full bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200 dark:border-slate-700 shadow-md p-0.5 text-[11px] font-semibold opacity-85 hover:opacity-100 transition-opacity">
      <button
        type="button"
        onClick={() => handleChangePreviewVersion(DocumentPreviewVersion.V3)}
        className={`px-2.5 py-0.5 rounded-full cursor-pointer transition-colors ${
          effectiveVersion === DocumentPreviewVersion.V3
            ? "bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900"
            : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
        }`}
      >
        V3
      </button>
      <button
        type="button"
        onClick={() => handleChangePreviewVersion(DocumentPreviewVersion.V3_SANDBOX)}
        className={`px-2.5 py-0.5 rounded-full cursor-pointer transition-colors ${
          effectiveVersion === DocumentPreviewVersion.V3_SANDBOX
            ? "bg-amber-600 text-white"
            : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
        }`}
      >
        V3 Sandbox
      </button>
      <button
        type="button"
        onClick={() => handleChangePreviewVersion(DocumentPreviewVersion.V4)}
        className={`px-2.5 py-0.5 rounded-full cursor-pointer transition-colors ${
          effectiveVersion === DocumentPreviewVersion.V4
            ? "bg-indigo-600 text-white"
            : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
        }`}
      >
        V4 (YENİ)
      </button>
    </div>
  );

  // Henüz sekme yüklenmemişse URL parametreleriyle tekil render et
  if (!activeTab) {
    if (!urlDocId) {
      return (
        <div className="h-full w-full flex items-center justify-center bg-slate-50 dark:bg-slate-900 text-slate-500 text-sm">
          Açık belge bulunamadı.
        </div>
      );
    }
    return (
      <>
        <ActivePreviewModal
          isOpen={true}
          documentId={urlDocId}
          dosyaId={urlDosyaId}
          source={urlSource}
          isModal={false}
          onClose={handleClose}
          tabs={tabs}
          activeTabId={activeTabId}
          onSwitchTab={handleSwitchTab}
          onCloseTab={handleCloseInnerTab}
          onAddTab={openDocument}
          isBalloon={false}
          onToggleBalloon={() => setIsBalloon(true)}
        />
        {versionSwitcher}
      </>
    );
  }

  const effectiveSource = activeTab.source ||
    (activeTab.raporId
      ? { kind: "ihtiyacRaporu", raporId: activeTab.raporId }
      : activeTab.dosyaId
      ? { kind: "dosya", dosyaId: activeTab.dosyaId }
      : undefined);

  return (
    <>
      <ActivePreviewModal
        key={`${activeTab.tabId}::${activeTab.dosyaId ?? "none"}`}
        isOpen={true}
        documentId={activeTab.documentId}
        persistentDocumentId={activeTab.persistentDocumentId}
        scopeType={activeTab.scopeType}
        scopeId={activeTab.scopeId}
        scopeKey={activeTab.scopeKey}
        allowDuplicateCopy={activeTab.allowDuplicateCopy}
        copyId={activeTab.copyId}
        dosyaId={activeTab.dosyaId}
        source={effectiveSource}
        initialTemplateId={activeTab.initialTemplateId || activeTab.documentId}
        currentStage={activeTab.stage || undefined}
        invitedFirms={activeTab.invitedFirms}
        selectedFirma={activeTab.selectedFirma}
        initialData={activeTab.initialData || undefined}
        isModal={false}
        onClose={handleClose}
        tabs={tabs}
        activeTabId={activeTab.tabId}
        onSwitchTab={handleSwitchTab}
        onCloseTab={handleCloseInnerTab}
        onAddTab={openDocument}
        isBalloon={false}
        onToggleBalloon={() => setIsBalloon(true)}
      />
      {versionSwitcher}
    </>
  );
}

export default BelgeOnizlemeScreen;
