import React from 'react'
import { Search, ChevronRight } from 'lucide-react'
import { AraclarTabType, CATEGORIES, ToolItem } from '../index.utils'

interface AraclarSidebarProps {
  searchQuery: string
  onSearchChange: (q: string) => void
  filteredTools: ToolItem[]
  activeTab: AraclarTabType
  onSelectTab: (tabId: AraclarTabType) => void
}

export function AraclarSidebar({
  searchQuery,
  onSearchChange,
  filteredTools,
  activeTab,
  onSelectTab
}: AraclarSidebarProps): React.JSX.Element {
  return (
    <aside className="w-full lg:w-80 shrink-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-3.5 shadow-xs space-y-3">
      <div className="relative">
        <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Araçlarda ara..."
          className="w-full pl-8.5 pr-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-medium text-slate-800 dark:text-slate-200 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => onSearchChange('')}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 hover:text-slate-600 cursor-pointer"
          >
            ✕
          </button>
        )}
      </div>

      <div className="space-y-4 max-h-[calc(100vh-280px)] overflow-y-auto pr-1 custom-scrollbar">
        {CATEGORIES.map((cat) => {
          const catTools = filteredTools.filter((t) => t.category === cat.id)
          if (catTools.length === 0) return null

          const CatIcon = cat.icon

          return (
            <div key={cat.id} className="space-y-1.5">
              <div className="flex items-center justify-between px-2 py-1 text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <span className="flex items-center gap-1.5">
                  <CatIcon size={13} className="text-slate-400" />
                  {cat.name}
                </span>
                <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-500">
                  {catTools.length}
                </span>
              </div>

              <div className="space-y-1">
                {catTools.map((tool) => {
                  const Icon = tool.icon
                  const isActive = tool.id === activeTab

                  return (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => onSelectTab(tool.id)}
                      className={`w-full text-left p-2.5 rounded-2xl transition-all cursor-pointer flex items-center justify-between gap-2 border ${
                        isActive
                          ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border-blue-300 dark:border-blue-800/80 shadow-xs'
                          : 'bg-transparent border-transparent hover:bg-slate-50 dark:hover:bg-slate-800/60 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                            isActive
                              ? 'bg-blue-600 text-white shadow-xs'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          <Icon size={15} />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`text-xs font-bold truncate ${
                                isActive ? 'text-blue-900 dark:text-blue-100' : ''
                              }`}
                            >
                              {tool.shortLabel}
                            </span>
                            {tool.badge && (
                              <span className="text-[9px] px-1.5 py-0.2 rounded-md bg-blue-600 text-white font-extrabold shrink-0">
                                {tool.badge}
                              </span>
                            )}
                          </div>
                          <p className="text-[10px] text-slate-400 dark:text-slate-500 truncate mt-0.5">
                            {tool.description}
                          </p>
                        </div>
                      </div>

                      <ChevronRight
                        size={14}
                        className={`shrink-0 transition-transform ${
                          isActive
                            ? 'text-blue-600 dark:text-blue-400 translate-x-0.5'
                            : 'text-slate-300 dark:text-slate-600'
                        }`}
                      />
                    </button>
                  )
                })}
              </div>
            </div>
          )
        })}

        {filteredTools.length === 0 && (
          <div className="p-4 text-center text-xs text-slate-400 bg-slate-50 dark:bg-slate-950 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800">
            Aradığınız kriterde araç bulunamadı.
          </div>
        )}
      </div>
    </aside>
  )
}
