import React from 'react'
import { useAraclarScreen } from './index.hooks'
import { AraclarHeader } from './components/AraclarHeader'
import { AraclarSidebar } from './components/AraclarSidebar'
import {
  UsulBelirleyiciTab,
  VergiVeKesintiTab,
  ResmiTatilVeSureTab,
  GecikmeCezasiTab,
  ButceTavaniTab,
  FiyatFarkiTab,
  SayiyiYaziyaCevirTab,
  BirimDonusumTab,
  ExcelPanoTab,
  FormulMotoruTab,
  BelgeDonusturucuTab
} from './components'
import { HesapAraclariView } from '../../components/modals/HesapAraclariModal'

export type { TabType, ToolItem } from './index.utils'
export { CATEGORIES, TOOLS } from './index.utils'

export default function HesaplamaAraclariScreen(): React.JSX.Element {
  const {
    activeTab,
    searchQuery,
    setSearchQuery,
    filteredTools,
    activeTool,
    totalToolsCount,
    handleSelectTab
  } = useAraclarScreen()

  const ActiveIcon = activeTool.icon

  return (
    <div className="p-4 md:p-6 w-full space-y-6 animate-in fade-in duration-200">
      <AraclarHeader totalToolsCount={totalToolsCount} />

      <div className="flex flex-col lg:flex-row gap-6 items-start">
        <AraclarSidebar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          filteredTools={filteredTools}
          activeTab={activeTab}
          onSelectTab={handleSelectTab}
        />

        <main className="flex-1 w-full min-w-0 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xs">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200/50 dark:border-blue-800/50 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0">
                <ActiveIcon size={18} />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-sm md:text-base font-extrabold text-slate-900 dark:text-slate-100 truncate">
                    {activeTool.label}
                  </h2>
                  {activeTool.badge && (
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 font-extrabold border border-blue-200 dark:border-blue-800">
                      {activeTool.badge}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                  {activeTool.description}
                </p>
              </div>
            </div>
          </div>

          <div className="w-full">
            {activeTab === 'hesap' && <HesapAraclariView hideHeader={true} />}
            {activeTab === 'belge' && <BelgeDonusturucuTab />}
            {activeTab === 'usul' && <UsulBelirleyiciTab />}
            {activeTab === 'vergi' && <VergiVeKesintiTab />}
            {activeTab === 'fiyatFarki' && <FiyatFarkiTab />}
            {activeTab === 'yazi' && <SayiyiYaziyaCevirTab />}
            {activeTab === 'birim' && <BirimDonusumTab />}
            {activeTab === 'sure' && <ResmiTatilVeSureTab />}
            {activeTab === 'ceza' && <GecikmeCezasiTab />}
            {activeTab === 'butce' && <ButceTavaniTab />}
            {activeTab === 'pano' && <ExcelPanoTab />}
            {activeTab === 'formul' && <FormulMotoruTab />}
          </div>
        </main>
      </div>
    </div>
  )
}
