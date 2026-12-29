import React from 'react'
import { Layers, Maximize2 } from 'lucide-react'

export interface BalloonViewProps {
  documentLabel?: string
  onExpand: () => void
}

export function BalloonView({ documentLabel, onExpand }: BalloonViewProps): React.JSX.Element {
  return (
    <div className="h-full w-full flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 gap-3 p-6">
      <div className="w-12 h-12 rounded-2xl bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shadow-xs">
        <Layers className="w-6 h-6" />
      </div>
      <div className="text-center">
        <h3 className="font-bold text-sm text-slate-800 dark:text-slate-100">
          Belge Yüzen Balon Modunda Açık
        </h3>
        <p className="text-xs text-slate-400 mt-1 max-w-sm">
          {documentLabel || 'Belge'} ekranın sağ alt köşesinde kompakt balon olarak görüntüleniyor.
        </p>
      </div>
      <button
        type="button"
        onClick={onExpand}
        className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer flex items-center gap-2"
      >
        <Maximize2 className="w-4 h-4" />
        <span>Tam Boyuta Genişlet</span>
      </button>
    </div>
  )
}
