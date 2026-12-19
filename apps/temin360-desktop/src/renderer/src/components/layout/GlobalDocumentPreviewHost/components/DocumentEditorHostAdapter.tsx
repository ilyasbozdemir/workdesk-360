import React from 'react'
import { DocumentEditor } from '../../../../screens/dosya/components/DocumentEditor'
import type { DocumentPreviewModalV4SandboxProps } from '../../../../screens/dosya/components/DocumentPreviewModalV4Sandbox'

export function DocumentEditorHostAdapter(
  props: DocumentPreviewModalV4SandboxProps
): React.JSX.Element | null {
  if (!props.isOpen) return null

  return (
    <DocumentEditor
      documentId={props.documentId || props.initialTemplateId || 'ihtiyac-listesi'}
      dosyaId={props.dosyaId ?? undefined}
      onClose={props.onClose}
    />
  )
}
