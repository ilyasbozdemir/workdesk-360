import React from 'react'
import { DocumentEditor } from '../../../../screens/dosya/components/DocumentEditor'
import type { DocumentSource } from '../../../../screens/dosya/components/DocumentPreviewModalV3/types'
import type { DocumentPreviewModalV4SandboxProps } from '../../../../screens/dosya/components/DocumentPreviewModalV4Sandbox/types'

export function DocumentEditorHostAdapter(
  props: DocumentPreviewModalV4SandboxProps
): React.JSX.Element | null {
  if (!props.isOpen) return null

  return (
    <DocumentEditor
      documentId={props.documentId || props.initialTemplateId || 'ihtiyac-listesi'}
      dosyaId={props.dosyaId ?? undefined}
      templateId={props.initialTemplateId || props.documentId || undefined}
      data={props.initialData}
      persistentDocumentId={props.persistentDocumentId}
      scopeType={props.scopeType}
      scopeId={props.scopeId}
      scopeKey={props.scopeKey}
      allowDuplicateCopy={Boolean(props.allowDuplicateCopy)}
      copyId={typeof props.copyId === 'string' ? props.copyId : null}
      activeTabId={props.activeTabId}
      source={props.source as DocumentSource | undefined}
      invitedFirms={props.invitedFirms}
      selectedFirma={props.selectedFirma}
      currentStage={props.currentStage}
      onClose={props.onClose}
      isBalloon={Boolean(props.isBalloon)}
      onToggleBalloon={props.onToggleBalloon}
    />
  )
}
