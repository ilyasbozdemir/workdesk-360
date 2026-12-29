import { APP_ROUTES } from '@renderer/constants/routeConstants'
import type { DocumentPreviewTab, DocumentSource } from '../../store/globalDocumentPreviewStore'
import { useTabStore } from '../../store/tabStore'

export interface BelgeOnizlemeUrlParams {
  urlDocId: string | null
  urlDosyaId: number | null
  urlRaporId: number | null
  urlSourceKind: string | undefined
  urlTitle: string | undefined
  urlVersion: string | null
}

/** Aktif sekme yolundaki query parametrelerini tipli şekilde ayrıştırır. */
export function parseBelgeOnizlemeParams(
  activeTabPath: string,
  storeActiveDosyaId: number | null
): BelgeOnizlemeUrlParams {
  const searchParams = new URLSearchParams(activeTabPath.split('?')[1] || '')
  const urlDocId = searchParams.get('doc') || searchParams.get('documentId') || null
  const urlDosyaId =
    storeActiveDosyaId || (searchParams.get('id') ? Number(searchParams.get('id')) : null)
  const urlRaporId = searchParams.get('raporId') ? Number(searchParams.get('raporId')) : null
  const urlSourceKind =
    searchParams.get('sourceKind') ||
    (urlRaporId ? 'ihtiyacRaporu' : urlDosyaId ? 'dosya' : undefined)
  const rawTitle = searchParams.get('title')
  const urlTitle = rawTitle ? decodeURIComponent(rawTitle) : undefined
  const urlVersion = searchParams.get('v')

  return {
    urlDocId,
    urlDosyaId,
    urlRaporId,
    urlSourceKind,
    urlTitle,
    urlVersion
  }
}

/** URL parametrelerinden belge kaynağı (dosya / ihtiyaç raporu) nesnesi üretir. */
export function buildBelgeOnizlemeSource(
  sourceKind: string | undefined,
  raporId: number | null,
  dosyaId: number | null
): DocumentSource | undefined {
  if (sourceKind === 'ihtiyacRaporu' && raporId) {
    return { kind: 'ihtiyacRaporu', raporId }
  }
  if (dosyaId) {
    return { kind: 'dosya', dosyaId }
  }
  return undefined
}

/** Açık belge sekmeleri arasından gösterilecek aktif sekmeyi seçer. */
export function resolveActivePreviewTab(
  tabs: DocumentPreviewTab[],
  activeTabId: string | null,
  urlDocId: string | null
): DocumentPreviewTab | null {
  if (activeTabId) {
    const match = tabs.find((t) => t.tabId === activeTabId)
    if (match) return match
  }
  if (urlDocId) {
    const match = tabs.find((t) => t.documentId === urlDocId)
    if (match) return match
  }
  return tabs[0] || null
}

/** Üst uygulama sekmesinin etiketini aktif belge başlığıyla günceller. */
export function syncBelgeOnizlemeTabLabel(
  tabPath: string,
  tab: DocumentPreviewTab | null | undefined
): void {
  if (!tab || !tabPath.startsWith(APP_ROUTES.BELGE_ONIZLEME)) return
  const docTitle = tab.documentTitle || tab.documentId
  useTabStore.getState().updateTabLabel(tabPath, `📄 ${docTitle}`)
}

/** Önizleme kapandığında açık olan üst uygulama sekmesini kapatıp bir sonrakine döner. */
export function closeBelgeOnizlemeAppTab(
  tabPath: string,
  closeAppTab: (path: string) => string | null | void
): void {
  if (!tabPath.startsWith(APP_ROUTES.BELGE_ONIZLEME)) return
  const nextPath = closeAppTab(tabPath)
  if (nextPath && typeof window !== 'undefined') {
    window.location.hash = nextPath
  }
}
