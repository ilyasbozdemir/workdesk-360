import React from 'react'

export interface ModalViewProps {
  children: React.ReactNode
}

export function ModalView({ children }: ModalViewProps): React.JSX.Element {
  return (
    <div
      className="fixed inset-0 z-200 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-200"
      style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
    >
      {children}
    </div>
  )
}
