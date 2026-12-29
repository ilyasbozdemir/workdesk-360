export interface DocumentPreviewTabV5Sandbox {
  tabId: string
  documentId: string
  documentTitle?: string | null
  dosyaId?: number | null
  editorState?: {
    isDirty?: boolean
  }
}

import type { TemplateDefinition } from '@temin360/document-templates'

export interface DocumentPreviewModalV5SandboxProps {
  isOpen: boolean
  documentId?: string | null
  persistentDocumentId?: string | null
  scopeType?: 'general' | 'firm' | 'custom'
  scopeId?: string | number | null
  scopeKey?: string | null
  dosyaId?: number | null
  initialTemplateId?: string
  source?: unknown
  currentStage?: number | string
  invitedFirms?: unknown[]
  selectedFirma?: unknown
  initialData?: Record<string, unknown>
  onClose: () => void
  isModal?: boolean
  tabs?: DocumentPreviewTabV5Sandbox[]
  activeTabId?: string | null
  onSwitchTab?: (tabId: string) => void
  onCloseTab?: (tabId: string) => void
  /** Yüzen balon modunda kompakt bubble gösterimi */
  isBalloon?: boolean
  /** Balon moduna girme / balondan genişletme tetikleyicisi */
  onToggleBalloon?: () => void
  [extraProp: string]: unknown
}

export interface TemplateOption {
  id: string
  title: string
}

export interface DocumentLoadState {
  key: string
  record: Record<string, unknown> | null
  error: string | null
}

export interface IncomingPropsSummary {
  dosyaId?: number | null
  documentId?: string | null
  initialTemplateId?: string
  canonicalKey: string
  persistentDocumentId?: string | null
  scopeType?: 'general' | 'firm' | 'custom'
  scopeId?: string | number | null
  scopeKey?: string | null
  selectedFirma?: unknown
  invitedFirms?: unknown[]
  initialData?: Record<string, unknown>
  source?: unknown
  currentStage?: number | string
  activeTabId?: string | null
  tabCount: number
}

export interface SandboxTemplateMeta {
  id: string
  name: string
  title: string
  category: string
  orientation: string
  kikKodu?: string
  standartFormKodu?: string
  capabilities: TemplateDefinition['capabilities']
  mappingKeys: string[]
}
