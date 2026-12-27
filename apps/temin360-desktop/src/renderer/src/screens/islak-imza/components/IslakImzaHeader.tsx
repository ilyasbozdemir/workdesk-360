import React from 'react'
import { Printer, FileSignature } from 'lucide-react'
import type { IslakImzaTab } from '../index.utils'

interface IslakImzaHeaderProps {
  activeTab: IslakImzaTab
  onTabChange: (tab: IslakImzaTab) => void
  onPrint: () => void
}

export function IslakImzaHeader({
  activeTab,
  onTabChange,
  onPrint
}: IslakImzaHeaderProps): React.JSX.Element {
  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
      <div className="flex items-center gap-3">
        <div className="p-3 bg-linear-to-br from-indigo-500 to-blue-600 text-white rounded-xl shadow-xs">
          <FileSignature className="w-5 h-5" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Islak İmzalı Belge &amp; Süreç Takip Stüdyosu
            </h1>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
              Fiziki İmza Yönetimi
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Elektronik imza dışındaki belgeleri yazdırıp ıslak imzalatın, paraf rotasını belirleyin
            ve teslim durumunu takip edin.
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
          <button
            type="button"
            onClick={() => onTabChange('editor')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'editor'
                ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Belge &amp; İmza Düzeni
          </button>
          <button
            type="button"
            onClick={() => onTabChange('takip')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'takip'
                ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            İmza Takip &amp; Arşiv
          </button>
        </div>

        <button
          type="button"
          onClick={onPrint}
          className="flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-xs transition-all cursor-pointer"
        >
          <Printer className="w-4 h-4" />
          <span>Çıktı Al (Yazdır)</span>
        </button>
      </div>
    </div>
  )
}
