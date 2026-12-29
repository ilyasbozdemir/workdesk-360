import React from 'react'
import { FileSpreadsheet, Layers, Calculator, Receipt, FileCheck2 } from 'lucide-react'
import type { HakedisTabType } from '../index.utils'

interface HakedisTabsProps {
  activeTab: HakedisTabType
  onTabChange: (tab: HakedisTabType) => void
  kalemCount: number
  fiyatFarkiAktif: boolean
}

export function HakedisTabs({
  activeTab,
  onTabChange,
  kalemCount,
  fiyatFarkiAktif
}: HakedisTabsProps): React.JSX.Element {
  return (
    <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2 overflow-x-auto select-none">
      <button
        onClick={() => onTabChange('ozet')}
        className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
          activeTab === 'ozet'
            ? 'bg-emerald-600 text-white shadow-xs'
            : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800'
        }`}
      >
        <FileSpreadsheet size={15} />
        <span>Hakediş İcmali &amp; Kapak</span>
      </button>

      <button
        onClick={() => onTabChange('yesil_defter')}
        className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
          activeTab === 'yesil_defter'
            ? 'bg-emerald-600 text-white shadow-xs'
            : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800'
        }`}
      >
        <Layers size={15} />
        <span>Yeşil Defter &amp; Metraj ({kalemCount})</span>
      </button>

      <button
        onClick={() => onTabChange('fiyat_farki')}
        className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
          activeTab === 'fiyat_farki'
            ? 'bg-emerald-600 text-white shadow-xs'
            : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800'
        }`}
      >
        <Calculator size={15} />
        <span>Fiyat Farkı Hesabı (4734 m.8)</span>
        {fiyatFarkiAktif && (
          <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-amber-500/20 text-amber-500 font-black">
            AKTİF
          </span>
        )}
      </button>

      <button
        onClick={() => onTabChange('kesintiler')}
        className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
          activeTab === 'kesintiler'
            ? 'bg-emerald-600 text-white shadow-xs'
            : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800'
        }`}
      >
        <Receipt size={15} />
        <span>Kesintiler &amp; Stopaj</span>
      </button>

      <button
        onClick={() => onTabChange('dizi_pusulasi')}
        className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
          activeTab === 'dizi_pusulasi'
            ? 'bg-emerald-600 text-white shadow-xs'
            : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800'
        }`}
      >
        <FileCheck2 size={15} />
        <span>Dizi Pusulası &amp; İmzalar</span>
      </button>
    </div>
  )
}
