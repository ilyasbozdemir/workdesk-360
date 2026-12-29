export interface EditorToolbarDocumentBridge {
  docTitle?: string
  sidebarOpen?: boolean
  onToggleSidebar?: () => void
  onClose?: () => void
  isBalloon?: boolean
  onToggleBalloon?: () => void
  isEditingMode?: boolean
  onToggleEditingMode?: () => void
  orientation?: 'portrait' | 'landscape'
  onChangeOrientation?: (orientation: 'portrait' | 'landscape') => void
  supportsLogos?: boolean
  showLogoLeft?: boolean
  onToggleLogoLeft?: () => void
  showLogoRight?: boolean
  onToggleLogoRight?: () => void
  supportsOlur?: boolean
  showOlur?: boolean
  onToggleOlur?: () => void
  kurumIci?: boolean
  onChangeKurumIci?: (kurumIci: boolean) => void
  isDirty?: boolean
  isSaving?: boolean
  isPrinting?: boolean
  isLocked?: boolean
  baseVersion?: number
  onSave?: () => Promise<void>
  onRefreshFromDb?: () => Promise<void>
  onExportPdf?: () => Promise<void>
  onExportDocx?: () => Promise<void>
  onOpenPdfInNewTab?: () => Promise<void>
  onPrint?: () => Promise<void>
  onToggleLock?: () => Promise<void>
  onCreateCopy?: () => Promise<void>
}

export const ribbonIconBtn = (active = false): string =>
  `inline-flex h-7 w-7 items-center justify-center rounded-md border text-xs transition-all cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 ${
    active
      ? 'border-blue-300 bg-blue-50 text-blue-700 dark:border-blue-700 dark:bg-blue-950/70 dark:text-blue-300'
      : 'border-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100'
  }`

export const ribbonActionBtn = (active = false): string =>
  `inline-flex h-7 items-center gap-1.5 rounded-md border px-2 text-[11px] font-semibold transition-all cursor-pointer whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-40 ${
    active
      ? 'border-blue-300 bg-blue-50 text-blue-700 dark:border-blue-700 dark:bg-blue-950/70 dark:text-blue-300'
      : 'border-slate-200/80 bg-slate-50/70 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
  }`
