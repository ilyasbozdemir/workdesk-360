import React from 'react'

export function SandboxNoticeBanner(): React.JSX.Element {
  return (
    <div className="shrink-0 bg-amber-500/15 border-b border-amber-500/30 px-3 py-1 text-[11px] font-medium text-amber-800 dark:text-amber-200 flex items-center justify-between">
      <span>GEÇİCİ V3 SANDBOX — Testler sonrasında silinecek</span>
      <span className="text-[10px] opacity-80">DocumentPreviewModalV3Sandbox</span>
    </div>
  )
}
