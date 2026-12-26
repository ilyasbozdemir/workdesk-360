import React from 'react'
import { FloatingDocumentBubble } from '../components/FloatingDocumentBubble'

export interface BalloonViewProps {
  documentTitle: string
  onExpand: () => void
  onClose: () => void
  onPrint: () => void
  onPdf: () => void
  isPrinting: boolean
}

export function BalloonView({
  documentTitle,
  onExpand,
  onClose,
  onPrint,
  onPdf,
  isPrinting
}: BalloonViewProps): React.JSX.Element {
  return (
    <FloatingDocumentBubble
      documentTitle={documentTitle}
      onExpand={onExpand}
      onClose={onClose}
      onPrint={onPrint}
      onPdf={onPdf}
      isPrinting={isPrinting}
    />
  )
}
