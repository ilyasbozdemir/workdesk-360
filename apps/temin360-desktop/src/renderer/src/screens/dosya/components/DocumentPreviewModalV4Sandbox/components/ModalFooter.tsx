import React from 'react'

export interface ModalFooterProps {
  toast: string
}

export function ModalFooter({ toast }: ModalFooterProps): React.JSX.Element | null {
  if (!toast) return null

  return (
    <div className="fixed bottom-6 right-6 z-300 px-3 py-2 rounded-lg bg-slate-900 text-white text-xs shadow-lg font-sans">
      {toast}
    </div>
  )
}
