import type { Editor } from '@tiptap/react'
import type { EditorMarginPresetId, EditorPageMargins } from '../utils/pageMargins'

export type { EditorMarginPresetId, EditorPageMargins }

/**
 * Editörün temel belge bilgileri.
 */
export interface EditorDocumentInfo {
    documentId: string;
    dosyaId?: number;
    title?: string;
    readOnly: boolean;
}

/**
 * Editörün kaydetme durumu.
 */
export type EditorSaveStatus =
    | "idle"
    | "dirty"
    | "saving"
    | "saved"
    | "error";

/**
 * Editörün sayfa bilgileri.
 */
export interface EditorPageInfo {
  currentPage: number
  totalPages: number
  zoom: number
  margins: EditorPageMargins
}

/**
 * Responsive ekran bilgileri.
 */
export interface EditorResponsiveState {
    isMobile: boolean;
    isTablet: boolean;
    isDesktop: boolean;
    showSidebar: boolean;
}

/**
 * Toolbar üzerinden gerçekleştirilebilecek biçimlendirme işlemleri.
 */
export interface EditorFormattingActions {
    toggleBold: () => void;
    toggleItalic: () => void;
    toggleUnderline: () => void;
    setTextAlign: (alignment: EditorTextAlignment) => void;
    undo: () => void;
    redo: () => void;
}

/**
 * Metin hizalama seçenekleri.
 */
export type EditorTextAlignment =
    | "left"
    | "center"
    | "right"
    | "justify";

/**
 * Sayfa ve zoom işlemleri.
 */
export interface EditorPageActions {
  setZoom: (zoom: number) => void
  goToPage: (page: number) => void
  setMargins: (margins: EditorPageMargins) => void
  setMarginSide: (side: keyof EditorPageMargins, valueMm: number) => void
  applyMarginPreset: (presetId: Exclude<EditorMarginPresetId, 'custom'>) => void
}

/**
 * Kaydetme işlemleri.
 */
export interface EditorSaveActions {
    save: () => Promise<void>;
    isDirty: boolean;
    saveStatus: EditorSaveStatus;
    lastSavedAt: Date | null;
    error: string | null;
}

/**
 * Bütün editor bileşenlerinin kullanacağı ortak state.
 */
export interface DocumentEditorState {
    editor: Editor | null;
    document: EditorDocumentInfo;
    page: EditorPageInfo;
    formatting: EditorFormattingActions;
    pageActions: EditorPageActions;
    saveActions: EditorSaveActions;
    isReady: boolean;
}

/**
 * useEditorState hook parametreleri.
 */
export interface UseEditorStateOptions {
    documentId: string;
    dosyaId?: number;
    readOnly?: boolean;
    onSave?: () => Promise<void>;
}

/**
 * Ana DocumentEditor bileşeni parametreleri.
 */
export interface DocumentEditorProps {
    documentId: string;
    dosyaId?: number;
    readOnly?: boolean;
    templateId?: string;
    data?: Record<string, unknown>;
    onClose?: () => void;
    onSave?: () => Promise<void>;
}

/**
 * Responsive hook dönüş tipi.
 */
export interface UseEditorResponsiveReturn extends EditorResponsiveState {
    toggleSidebar: () => void;
    closeSidebar: () => void;
    openSidebar: () => void;
}
