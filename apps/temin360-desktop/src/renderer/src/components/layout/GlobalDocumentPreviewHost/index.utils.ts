import { DocumentPreviewVersion } from "../../../constants/documentPreviewVersion";
import type {
  DocumentPreviewTab,
  DocumentSource,
} from "../../../store/globalDocumentPreviewStore";

export interface PreviewVersionOption {
  version: DocumentPreviewVersion;
  label: string;
  activeClassName: string;
  title?: string;
}

export const PREVIEW_VERSION_OPTIONS: readonly PreviewVersionOption[] = [
  {
    version: DocumentPreviewVersion.V3,
    label: "V3 - Mevcut Sürüm",
    activeClassName:
      "bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900",
  },
  {
    version: DocumentPreviewVersion.V4,
    label: "V4 (YENİ)",
    activeClassName: "bg-indigo-600 text-white",
  },
  {
    version: DocumentPreviewVersion.V3_SANDBOX,
    label: "V3 Sandbox · Geçici",
    activeClassName: "bg-amber-600 text-white",
    title: "GEÇİCİ SANDBOX: Testler sonrasında silinecek (V3 kopyası)",
  },
  {
    version: DocumentPreviewVersion.V4_SANDBOX,
    label: "V4 Sandbox · Geçici",
    activeClassName: "bg-emerald-600 text-white",
    title: "GEÇİCİ SANDBOX: Testler sonrasında silinecek (V4 kopyası)",
  },
  {
    version: DocumentPreviewVersion.V5_SANDBOX,
    label: "V5 Sandbox · Geçici",
    activeClassName: "bg-violet-600 text-white",
    title: "GEÇİCİ SANDBOX: Testler sonrasında silinecek (V5 kopyası)",
  },
];

/** Balon modundayken aktif/görünür bir sekme yoksa render atlanır. */
export function shouldHideBalloonHost(
  mode: "balloon" | "inline",
  isOpen: boolean,
  tabCount: number,
  isBalloon: boolean,
): boolean {
  return mode === "balloon" && (!isOpen || tabCount === 0 || !isBalloon);
}

/** Aktif sekme kimliği, URL doc parametresi veya ilk sekmeye göre hedef sekmeyi çözer. */
export function resolveHostActiveTab(
  tabs: DocumentPreviewTab[],
  activeTabId: string | null,
  urlDocId: string | null,
): DocumentPreviewTab | null {
  if (activeTabId) {
    const byId = tabs.find((t) => t.tabId === activeTabId);
    if (byId) return byId;
  }
  if (urlDocId) {
    const byDoc = tabs.find((t) => t.documentId === urlDocId);
    if (byDoc) return byDoc;
  }
  return tabs[0] || null;
}

/** Aktif sekmeden belge kaynağını (`dosya` veya `ihtiyacRaporu`) türetir. */
export function resolveHostEffectiveSource(
  tab: DocumentPreviewTab | null,
): DocumentSource | undefined {
  if (!tab) return undefined;
  if (tab.source) return tab.source;
  if (tab.raporId) return { kind: "ihtiyacRaporu", raporId: tab.raporId };
  if (tab.dosyaId) return { kind: "dosya", dosyaId: tab.dosyaId };
  return undefined;
}
