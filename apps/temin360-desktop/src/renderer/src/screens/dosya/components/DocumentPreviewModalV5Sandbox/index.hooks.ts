import { useCallback, useEffect, useMemo, useState } from 'react'
import { DocumentEngine } from '@worksuite-360/document-engine'
import { logSandboxConsoleAudit } from '../../utils/sandboxConsoleDebug'
import {
  getAllTemplateDefinitions,
  getTemplateDefinition,
  resolveTemplateKey,
  type TemplateDefinition
} from '@temin360/document-templates'
import type {
  DocumentLoadState,
  DocumentPreviewModalV5SandboxProps,
  DocumentPreviewTabV5Sandbox,
  IncomingPropsSummary,
  SandboxTemplateMeta,
  TemplateOption
} from './types'
import {
  buildIncomingPropsSummary,
  buildLoadRequestKey,
  buildTemplateMetaSummary,
  buildTemplateOptions,
  safeJson,
  writeClipboard
} from './utils'

export interface UseDocumentPreviewModalV5SandboxResult {
  isOpen: boolean
  isModal: boolean
  onClose: () => void
  tabs?: DocumentPreviewTabV5Sandbox[]
  activeTabId?: string | null
  onSwitchTab?: (tabId: string) => void
  onCloseTab?: (tabId: string) => void
  isBalloon: boolean
  setIsBalloon: (next: boolean) => void
  docTitle: string
  templateOptions: TemplateOption[]
  effectiveTemplateKey: string
  templateDef?: TemplateDefinition
  onTemplateChange: (key: string | null) => void
  onTabSwitch: (tabId: string) => void
  reload: () => void
  isLoading: boolean
  loadError: string | null
  loadedRecord: Record<string, unknown> | null
  incomingPropsSummary: IncomingPropsSummary
  templateMetaSummary: SandboxTemplateMeta | null
  toast: string
  handleCopied: (label: string, ok: boolean) => void
  copyEverything: () => Promise<void>
}

export function useDocumentPreviewModalV5Sandbox(
  props: DocumentPreviewModalV5SandboxProps
): UseDocumentPreviewModalV5SandboxResult {
  const {
    isOpen,
    documentId,
    persistentDocumentId,
    scopeType,
    scopeId,
    scopeKey,
    dosyaId,
    initialTemplateId,
    invitedFirms,
    selectedFirma,
    onClose,
    isModal = false,
    tabs,
    activeTabId,
    onSwitchTab,
    onCloseTab,
    isBalloon: propIsBalloon,
    onToggleBalloon
  } = props

  const [internalBalloon, setInternalBalloon] = useState<boolean>(false)
  const isBalloon = propIsBalloon !== undefined ? propIsBalloon : internalBalloon
  const setIsBalloon = useCallback(
    (next: boolean): void => {
      if (onToggleBalloon) {
        onToggleBalloon()
      } else {
        setInternalBalloon(next)
      }
    },
    [onToggleBalloon]
  )
  const [overrideTemplateKey, setOverrideTemplateKey] = useState<string | null>(null)
  const [reloadTick, setReloadTick] = useState<number>(0)
  const [toast, setToast] = useState<string>('')
  const [loadState, setLoadState] = useState<DocumentLoadState>({
    key: '',
    record: null,
    error: null
  })

  const templateOptions = useMemo(() => buildTemplateOptions(getAllTemplateDefinitions()), [])

  const initialKey =
    resolveTemplateKey(initialTemplateId || documentId || 'ihtiyac-listesi') || 'ihtiyac_listesi'
  const effectiveTemplateKey = overrideTemplateKey ?? initialKey
  const canonicalKey = resolveTemplateKey(effectiveTemplateKey) || 'ihtiyac_listesi'
  const templateDef = getTemplateDefinition(effectiveTemplateKey)
  const docTitle = templateDef?.title || effectiveTemplateKey || documentId || 'Belge Önizleme'

  const requestKey = buildLoadRequestKey({
    canonicalKey,
    dosyaId,
    persistentDocumentId,
    scopeType,
    scopeId,
    scopeKey,
    reloadTick
  })

  useEffect(() => {
    if (!isOpen) return
    let cancelled = false

    DocumentEngine.loadOrCreateDocument<Record<string, unknown>>({
      dosyaId: dosyaId || 0,
      templateKey: canonicalKey,
      documentId: persistentDocumentId || undefined,
      scopeType,
      scopeId,
      scopeKey,
      context: {
        invitedFirms,
        selectedFirma
      }
    })
      .then((record) => {
        if (!cancelled) {
          setLoadState({
            key: requestKey,
            record: record as unknown as Record<string, unknown>,
            error: null
          })
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setLoadState({
            key: requestKey,
            record: null,
            error: err instanceof Error ? err.message : String(err)
          })
        }
      })

    return () => {
      cancelled = true
    }
  }, [
    isOpen,
    requestKey,
    dosyaId,
    canonicalKey,
    persistentDocumentId,
    scopeType,
    scopeId,
    scopeKey,
    invitedFirms,
    selectedFirma
  ])

  const isLoading = loadState.key !== requestKey
  const loadedRecord = loadState.key === requestKey ? loadState.record : null
  const loadError = loadState.key === requestKey ? loadState.error : null

  const incomingPropsSummary = buildIncomingPropsSummary(props, canonicalKey)
  const templateMetaSummary = buildTemplateMetaSummary(templateDef)

  useEffect(() => {
    if (!isOpen || !loadedRecord) return
    logSandboxConsoleAudit({
      label: 'V5 SANDBOX',
      props: incomingPropsSummary as unknown as Record<string, unknown>,
      template: templateMetaSummary,
      record: loadedRecord
    })
  }, [isOpen, requestKey, loadedRecord]) // eslint-disable-line react-hooks/exhaustive-deps

  const showToast = (msg: string): void => {
    setToast(msg)
    setTimeout(() => setToast(''), 1800)
  }

  const handleCopied = (label: string, ok: boolean): void => {
    showToast(ok ? `"${label}" kopyalandı` : 'Kopyalanamadı')
  }

  const copyEverything = async (): Promise<void> => {
    const ok = await writeClipboard(
      safeJson({
        props: incomingPropsSummary,
        template: templateMetaSummary,
        record: loadedRecord
      })
    )
    handleCopied('Tümü', ok)
  }

  const reload = (): void => {
    setReloadTick((n) => n + 1)
  }

  const onTemplateChange = (key: string | null): void => {
    setOverrideTemplateKey(key)
  }

  const onTabSwitch = (tabId: string): void => {
    setOverrideTemplateKey(null)
    onSwitchTab?.(tabId)
  }

  return {
    isOpen,
    isModal,
    onClose,
    tabs,
    activeTabId,
    onSwitchTab,
    onCloseTab,
    isBalloon,
    setIsBalloon,
    docTitle,
    templateOptions,
    effectiveTemplateKey,
    templateDef,
    onTemplateChange,
    onTabSwitch,
    reload,
    isLoading,
    loadError,
    loadedRecord,
    incomingPropsSummary,
    templateMetaSummary,
    toast,
    handleCopied,
    copyEverything
  }
}
