import { create } from 'zustand'
import { useTabStore } from './tabStore'
import { APP_ROUTES } from '../constants/routeConstants'

import { DocumentSource } from '../screens/dosya/components/DocumentPreviewModalV3/types'

export type { DocumentSource }

export type DocumentScopeType = 'general' | 'firm' | 'custom'

export interface DocumentEditorConflictState {
  expectedVersion?: number
  actualVersion?: number
  serverData?: Record<string, unknown>
  serverUpdatedAt?: string
  message: string
  detectedAt: number
}

export interface DocumentEditorState {
  documentId: string | null
  baseVersion: number
  baseData: Record<string, unknown>
  currentData: Record<string, unknown>
  dirtyFields: string[]
  dirtyPatch: Record<string, unknown>
  removedKeys: string[]
  isDirty: boolean
  isSaving: boolean
  saveError: string | null
  lastSavedAt: string | null
  isLocked: boolean
  conflictState: DocumentEditorConflictState | null
  orientation: 'portrait' | 'landscape'
  localShowLogoLeft: boolean
  localShowLogoRight: boolean
}

const IGNORED_EDITOR_DIFF_KEYS = new Set([
  'personelListesi',
  'firmaListesi',
  'birimListesi',
  'templateOptions',
  'previewContainerRef',
  'resolvedRoute',
  'setFormData',
  'onSelectTemplate',
  'ActiveComponent',
  '_hasSavedSnapshot',
  '_isBaseDefaultAntet',
  '_hasLiveDossierCommission',
  '_kurumIciManualOverride',
  '_liveFiyatKomisyonu',
  '_liveMuayeneKomisyonu',
  '_liveCommissionOfficers'
])

function safeStableSerialize(value: unknown): string {
  try {
    return JSON.stringify(value) ?? ''
  } catch {
    return String(value)
  }
}

export function computeEditorDirtyDiff(
  baseData: Record<string, unknown>,
  currentData: Record<string, unknown>
): {
  dirtyPatch: Record<string, unknown>
  removedKeys: string[]
  dirtyFields: string[]
  isDirty: boolean
} {
  const dirtyPatch: Record<string, unknown> = {}
  const removedKeys: string[] = []
  const dirtyFields: string[] = []

  const allKeys = new Set([...Object.keys(baseData || {}), ...Object.keys(currentData || {})])
  for (const key of allKeys) {
    if (IGNORED_EDITOR_DIFF_KEYS.has(key)) continue
    if (key.startsWith('_') && key !== '_clearedFields') continue

    const hasInCurrent = Object.prototype.hasOwnProperty.call(currentData, key) && currentData[key] !== undefined
    const hasInBase = Object.prototype.hasOwnProperty.call(baseData, key) && baseData[key] !== undefined

    if (hasInCurrent && !hasInBase) {
      dirtyPatch[key] = currentData[key]
      dirtyFields.push(key)
    } else if (!hasInCurrent && hasInBase) {
      removedKeys.push(key)
      dirtyFields.push(key)
    } else if (hasInCurrent && hasInBase) {
      if (safeStableSerialize(currentData[key]) !== safeStableSerialize(baseData[key])) {
        dirtyPatch[key] = currentData[key]
        dirtyFields.push(key)
      }
    }
  }

  return {
    dirtyPatch,
    removedKeys,
    dirtyFields,
    isDirty: dirtyFields.length > 0
  }
}

function getDraftBackupStorageKey(key: string): string {
  return `temin360:doc-draft:${key}`
}

export function saveDraftBackupToStorage(
  backupKey: string | null | undefined,
  draft: {
    documentId: string | null
    baseVersion: number
    dirtyPatch: Record<string, unknown>
    removedKeys: string[]
    savedAt: number
  }
): void {
  if (!backupKey || typeof window === 'undefined' || !window.localStorage) return
  try {
    if (Object.keys(draft.dirtyPatch).length === 0 && draft.removedKeys.length === 0) {
      window.localStorage.removeItem(getDraftBackupStorageKey(backupKey))
      return
    }
    window.localStorage.setItem(getDraftBackupStorageKey(backupKey), JSON.stringify(draft))
  } catch {
    // ignore storage quota errors
  }
}

export function loadDraftBackupFromStorage(backupKey: string | null | undefined): {
  documentId: string | null
  baseVersion: number
  dirtyPatch: Record<string, unknown>
  removedKeys: string[]
  savedAt: number
} | null {
  if (!backupKey || typeof window === 'undefined' || !window.localStorage) return null
  try {
    const raw = window.localStorage.getItem(getDraftBackupStorageKey(backupKey))
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return null
    return {
      documentId: typeof parsed.documentId === 'string' ? parsed.documentId : null,
      baseVersion: Number(parsed.baseVersion || 0),
      dirtyPatch:
        parsed.dirtyPatch && typeof parsed.dirtyPatch === 'object' ? parsed.dirtyPatch : {},
      removedKeys: Array.isArray(parsed.removedKeys) ? parsed.removedKeys : [],
      savedAt: Number(parsed.savedAt || 0)
    }
  } catch {
    return null
  }
}

