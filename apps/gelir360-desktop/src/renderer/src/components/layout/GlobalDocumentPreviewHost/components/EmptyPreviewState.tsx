import React from 'react'

export function EmptyPreviewState(): React.JSX.Element {
  return (
    <div className="h-full w-full flex items-center justify-center bg-slate-50 dark:bg-slate-900 text-slate-500 text-sm">
      Açık belge bulunamadı.
    </div>
  )
}
