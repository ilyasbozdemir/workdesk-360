import React from 'react'

export interface InlineViewProps {
  children: React.ReactNode
}

export function InlineView({ children }: InlineViewProps): React.JSX.Element {
  return <>{children}</>
}
