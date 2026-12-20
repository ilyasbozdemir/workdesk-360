import React from "react";
import { DocumentPreviewVersion } from "../../../constants/documentPreviewVersion";
import { DocumentPreviewModalV3 } from "../../../screens/dosya/components/DocumentPreviewModalV3/index.screen";
import { DocumentPreviewModalV3Sandbox } from "../../../screens/dosya/components/DocumentPreviewModalV3Sandbox/index.screen";
import { DocumentPreviewModalV4Sandbox } from "../../../screens/dosya/components/DocumentPreviewModalV4Sandbox/index.screen";
import { DocumentPreviewModalV5Sandbox } from "../../../screens/dosya/components/DocumentPreviewModalV5Sandbox/index.screen";
import type { DocumentSource } from "../../../store/globalDocumentPreviewStore";
import { DocumentEditorHostAdapter } from "./components/DocumentEditorHostAdapter";
import { EmptyPreviewState } from "./components/EmptyPreviewState";
import { PreviewVersionSwitcher } from "./components/PreviewVersionSwitcher";
import { useGlobalDocumentPreviewHost } from "./index.hooks";

const PREVIEW_MODAL_BY_VERSION = {
  [DocumentPreviewVersion.V3]: DocumentPreviewModalV3,
  [DocumentPreviewVersion.V3_SANDBOX]: DocumentPreviewModalV3Sandbox,
  [DocumentPreviewVersion.V4]: DocumentEditorHostAdapter,
  [DocumentPreviewVersion.V4_SANDBOX]: DocumentPreviewModalV4Sandbox,
  [DocumentPreviewVersion.V5_SANDBOX]: DocumentPreviewModalV5Sandbox,
} as const;

export interface GlobalDocumentPreviewHostProps {
  /** 'balloon': screenwrapper içinde yüzen balon modu; 'inline': BelgeOnizlemeScreen içi tam ekran modu */
  mode?: "balloon" | "inline";
  urlDocId?: string | null;
  urlDosyaId?: number | null;
  urlSource?: DocumentSource;
  urlVersion?: string | null;
  onCloseOverride?: () => void;
  onSwitchTabOverride?: (tabId: string) => void;
  onCloseTabOverride?: (tabId: string) => void;
  showVersionSwitcher?: boolean;
}

export function GlobalDocumentPreviewHost({
  mode = "balloon",
  urlDocId = null,
  urlDosyaId = null,
  urlSource,
  urlVersion = null,
  onCloseOverride,
  onSwitchTabOverride,
  onCloseTabOverride,
  showVersionSwitcher = false,
}: GlobalDocumentPreviewHostProps): React.JSX.Element | null {
  const {
    hidden,
    effectiveVersion,
    activeTab,
    effectiveSource,
    tabs,
    activeTabId,
    isOpen,
    handleChangePreviewVersion,
    handleClose,
    handleSwitchTab,
    handleCloseTab,
    handleToggleBalloon,
    openDocument,
  } = useGlobalDocumentPreviewHost({
    mode,
    urlDocId,
    urlVersion,
    onCloseOverride,
    onSwitchTabOverride,
    onCloseTabOverride,
  });

  console.debug("[GlobalDocumentPreviewHost] debug", {
    mode,
    urlDocId,
    urlDosyaId,
    urlSource,
    urlVersion,
    hidden,
    effectiveVersion,
    effectiveSource,
    isOpen,
    activeTabId,
    activeTab: activeTab
      ? {
        tabId: activeTab.tabId,
        documentId: activeTab.documentId,
        persistentDocumentId: activeTab.persistentDocumentId,
        dosyaId: activeTab.dosyaId,
        scopeType: activeTab.scopeType,
        scopeId: activeTab.scopeId,
        scopeKey: activeTab.scopeKey,
        copyId: activeTab.copyId,
        allowDuplicateCopy: activeTab.allowDuplicateCopy,
        initialTemplateId: activeTab.initialTemplateId,
        stage: activeTab.stage,
        invitedFirms: activeTab.invitedFirms,
        selectedFirma: activeTab.selectedFirma,
        hasInitialData: Boolean(activeTab.initialData),
      }
      : null,
    tabs: tabs.map((tab) => ({
      tabId: tab.tabId,
      documentId: tab.documentId,
      dosyaId: tab.dosyaId,
    })),
    versionComponent: PREVIEW_MODAL_BY_VERSION[effectiveVersion]?.name ?? null,
  });

  if (hidden) return null;

  const ActiveDocumentPreviewModal = PREVIEW_MODAL_BY_VERSION[effectiveVersion];
  const versionSwitcher = showVersionSwitcher
    ? (
      <PreviewVersionSwitcher
        effectiveVersion={effectiveVersion}
        onChangeVersion={handleChangePreviewVersion}
      />
    )
    : null;

  if (!activeTab) {
    if (mode === "inline" && urlDocId) {
      return (
        <>
          <ActiveDocumentPreviewModal
            isOpen={true}
            documentId={urlDocId}
            dosyaId={urlDosyaId}
            source={urlSource}
            isModal={false}
            onClose={handleClose}
            tabs={tabs}
            activeTabId={activeTabId}
            onSwitchTab={handleSwitchTab}
            onCloseTab={handleCloseTab}
            onAddTab={openDocument}
            isBalloon={false}
            onToggleBalloon={handleToggleBalloon}
          />
          {versionSwitcher}
        </>
      );
    }

    return mode === "inline" ? <EmptyPreviewState /> : null;
  }

  return (
    <>
      <ActiveDocumentPreviewModal
        key={`${activeTab.tabId}::${activeTab.dosyaId ?? "none"}`}
        isOpen={mode === "inline" ? true : isOpen}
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
        onClose={handleClose}
        isModal={false}
        tabs={tabs}
        activeTabId={activeTab.tabId}
        onSwitchTab={handleSwitchTab}
        onCloseTab={handleCloseTab}
        onAddTab={openDocument}
        isBalloon={mode === "balloon"}
        onToggleBalloon={handleToggleBalloon}
      />
      {versionSwitcher}
    </>
  );
}
