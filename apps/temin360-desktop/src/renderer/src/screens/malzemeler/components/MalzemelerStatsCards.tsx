import React from 'react'
import { FileText, HardHat, Tag } from 'lucide-react'
import { cn } from '../../../utils/cn'
import { Kalem } from '../malzemeler.hooks'

interface MalzemelerStatsCardsProps {
  kalemList: Kalem[]
  activeTab: string
  onSelectTab: (tab: string) => void
}

export function MalzemelerStatsCards({
  kalemList,
  activeTab,
  onSelectTab
}: MalzemelerStatsCardsProps): React.JSX.Element {
  const malCount = kalemList.filter((m) => (m.tipi || '').toLowerCase() === 'mal').length
  const hizmetCount = kalemList.filter((m) =>
    (m.tipi || '').toLowerCase().startsWith('hizmet')
  ).length
  const yapimCount = kalemList.filter((m) => {
    const t = (m.tipi || '').toLowerCase()
    return t === 'yapım' || t === 'yapim'
  }).length

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 shrink-0">
      <button
        type="button"
        onClick={() => onSelectTab(activeTab === 'Mal' ? 'Tümü' : 'Mal')}
        className={cn(
          'px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border text-left shadow-2xs flex items-center gap-3 transition-all hover:border-blue-400 cursor-pointer',
          activeTab === 'Mal'
            ? 'border-blue-500 ring-1 ring-blue-500/30 bg-blue-50/30 dark:bg-blue-950/20'
            : 'border-slate-200/80 dark:border-slate-800'
        )}
      >
        <div className="w-9 h-9 rounded-lg bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
          <Tag className="w-4 h-4" />
        </div>
        <div className="flex-1 min-w-0 flex items-center justify-between gap-2">
          <div>
            <div className="text-xs font-bold text-slate-800 dark:text-slate-100">Mal Alımı</div>
            <div className="text-[10px] text-slate-400">Taşınır Kodlu</div>
          </div>
          <div className="text-base font-extrabold text-slate-900 dark:text-white font-mono">
            {malCount}
          </div>
        </div>
      </button>

      <button
        type="button"
        onClick={() => onSelectTab(activeTab === 'Hizmet' ? 'Tümü' : 'Hizmet')}
        className={cn(
          'px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border text-left shadow-2xs flex items-center gap-3 transition-all hover:border-emerald-400 cursor-pointer',
          activeTab === 'Hizmet'
            ? 'border-emerald-500 ring-1 ring-emerald-500/30 bg-emerald-50/30 dark:bg-emerald-950/20'
            : 'border-slate-200/80 dark:border-slate-800'
        )}
      >
        <div className="w-9 h-9 rounded-lg bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
          <FileText className="w-4 h-4" />
        </div>
        <div className="flex-1 min-w-0 flex items-center justify-between gap-2">
          <div>
            <div className="text-xs font-bold text-slate-800 dark:text-slate-100">Hizmet Alımı</div>
            <div className="text-[10px] text-slate-400">OKAS Kodlu</div>
          </div>
          <div className="text-base font-extrabold text-slate-900 dark:text-white font-mono">
            {hizmetCount}
          </div>
        </div>
      </button>

      <button
        type="button"
        onClick={() => onSelectTab(activeTab === 'Yapım' ? 'Tümü' : 'Yapım')}
        className={cn(
          'px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border text-left shadow-2xs flex items-center gap-3 transition-all hover:border-amber-400 cursor-pointer',
          activeTab === 'Yapım'
            ? 'border-amber-500 ring-1 ring-amber-500/30 bg-amber-50/30 dark:bg-amber-950/20'
            : 'border-slate-200/80 dark:border-slate-800'
        )}
      >
        <div className="w-9 h-9 rounded-lg bg-amber-50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
          <HardHat className="w-4 h-4" />
        </div>
        <div className="flex-1 min-w-0 flex items-center justify-between gap-2">
          <div>
            <div className="text-xs font-bold text-slate-800 dark:text-slate-100">Yapım İşi</div>
            <div className="text-[10px] text-slate-400">Poz / İmalat</div>
          </div>
          <div className="text-base font-extrabold text-slate-900 dark:text-white font-mono">
            {yapimCount}
          </div>
        </div>
      </button>
    </div>
  )
}
