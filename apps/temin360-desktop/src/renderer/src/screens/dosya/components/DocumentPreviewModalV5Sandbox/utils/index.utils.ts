import type { TemplateDefinition } from '@temin360/document-templates'
import type {
  DocumentPreviewModalV5SandboxProps,
  IncomingPropsSummary,
  SandboxTemplateMeta,
  TemplateOption
} from '../types'

export interface LoadRequestKeyParams {
  canonicalKey: string
  dosyaId?: number | null
  persistentDocumentId?: string | null
  scopeType?: 'general' | 'firm' | 'custom'
  scopeId?: string | number | null
  scopeKey?: string | null
  reloadTick: number
}

export function buildLoadRequestKey({
  canonicalKey,
  dosyaId,
  persistentDocumentId,
  scopeType,
  scopeId,
  scopeKey,
  reloadTick
}: LoadRequestKeyParams): string {
  return `${canonicalKey}::${dosyaId ?? 0}::${
    persistentDocumentId ?? ''
  }::${scopeType ?? ''}::${String(scopeId ?? '')}::${scopeKey ?? ''}::${reloadTick}`
}

export function buildTemplateOptions(
  definitions: readonly Pick<TemplateDefinition, 'id' | 'name' | 'title'>[]
): TemplateOption[] {
  return definitions.map((def) => ({
    id: def.id,
    title: def.title || def.name || def.id
  }))
}

export function buildIncomingPropsSummary(
  props: DocumentPreviewModalV5SandboxProps,
  canonicalKey: string
): IncomingPropsSummary {
  return {
    dosyaId: props.dosyaId,
    documentId: props.documentId,
    initialTemplateId: props.initialTemplateId,
    canonicalKey,
    persistentDocumentId: props.persistentDocumentId,
    scopeType: props.scopeType,
    scopeId: props.scopeId,
    scopeKey: props.scopeKey,
    selectedFirma: props.selectedFirma,
    invitedFirms: props.invitedFirms,
    initialData: props.initialData,
    source: props.source,
    currentStage: props.currentStage,
    activeTabId: props.activeTabId,
    tabCount: props.tabs?.length ?? 0
  }
}

export function buildTemplateMetaSummary(
  templateDef: TemplateDefinition | undefined
): SandboxTemplateMeta | null {
  if (!templateDef) return null

  return {
    id: templateDef.id,
    name: templateDef.name,
    title: templateDef.title,
    category: templateDef.category,
    orientation: templateDef.orientation,
    kikKodu: templateDef.kikKodu,
    standartFormKodu: templateDef.standartFormKodu,
    capabilities: templateDef.capabilities,
    mappingKeys: templateDef.dataMapping ? Object.keys(templateDef.dataMapping) : []
  }
}