export function clearDraftBackupFromStorage(backupKey: string | null | undefined): void {
  if (!backupKey || typeof window === 'undefined' || !window.localStorage) return
  try {
    window.localStorage.removeItem(getDraftBackupStorageKey(backupKey))
  } catch {
    // ignore
  }
}

function createCopyToken(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID()
  }
  return `copy-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

export interface DocumentPreviewTab {
  tabId: string
  /** Şablon kodu (ör. "arastirma-mektubu") - geriye dönük uyumluluk için korunur */
  documentId: string
  /** DATA_TeminBelgeSnapshot.document_id UUID kalıcı belge kimliği */
  persistentDocumentId?: string | null
  scopeType?: DocumentScopeType
  scopeId?: string | number | null
  scopeKey?: string | null
  allowDuplicateCopy?: boolean
  copyId?: string | null
  dosyaId?: number | null
  dosyaNo?: string | null
  documentTitle?: string | null
  invitedFirms?: unknown[]
  selectedFirma?: Record<string, unknown> | null
  initialData?: Record<string, unknown> | null
  stage?: number | string | null
  source?: DocumentSource
  raporId?: number | null
  initialTemplateId?: string
  editorState?: DocumentEditorState
}

export interface GlobalDocumentPreviewState {
  isOpen: boolean
  isBalloon: boolean
  activeTabId: string | null
  tabs: DocumentPreviewTab[]
  documentId: string | null
  dosyaId?: number | null
  source?: DocumentSource
  raporId?: number | null
  invitedFirms?: unknown[]
  selectedFirma?: Record<string, unknown> | null
  initialData?: Record<string, unknown> | null
  onCloseCallback?: (() => void) | null

  getActiveTab: () => DocumentPreviewTab | null
  getTabEditorState: (tabId: string | null | undefined) => DocumentEditorState | null
  hasUnsavedChanges: (tabId?: string | null) => boolean
  openDocument: (params: {
    documentId: string
    persistentDocumentId?: string | null
    scopeType?: DocumentScopeType
    scopeId?: string | number | null
    scopeKey?: string | null
    allowDuplicateCopy?: boolean
    copyId?: string | null
    dosyaId?: number | null
    dosyaNo?: string | null
    documentTitle?: string
    invitedFirms?: unknown[]
    selectedFirma?: Record<string, unknown> | null
    initialData?: Record<string, unknown> | null
    stage?: number | string | null
    startAsBalloon?: boolean
    source?: DocumentSource
    raporId?: number | null
    initialTemplateId?: string
    onClose?: () => void
  }) => void

  initTabEditorState: (
    tabId: string,
    payload: {
      persistentDocumentId?: string | null
      scopeType?: DocumentScopeType
      scopeId?: string | number | null
      scopeKey?: string | null
      version: number
      data: Record<string, unknown>
      isLocked?: boolean
      orientation?: 'portrait' | 'landscape'
      localShowLogoLeft?: boolean
      localShowLogoRight?: boolean
      preserveDirty?: boolean
    }
  ) => void
  updateTabDocumentIdentity: (
    tabId: string,
    identity: {
      persistentDocumentId?: string | null
      scopeType?: DocumentScopeType
      scopeId?: string | number | null
      scopeKey?: string | null
    }
  ) => void
  updateTabWorkingData: (
    tabId: string,
    updater:
      | Record<string, unknown>
      | ((prev: Record<string, unknown>) => Record<string, unknown>),
    uiPrefs?: {
      orientation?: 'portrait' | 'landscape'
      localShowLogoLeft?: boolean
      localShowLogoRight?: boolean
    }
  ) => void
  markTabSaving: (tabId: string, isSaving: boolean, saveError?: string | null) => void
  markTabSaved: (
    tabId: string,
    result: {
      persistentDocumentId?: string | null
      version: number
      savedData: Record<string, unknown>
      savedAt?: string
      isLocked?: boolean
      clearAllDirty?: boolean
      savedPatchKeys?: string[]
    }
  ) => void
  setTabConflict: (tabId: string, conflict: DocumentEditorConflictState | null) => void
  resolveTabConflict: (tabId: string, strategy: 'keep_mine' | 'use_server') => void
  setTabLockState: (tabId: string, isLocked: boolean) => void
  discardTabDraft: (tabId: string) => void

  switchTab: (tabId: string) => void
  closeTab: (tabId: string) => void
  closeAllTabs: () => void
  closeDocument: () => void
  syncActiveDosya: (dosyaId: number | null) => void
  setIsBalloon: (isBalloon: boolean) => void
  toggleBalloon: () => void
}

export function generateTabId(params: {
  documentId: string
  dosyaId?: number | null
  source?: DocumentSource
  raporId?: number | null
  selectedFirma?: Record<string, unknown> | null
  scopeKey?: string | null
  persistentDocumentId?: string | null
  copyId?: string | null
}): string {
  const f = params.selectedFirma
  const fKey =
    (f?.id as string | number) ||
    (f?.firma_id as string | number) ||
    (f?.temin_firma_id as string | number) ||
    (f?.firmaId as string | number) ||
    (f?.unvan as string) ||
    'all'

  const suffix = params.copyId ? `::copy::${params.copyId}` : ''

  let effectiveRaporId: number | null | undefined = params.raporId
  if (params.source?.kind === 'ihtiyacRaporu') {
    effectiveRaporId = params.source.raporId
  }
  if (effectiveRaporId) {
    return `rapor::${effectiveRaporId}::${params.documentId}${suffix}`
  }

  let effectiveDosyaId: number | null | undefined = params.dosyaId
  if (params.source?.kind === 'dosya') {
    effectiveDosyaId = params.source.dosyaId
  }
  if (effectiveDosyaId) {
    return `dosya::${effectiveDosyaId}::${params.documentId}::${fKey}${suffix}`
  }

  return `doc::${params.documentId}::${fKey}${suffix}`
}

export const useGlobalDocumentPreviewStore = create<GlobalDocumentPreviewState>((set, get) => ({
  isOpen: false,
  isBalloon: false,
  activeTabId: null,
  tabs: [],
  documentId: null,
  dosyaId: null,
  source: undefined,
  raporId: null,
  invitedFirms: [],
  selectedFirma: null,
  initialData: null,
  onCloseCallback: null,

  getActiveTab: () => {
    const { tabs, activeTabId } = get()
    return tabs.find((t) => t.tabId === activeTabId) || tabs[0] || null
  },

  getTabEditorState: (tabId) => {
    if (!tabId) return null
    const tab = get().tabs.find((t) => t.tabId === tabId)
    return tab?.editorState || null
  },

  hasUnsavedChanges: (tabId) => {
    const { tabs } = get()
    if (tabId) {
      const tab = tabs.find((t) => t.tabId === tabId)
      return Boolean(tab?.editorState?.isDirty)
    }
    return tabs.some((t) => Boolean(t.editorState?.isDirty))
  },

  openDocument: (params) => {
    let effectiveRaporId: number | null | undefined = params.raporId
    if (params.source?.kind === 'ihtiyacRaporu') {
      effectiveRaporId = params.source.raporId
    }

    let effectiveDosyaId: number | null | undefined = params.dosyaId
    if (params.source?.kind === 'dosya') {
      effectiveDosyaId = params.source.dosyaId
    }

    let effectiveSource: DocumentSource | undefined = params.source
    if (!effectiveSource) {
      if (effectiveRaporId) {
        effectiveSource = { kind: 'ihtiyacRaporu', raporId: effectiveRaporId }
      } else if (effectiveDosyaId) {
        effectiveSource = { kind: 'dosya', dosyaId: effectiveDosyaId }
      }
    }

    const firmObj = params.selectedFirma || null
    const derivedFirmId =
      params.scopeId ??
      (firmObj?.firma_id as string | number | undefined) ??
      (firmObj?.firmaId as string | number | undefined) ??
      (firmObj?.id as string | number | undefined) ??
      (firmObj?.temin_firma_id as string | number | undefined) ??
      null

    const effectiveScopeType: DocumentScopeType =
      params.scopeType ?? (derivedFirmId !== null && derivedFirmId !== '' ? 'firm' : 'general')
    const baseScopeKey =
      params.scopeKey ||
      (effectiveScopeType === 'firm' && derivedFirmId !== null
        ? `firma:${String(derivedFirmId)}`
        : 'default')

    const copyId = params.allowDuplicateCopy ? params.copyId || createCopyToken() : params.copyId || null
    const effectiveScopeKey =
      copyId && !baseScopeKey.includes('#copy:') ? `${baseScopeKey}#copy:${copyId}` : baseScopeKey

    const tabId = generateTabId({
      documentId: params.documentId,
      dosyaId: effectiveDosyaId,
      source: effectiveSource,
      raporId: effectiveRaporId,
      selectedFirma: params.selectedFirma,
      scopeKey: effectiveScopeKey,
      persistentDocumentId: params.persistentDocumentId,
      copyId
    })

    const { tabs } = get()
    const existingIndex = params.allowDuplicateCopy
      ? -1
      : tabs.findIndex(
          (t) =>
            t.tabId === tabId ||
            (params.persistentDocumentId &&
              t.persistentDocumentId === params.persistentDocumentId)
        )

    // Uygulama sekmesine dahil et (yeni tab olarak aç veya mevcut sekmeye odaklan)
    if (!params.startAsBalloon) {
      const titleParam = params.documentTitle
        ? `&title=${encodeURIComponent(params.documentTitle)}`
        : ''
      const idParam = effectiveDosyaId ? `&id=${effectiveDosyaId}` : ''
      const raporParam = effectiveRaporId ? `&raporId=${effectiveRaporId}` : ''
      const sourceKindParam = effectiveSource?.kind ? `&sourceKind=${effectiveSource.kind}` : ''
      const docParam = `doc=${encodeURIComponent(params.documentId)}`
      const targetPath = `${APP_ROUTES.BELGE_ONIZLEME}?${docParam}${idParam}${raporParam}${sourceKindParam}${titleParam}`

      const currentActiveTabPath = useTabStore.getState().activeTabPath
      const isAlreadyOnBelgeOnizleme = currentActiveTabPath
        .split('?')[0]
        .startsWith(APP_ROUTES.BELGE_ONIZLEME)

      if (!isAlreadyOnBelgeOnizleme) {
        // Belge önizleme henüz aktif değilse workspace tabı olarak aç
        useTabStore.getState().addTab(targetPath)
        if (typeof window !== 'undefined') {
          const cleanHash = window.location.hash.replace(/^#/, '')
          if (cleanHash !== targetPath) {
            window.location.hash = targetPath
          }
        }
      } else {
        // Zaten belge önizleme sekmesindeyiz! Üst bara kesinlikle yeni sekme eklenmeyecek.
        // Sadece mevcut tek sekmenin başlığını aktif belgeye göre güncelle.
        if (params.documentTitle) {
          useTabStore.getState().updateTabLabel(currentActiveTabPath, `📄 ${params.documentTitle}`)
        }
      }
    }

    if (existingIndex >= 0) {
      // Sekme zaten açık, sadece o sekmeye odaklan
      const matchedTab = tabs[existingIndex]
      const updatedTabs = tabs.map((t, i) =>
        i === existingIndex
          ? {
              ...t,
              stage: params.stage !== undefined ? params.stage : t.stage,
              source: effectiveSource || t.source,
              raporId: effectiveRaporId || t.raporId
            }
          : t
      )
      set({
        isOpen: true,
        isBalloon: params.startAsBalloon ?? false,
        tabs: updatedTabs,
        activeTabId: matchedTab.tabId,
        source: effectiveSource,
        raporId: effectiveRaporId || null,
        dosyaId: effectiveDosyaId || null,
        onCloseCallback: params.onClose || get().onCloseCallback
      })
      return
    }

    const newTab: DocumentPreviewTab = {
      tabId,
      documentId: params.documentId,
      persistentDocumentId: params.persistentDocumentId || null,
      scopeType: effectiveScopeType,
      scopeId: derivedFirmId,
      scopeKey: effectiveScopeKey,
      allowDuplicateCopy: Boolean(params.allowDuplicateCopy),
      copyId,
      dosyaId: effectiveDosyaId || null,
      dosyaNo: params.dosyaNo || (effectiveDosyaId ? `#${effectiveDosyaId}` : null),
      documentTitle: params.documentTitle || null,
      invitedFirms: params.invitedFirms || [],
      selectedFirma: params.selectedFirma || null,
      initialData: params.initialData || null,
      stage: params.stage ?? null,
      source: effectiveSource,
      raporId: effectiveRaporId || null,
      initialTemplateId: params.initialTemplateId || params.documentId
    }

    set({
      isOpen: true,
      isBalloon: params.startAsBalloon ?? false,
      tabs: [...tabs, newTab],
      activeTabId: tabId,
      source: effectiveSource,
      raporId: effectiveRaporId || null,
      dosyaId: effectiveDosyaId || null,
      onCloseCallback: params.onClose || get().onCloseCallback
    })
  },

  initTabEditorState: (tabId, payload) => {
    set((state) => {
      const idx = state.tabs.findIndex((t) => t.tabId === tabId)
      if (idx < 0) return state
      const tab = state.tabs[idx]
      const prevEditor = tab.editorState
      const backupKey = payload.persistentDocumentId || tab.persistentDocumentId || tab.tabId
      const shouldPreserveDirty = payload.preserveDirty !== false && Boolean(prevEditor?.isDirty)

      let restoredBackup: ReturnType<typeof loadDraftBackupFromStorage> = null
      if (!shouldPreserveDirty) {
        const candidateBackup = loadDraftBackupFromStorage(backupKey)
        if (
          candidateBackup &&
          (Object.keys(candidateBackup.dirtyPatch).length > 0 ||
            candidateBackup.removedKeys.length > 0) &&
          (candidateBackup.baseVersion === 0 || candidateBackup.baseVersion === payload.version)
        ) {
          restoredBackup = candidateBackup
        }
      }

      const freshBase = { ...(payload.data || {}) }
      let nextCurrentData = { ...freshBase }

      if (shouldPreserveDirty && prevEditor) {
        for (const removedKey of prevEditor.removedKeys) {
          delete nextCurrentData[removedKey]
        }
        nextCurrentData = { ...nextCurrentData, ...prevEditor.dirtyPatch }
      } else if (restoredBackup) {
        for (const removedKey of restoredBackup.removedKeys) {
          delete nextCurrentData[removedKey]
        }
        nextCurrentData = { ...nextCurrentData, ...restoredBackup.dirtyPatch }
      }

      const diff = computeEditorDirtyDiff(freshBase, nextCurrentData)
      const nextEditor: DocumentEditorState = {
        documentId: payload.persistentDocumentId ?? tab.persistentDocumentId ?? null,
        baseVersion: payload.version,
        baseData: freshBase,
        currentData: nextCurrentData,
        dirtyFields: diff.dirtyFields,
        dirtyPatch: diff.dirtyPatch,
        removedKeys: diff.removedKeys,
        isDirty: diff.isDirty,
        isSaving: prevEditor?.isSaving ?? false,
        saveError: prevEditor?.saveError ?? null,
        lastSavedAt: prevEditor?.lastSavedAt ?? null,
        isLocked: Boolean(payload.isLocked ?? prevEditor?.isLocked),
        conflictState: prevEditor?.conflictState ?? null,
        orientation:
          (shouldPreserveDirty ? prevEditor?.orientation : undefined) ??
          payload.orientation ??
          'portrait',
        localShowLogoLeft:
          (shouldPreserveDirty ? prevEditor?.localShowLogoLeft : undefined) ??
          payload.localShowLogoLeft ??
          true,
        localShowLogoRight:
          (shouldPreserveDirty ? prevEditor?.localShowLogoRight : undefined) ??
          payload.localShowLogoRight ??
          false
      }

      const nextTabs = [...state.tabs]
      nextTabs[idx] = {
        ...tab,
        persistentDocumentId:
          payload.persistentDocumentId !== undefined
            ? payload.persistentDocumentId
            : tab.persistentDocumentId,
        scopeType: payload.scopeType ?? tab.scopeType,
        scopeId: payload.scopeId !== undefined ? payload.scopeId : tab.scopeId,
        scopeKey: payload.scopeKey !== undefined ? payload.scopeKey : tab.scopeKey,
        editorState: nextEditor
      }
      return { tabs: nextTabs }
    })
  },

  updateTabDocumentIdentity: (tabId, identity) => {
    set((state) => {
      const idx = state.tabs.findIndex((t) => t.tabId === tabId)
      if (idx < 0) return state
      const tab = state.tabs[idx]
      const nextEditor = tab.editorState
        ? {
            ...tab.editorState,
            documentId:
              identity.persistentDocumentId !== undefined
                ? identity.persistentDocumentId
                : tab.editorState.documentId
          }
        : undefined
      const nextTabs = [...state.tabs]
      nextTabs[idx] = {
        ...tab,
        persistentDocumentId:
          identity.persistentDocumentId !== undefined
            ? identity.persistentDocumentId
            : tab.persistentDocumentId,
        scopeType: identity.scopeType ?? tab.scopeType,
        scopeId: identity.scopeId !== undefined ? identity.scopeId : tab.scopeId,
        scopeKey: identity.scopeKey !== undefined ? identity.scopeKey : tab.scopeKey,
        editorState: nextEditor
      }
      return { tabs: nextTabs }
    })
  },

  updateTabWorkingData: (tabId, updater, uiPrefs) => {
    set((state) => {
      const idx = state.tabs.findIndex((t) => t.tabId === tabId)
      if (idx < 0) return state
      const tab = state.tabs[idx]
      const prevEditor: DocumentEditorState = tab.editorState || {
        documentId: tab.persistentDocumentId || null,
        baseVersion: 0,
        baseData: {},
        currentData: {},
        dirtyFields: [],
        dirtyPatch: {},
        removedKeys: [],
        isDirty: false,
        isSaving: false,
        saveError: null,
        lastSavedAt: null,
        isLocked: false,
        conflictState: null,
        orientation: uiPrefs?.orientation || 'portrait',
        localShowLogoLeft: uiPrefs?.localShowLogoLeft ?? true,
        localShowLogoRight: uiPrefs?.localShowLogoRight ?? false
      }

      const nextCurrentData =
        typeof updater === 'function' ? updater(prevEditor.currentData) : updater
      const diff = computeEditorDirtyDiff(prevEditor.baseData, nextCurrentData)

      const backupKey = prevEditor.documentId || tab.persistentDocumentId || tab.tabId
      saveDraftBackupToStorage(backupKey, {
        documentId: prevEditor.documentId,
        baseVersion: prevEditor.baseVersion,
        dirtyPatch: diff.dirtyPatch,
        removedKeys: diff.removedKeys,
        savedAt: Date.now()
      })

      const nextTabs = [...state.tabs]
      nextTabs[idx] = {
        ...tab,
        editorState: {
          ...prevEditor,
          currentData: nextCurrentData,
          dirtyFields: diff.dirtyFields,
          dirtyPatch: diff.dirtyPatch,
          removedKeys: diff.removedKeys,
          isDirty: diff.isDirty,
          orientation: uiPrefs?.orientation ?? prevEditor.orientation,
          localShowLogoLeft: uiPrefs?.localShowLogoLeft ?? prevEditor.localShowLogoLeft,
          localShowLogoRight: uiPrefs?.localShowLogoRight ?? prevEditor.localShowLogoRight
        }
      }
      return { tabs: nextTabs }
    })
  },

  markTabSaving: (tabId, isSaving, saveError) => {
    set((state) => {
      const idx = state.tabs.findIndex((t) => t.tabId === tabId)
      if (idx < 0 || !state.tabs[idx].editorState) return state
      const tab = state.tabs[idx]
      const nextTabs = [...state.tabs]
      nextTabs[idx] = {
        ...tab,
        editorState: {
          ...tab.editorState!,
          isSaving,
          saveError: saveError !== undefined ? saveError : tab.editorState!.saveError
        }
      }
      return { tabs: nextTabs }
    })
  },

  markTabSaved: (tabId, result) => {
    set((state) => {
      const idx = state.tabs.findIndex((t) => t.tabId === tabId)
      if (idx < 0) return state
      const tab = state.tabs[idx]
      const prevEditor = tab.editorState
      const nextBase = { ...(result.savedData || {}) }
      let nextCurrent = { ...nextBase }

      if (!result.clearAllDirty && prevEditor) {
        const savedSet = new Set(result.savedPatchKeys || [])
        for (const removedKey of prevEditor.removedKeys) {
          if (!savedSet.has(removedKey)) {
            delete nextCurrent[removedKey]
          }
        }
        for (const [k, v] of Object.entries(prevEditor.dirtyPatch)) {
          if (
            !savedSet.has(k) ||
            safeStableSerialize(prevEditor.currentData[k]) !== safeStableSerialize(nextBase[k])
          ) {
            nextCurrent[k] = v
          }
        }
      }

      const diff = computeEditorDirtyDiff(nextBase, nextCurrent)
      const docId = result.persistentDocumentId ?? prevEditor?.documentId ?? tab.persistentDocumentId ?? null
      const backupKey = docId || tab.tabId
      if (!diff.isDirty) {
        clearDraftBackupFromStorage(backupKey)
        clearDraftBackupFromStorage(tab.tabId)
      } else {
        saveDraftBackupToStorage(backupKey, {
          documentId: docId,
          baseVersion: result.version,
          dirtyPatch: diff.dirtyPatch,
          removedKeys: diff.removedKeys,
          savedAt: Date.now()
        })
      }

      const nextTabs = [...state.tabs]
      nextTabs[idx] = {
        ...tab,
        persistentDocumentId: docId,
        editorState: {
          ...(prevEditor || {
            dirtyFields: [],
            dirtyPatch: {},
            removedKeys: [],
            isDirty: false,
            isSaving: false,
            saveError: null,
            lastSavedAt: null,
            isLocked: false,
            conflictState: null,
            orientation: 'portrait',
            localShowLogoLeft: true,
            localShowLogoRight: false
          }),
          documentId: docId,
          baseVersion: result.version,
          baseData: nextBase,
          currentData: nextCurrent,
          dirtyFields: diff.dirtyFields,
          dirtyPatch: diff.dirtyPatch,
          removedKeys: diff.removedKeys,
          isDirty: diff.isDirty,
          isSaving: false,
          saveError: null,
          lastSavedAt: result.savedAt || new Date().toISOString(),
          isLocked: result.isLocked ?? prevEditor?.isLocked ?? false,
          conflictState: null
        }
      }
      return { tabs: nextTabs }
    })
  },

  setTabConflict: (tabId, conflict) => {
    set((state) => {
      const idx = state.tabs.findIndex((t) => t.tabId === tabId)
      if (idx < 0 || !state.tabs[idx].editorState) return state
      const tab = state.tabs[idx]
      const nextTabs = [...state.tabs]
      nextTabs[idx] = {
        ...tab,
        editorState: {
          ...tab.editorState!,
          isSaving: false,
          saveError: conflict?.message ?? tab.editorState!.saveError,
          conflictState: conflict
        }
      }
      return { tabs: nextTabs }
    })
  },

  resolveTabConflict: (tabId, strategy) => {
    set((state) => {
      const idx = state.tabs.findIndex((t) => t.tabId === tabId)
      if (idx < 0 || !state.tabs[idx].editorState) return state
      const tab = state.tabs[idx]
      const editor = tab.editorState!
      const conflict = editor.conflictState
      const serverData = conflict?.serverData ? { ...conflict.serverData } : { ...editor.baseData }
      const nextVersion = conflict?.actualVersion ?? editor.baseVersion

      if (strategy === 'use_server') {
        clearDraftBackupFromStorage(editor.documentId || tab.tabId)
        const nextTabs = [...state.tabs]
        nextTabs[idx] = {
          ...tab,
          editorState: {
            ...editor,
            baseVersion: nextVersion,
            baseData: serverData,
            currentData: { ...serverData },
            dirtyFields: [],
            dirtyPatch: {},
            removedKeys: [],
            isDirty: false,
            saveError: null,
            conflictState: null
          }
        }
        return { tabs: nextTabs }
      }

      // keep_mine: sunucudaki yeni sürümü baseVersion yap, kullanıcının tüm dirty değişikliklerini koru
      const nextCurrent = { ...serverData, ...editor.dirtyPatch }
      for (const removed of editor.removedKeys) {
        delete nextCurrent[removed]
      }
      const diff = computeEditorDirtyDiff(serverData, nextCurrent)
      const nextTabs = [...state.tabs]
      nextTabs[idx] = {
        ...tab,
        editorState: {
          ...editor,
          baseVersion: nextVersion,
          baseData: serverData,
          currentData: nextCurrent,
          dirtyFields: diff.dirtyFields,
          dirtyPatch: diff.dirtyPatch,
          removedKeys: diff.removedKeys,
          isDirty: diff.isDirty,
          saveError: null,
          conflictState: null
        }
      }
      return { tabs: nextTabs }
    })
  },

  setTabLockState: (tabId, isLocked) => {
    set((state) => {
      const idx = state.tabs.findIndex((t) => t.tabId === tabId)
      if (idx < 0 || !state.tabs[idx].editorState) return state
      const tab = state.tabs[idx]
      const nextTabs = [...state.tabs]
      nextTabs[idx] = {
        ...tab,
        editorState: {
          ...tab.editorState!,
          isLocked
        }
      }
      return { tabs: nextTabs }
    })
  },

  discardTabDraft: (tabId) => {
    set((state) => {
      const idx = state.tabs.findIndex((t) => t.tabId === tabId)
      if (idx < 0 || !state.tabs[idx].editorState) return state
      const tab = state.tabs[idx]
      const editor = tab.editorState!
      clearDraftBackupFromStorage(editor.documentId || tab.tabId)
      const nextTabs = [...state.tabs]
      nextTabs[idx] = {
        ...tab,
        editorState: {
          ...editor,
          currentData: { ...editor.baseData },
          dirtyFields: [],
          dirtyPatch: {},
          removedKeys: [],
          isDirty: false,
          saveError: null,
          conflictState: null
        }
      }
      return { tabs: nextTabs }
    })
  },

  switchTab: (tabId: string) => {
    set({ activeTabId: tabId })
  },

  closeTab: (tabId: string) => {
    const { tabs, activeTabId, onCloseCallback } = get()
    const targetIdx = tabs.findIndex((t) => t.tabId === tabId)
    if (targetIdx < 0) return

    const newTabs = tabs.filter((t) => t.tabId !== tabId)

    if (newTabs.length === 0) {
      if (onCloseCallback) {
        try {
          onCloseCallback()
        } catch (e) {
          console.error('Error executing onCloseCallback', e)
        }
      }
      set({
        isOpen: false,
        isBalloon: false,
        tabs: [],
        activeTabId: null,
        onCloseCallback: null
      })
      return
    }

    // Aktif sekme kapatıldıysa bir öncekine veya bir sonrakine geç
    let nextActiveId = activeTabId
    if (activeTabId === tabId) {
      const nextIdx = Math.max(0, targetIdx - 1)
      nextActiveId = newTabs[nextIdx]?.tabId || newTabs[0].tabId
    }

    set({
      tabs: newTabs,
      activeTabId: nextActiveId
    })
  },

  closeAllTabs: () => {
    const { onCloseCallback } = get()
    if (onCloseCallback) {
      try {
        onCloseCallback()
      } catch (e) {
        console.error('Error executing onCloseCallback', e)
      }
    }
    set({
      isOpen: false,
      isBalloon: false,
      tabs: [],
      activeTabId: null,
      documentId: null,
      dosyaId: null,
      source: undefined,
      raporId: null,
      initialData: null,
      onCloseCallback: null
    })
  },

  closeDocument: () => {
    get().closeAllTabs()
  },

  syncActiveDosya: (dosyaId: number | null) => {
    const { tabs, activeTabId, isOpen } = get()
    if (!isOpen && tabs.length === 0) {
      set({ dosyaId: dosyaId ?? null })
      return
    }

    if (dosyaId === null) {
      // Dosya kapatıldığında dosya kaynaklı belge sekmelerini kapat, bağımsız ihtiyaç raporu sekmelerini koru
      const remaining = tabs.filter((t) => t.source?.kind === 'ihtiyacRaporu' || Boolean(t.raporId))
      if (remaining.length === 0) {
        get().closeAllTabs()
        return
      }
      const nextActive = remaining.find((t) => t.tabId === activeTabId)?.tabId || remaining[0].tabId
      set({
        tabs: remaining,
        activeTabId: nextActive,
        dosyaId: null
      })
      return
    }

    let nextActiveTabId = activeTabId
    const seen = new Set<string>()
    const remappedTabs: DocumentPreviewTab[] = []

    for (const tab of tabs) {
      const isRaporTab = tab.source?.kind === 'ihtiyacRaporu' || Boolean(tab.raporId)
      if (isRaporTab) {
        if (!seen.has(tab.tabId)) {
          seen.add(tab.tabId)
          remappedTabs.push(tab)
        }
        continue
      }

      const nextSource: DocumentSource = { kind: 'dosya', dosyaId }
      const nextTabId = generateTabId({
        documentId: tab.documentId,
        dosyaId,
        source: nextSource,
        selectedFirma: null
      })

      if (tab.tabId === activeTabId) {
        nextActiveTabId = nextTabId
      }

      if (!seen.has(nextTabId)) {
        seen.add(nextTabId)
        remappedTabs.push({
          ...tab,
          tabId: nextTabId,
          persistentDocumentId: null,
          scopeType: 'general',
          scopeId: null,
          scopeKey: 'default',
          copyId: null,
          dosyaId,
          dosyaNo: `#${dosyaId}`,
          source: nextSource,
          invitedFirms: [],
          selectedFirma: null,
          initialData: null,
          editorState: undefined
        })
      }
    }

    const activeRemapped =
      remappedTabs.find((t) => t.tabId === nextActiveTabId) || remappedTabs[0] || null

    set({
      tabs: remappedTabs,
      activeTabId: activeRemapped?.tabId ?? null,
      dosyaId,
      source: activeRemapped?.source ?? { kind: 'dosya', dosyaId },
      invitedFirms: [],
      selectedFirma: null,
      initialData: null
    })
  },

  setIsBalloon: (isBalloon) => {
    set({ isBalloon })
    if (!isBalloon && get().isOpen && get().tabs.length > 0) {
      const activeTab = get().getActiveTab()
      if (activeTab) {
        const titleParam = activeTab.documentTitle
          ? `&title=${encodeURIComponent(activeTab.documentTitle)}`
          : ''
        const idParam = activeTab.dosyaId ? `&id=${activeTab.dosyaId}` : ''
        const raporParam = activeTab.raporId ? `&raporId=${activeTab.raporId}` : ''
        const sourceKindParam = activeTab.source?.kind ? `&sourceKind=${activeTab.source.kind}` : ''
        const docParam = `doc=${encodeURIComponent(activeTab.documentId)}`
        const targetPath = `${APP_ROUTES.BELGE_ONIZLEME}?${docParam}${idParam}${raporParam}${sourceKindParam}${titleParam}`

        const currentActiveTabPath = useTabStore.getState().activeTabPath
        if (!currentActiveTabPath.split('?')[0].startsWith(APP_ROUTES.BELGE_ONIZLEME)) {
          useTabStore.getState().addTab(targetPath)
          if (typeof window !== 'undefined') {
            window.location.hash = targetPath
          }
        }
      }
    }
  },
  toggleBalloon: () => {
    const nextVal = !get().isBalloon
    get().setIsBalloon(nextVal)
  }
}))
