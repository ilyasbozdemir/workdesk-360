import React from 'react'
import { Archive, Boxes, Layers, FileText, Search } from 'lucide-react'
import { Input } from '../../../components/ui/Input'
import { DataViewMode, ViewToggle } from '../../../components/ui/ViewToggle'
import { Ambar } from '../ambar.hooks'

export type AmbarTabType = 'ambarlar' | 'stoklar' | 'hareketler' | 'tifler'

interface AmbarTabsHeaderProps {
  activeTab: AmbarTabType
  setActiveTab: (tab: AmbarTabType) => void
  ambarlar: Ambar[]
  ambarlarCount: number
  stoklarCount: number
  hareketlerCount: number
  tiflerCount: number
  selectedAmbarFilter: number | ''
  setSelectedAmbarFilter: (val: number | '') => void
  searchTerm: string
  setSearchTerm: (val: string) => void
  dataViewMode: DataViewMode
  setDataViewMode: (mode: DataViewMode) => void
}

export const AmbarTabsHeader: React.FC<AmbarTabsHeaderProps> = ({
  activeTab,
  setActiveTab,
  ambarlar,
  ambarlarCount,
  stoklarCount,
  hareketlerCount,
  tiflerCount,
  selectedAmbarFilter,
  setSelectedAmbarFilter,
  searchTerm,
  setSearchTerm,
  dataViewMode,
  setDataViewMode
}) => {
  const tabs: Array<{
    id: AmbarTabType
    label: string
    count: number
    icon: React.ElementType
  }> = [
    { id: 'ambarlar', label: 'Ambar Depoları', count: ambarlarCount, icon: Archive },
    { id: 'stoklar', label: 'Stok Durum Cetveli', count: stoklarCount, icon: Boxes },
    { id: 'hareketler', label: 'Hareketler & Zimmet', count: hareketlerCount, icon: Layers },
    { id: 'tifler', label: 'Taşınır İşlem Fişleri', count: tiflerCount, icon: FileText }
  ]

  const handleTabsWheel = (e: React.WheelEvent<HTMLDivElement>): void => {
    const el = e.currentTarget
    if (el.scrollWidth > el.clientWidth && Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      el.scrollLeft += e.deltaY
    }
  }

  return (
    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 px-4 py-3 border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-950/30">
      <div
        onWheel={handleTabsWheel}
        className="flex bg-slate-100 dark:bg-slate-800/50 p-1 rounded-lg overflow-x-auto max-w-full custom-scrollbar scroll-smooth"
      >
        {tabs.map(({ id, label, count, icon: Icon }) => {
          const isActive = activeTab === id
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                isActive
                  ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{label}</span>
              <span
                className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${
                  isActive
                    ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-300'
                    : 'bg-slate-200/70 dark:bg-slate-700/70 text-slate-500 dark:text-slate-400'
                }`}
              >
                {count}
              </span>
            </button>
          )
        })}
      </div>

      {/* VIEW TOGGLE, SEARCH & WAREHOUSE FILTER */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full lg:w-auto">
        {activeTab === 'ambarlar' && (
          <div className="self-start sm:self-auto">
            <ViewToggle viewMode={dataViewMode} onChange={setDataViewMode} />
          </div>
        )}

        {activeTab !== 'ambarlar' && (
          <select
            value={selectedAmbarFilter}
            onChange={(e) => setSelectedAmbarFilter(Number(e.target.value) || '')}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 h-8 max-w-full sm:max-w-[190px] cursor-pointer"
          >
            <option value="">Tüm Depolar ({ambarlar.length})</option>
            {ambarlar.map((amb) => (
              <option key={amb.id} value={amb.id}>
                {amb.ambar_adi}
              </option>
            ))}
          </select>
        )}

        <div className="relative flex-1 sm:flex-initial sm:min-w-[220px]">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <Input
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={
              activeTab === 'ambarlar'
                ? 'Ambar adı, kod, şehir ara...'
                : 'Kalem, fiş no, personel ara...'
            }
            className="pl-8 text-xs h-8 rounded-xl bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700"
          />
        </div>
      </div>
    </div>
  )
}
