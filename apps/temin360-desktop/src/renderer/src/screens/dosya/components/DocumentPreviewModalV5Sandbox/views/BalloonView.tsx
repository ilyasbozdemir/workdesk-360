import React from 'react'
import { FloatingDocumentBubble } from '../../DocumentPreviewModalV3/components/FloatingDocumentBubble'

export interface BalloonViewProps {
  documentTitle?: string
  onExpand: () => void
  onClose: () => void
}

export function BalloonView({
  documentTitle,
  onExpand,
  onClose
}: BalloonViewProps): React.JSX.Element {
  return (
    <FloatingDocumentBubble
      documentTitle={documentTitle}
      onExpand={onExpand}
      onClose={onClose}
    />
  )
}
