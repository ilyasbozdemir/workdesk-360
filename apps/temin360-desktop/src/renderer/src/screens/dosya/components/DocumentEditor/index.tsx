import React from "react";

import { EditorToolbar } from "./components/EditorToolbar";
import { EditorSidebar } from "./components/EditorSidebar";
import { DocumentCanvas } from "./components/DocumentCanvas";
import { EditorStatusBar } from "./components/EditorStatusBar";
import { PageNavigator } from "./components/PageNavigator";

import { useEditorState } from "./hooks/useEditorState";
import { useEditorResponsive } from "./hooks/useEditorResponsive";

export interface DocumentEditorProps {
  documentId: string;
  dosyaId?: number;
  readOnly?: boolean;
  onClose?: () => void;
  onSave?: () => Promise<void>;
}

export function DocumentEditor({
  documentId,
  dosyaId,
  readOnly = false,
  onClose,
  onSave,
}: DocumentEditorProps): React.JSX.Element {
  const editor = useEditorState({
    documentId,
    dosyaId,
    readOnly,
    onSave,
  });

  const responsive = useEditorResponsive();

  return (
    <div className="relative flex h-full min-h-0 w-full flex-col overflow-hidden bg-slate-100 dark:bg-slate-950">
      {/* Üst araç çubuğu */}
      <div className="flex shrink-0 items-center border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <button
          type="button"
          onClick={responsive.toggleSidebar}
          className="ml-2 inline-flex h-9 w-9 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          title="Belge panelini aç/kapat"
          aria-label="Belge panelini aç/kapat"
        >
          ☰
        </button>

        <div className="min-w-0 flex-1">
          <EditorToolbar editor={editor} readOnly={readOnly} />
        </div>

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="mr-2 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-white"
            title="Editörü kapat"
            aria-label="Editörü kapat"
          >
            ✕
          </button>
        )}
      </div>

      {/* Ana çalışma alanı */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {/* Desktop sidebar */}
        {responsive.showSidebar && (
          <div className="hidden md:flex">
            <EditorSidebar editor={editor} />
          </div>
        )}

        {/* Mobil/tablet sidebar */}
        {responsive.showSidebar && (
          <div className="absolute inset-y-0 left-0 z-30 flex shadow-xl md:hidden">
            <EditorSidebar editor={editor} />
          </div>
        )}

        {/* Belge alanı */}
        <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
          <DocumentCanvas editor={editor} />
          <PageNavigator editor={editor} />
        </main>
      </div>

      {/* Alt durum çubuğu */}
      <EditorStatusBar editor={editor} />
    </div>
  );
}

export default DocumentEditor;
