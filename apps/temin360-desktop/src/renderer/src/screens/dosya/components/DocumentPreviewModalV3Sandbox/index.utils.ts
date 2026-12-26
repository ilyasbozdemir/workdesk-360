export const SIDEBAR_PERCENT_STORAGE_KEY = 'temin360_preview_sidebar_percent'
export const DEFAULT_SIDEBAR_PERCENT = 33
export const MIN_SIDEBAR_PERCENT = 20
export const MAX_SIDEBAR_PERCENT = 60

export function clampSidebarPercent(value: number): number {
  return Math.round(Math.max(MIN_SIDEBAR_PERCENT, Math.min(MAX_SIDEBAR_PERCENT, value)))
}

export function loadStoredSidebarPercent(): number {
  try {
    const saved = localStorage.getItem(SIDEBAR_PERCENT_STORAGE_KEY)
    if (saved) {
      const parsed = parseInt(saved, 10)
      if (parsed >= MIN_SIDEBAR_PERCENT && parsed <= MAX_SIDEBAR_PERCENT) {
        return parsed
      }
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_SIDEBAR_PERCENT
}

export function saveStoredSidebarPercent(percent: number): void {
  try {
    localStorage.setItem(SIDEBAR_PERCENT_STORAGE_KEY, String(clampSidebarPercent(percent)))
  } catch {
    // ignore storage errors
  }
}

export function resolveShellContainerClassName(isFullScreen: boolean, isModal: boolean): string {
  if (isFullScreen) {
    return 'fixed inset-0 z-[200] w-screen h-screen max-w-none max-h-none rounded-none border-none shadow-none flex flex-col bg-white dark:bg-slate-900 overflow-hidden animate-in fade-in duration-150'
  }
  if (isModal) {
    return 'bg-white dark:bg-slate-900 w-full max-w-[95vw] h-[95vh] rounded-2xl shadow-2xl flex flex-col border border-slate-200 dark:border-slate-800 overflow-hidden'
  }
  return 'absolute inset-0 z-40 w-full h-full max-w-none max-h-none rounded-none border-none shadow-none flex flex-col bg-slate-100 dark:bg-slate-950 overflow-hidden animate-in fade-in duration-150'
}

export function resolveKurumIciValue(
  formData: Record<string, unknown> | null | undefined
): boolean {
  return formData?.kurumIci !== false
}
