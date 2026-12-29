import React from "react";
import { GlobalDocumentPreviewHost } from "../../../components/layout/GlobalDocumentPreviewHost";
import type { DocumentSource } from "../../../store/globalDocumentPreviewStore";

export interface InlineViewProps {
  urlDocId: string | null;
  urlDosyaId: number | null;
  urlSource: DocumentSource | undefined;
  urlVersion: string | null;
  onClose: () => void;
  onSwitchTab: (tabKey: string) => void;
  onCloseTab: (tabKey: string) => void;
}

export function InlineView({
  urlDocId,
  urlDosyaId,
  urlSource,
  urlVersion,
  onClose,
  onSwitchTab,
  onCloseTab,
}: InlineViewProps): React.JSX.Element {
  return (
    <GlobalDocumentPreviewHost
      mode="inline"
      urlDocId={urlDocId}
      urlDosyaId={urlDosyaId}
      urlSource={urlSource}
      urlVersion={urlVersion}
      onCloseOverride={onClose}
      onSwitchTabOverride={onSwitchTab}
      onCloseTabOverride={onCloseTab}
      showVersionSwitcher={true}
    />
  );
}
