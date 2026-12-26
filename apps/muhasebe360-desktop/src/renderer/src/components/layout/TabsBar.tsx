import React from 'react'
import { X } from 'lucide-react'
import { cn } from '../../utils/cn'

export interface TabDescriptor<T extends string = string> {
  id: T
  title: string
  icon: React.ComponentType<{ size?: number; className?: string }>
}

interface TabsBarProps<T extends string> {
  openTabs: T[]
  activeTab: T
  items: TabDescriptor<T>[]
  onSelect: (id: T) => void
  onClose: (id: T, e: React.MouseEvent) => void
}

export function TabsBar<T extends string>({
  openTabs,
  activeTab,
  items,
  onSelect,
  onClose
}: TabsBarProps<T>): React.JSX.Element {
  return (
    <div className="h-9 px-2 bg-slate-100/80 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 shrink-0 flex items-center gap-1 overflow-x-auto select-none">
      {openTabs.map((tabId) => {
        const item = items.find((i) => i.id === tabId)
        if (!item) return null
        const Icon = item.icon
        const isActive = tabId === activeTab
        return (
          <button
            key={tabId}
            onClick={() => onSelect(tabId)}
            className={cn(
              'group flex items-center gap-1.5 px-3 py-1 rounded-t-lg text-[11px] font-semibold transition border-b-2 shrink-0',
              isActive
                ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-300 border-emerald-500 shadow-xs'
                : 'text-slate-500 dark:text-slate-400 border-transparent hover:bg-white/60 dark:hover:bg-slate-900/60 hover:text-slate-800 dark:hover:text-slate-200'
            )}
          >
            <Icon size={12} />
            <span>{item.title}</span>
            {openTabs.length > 1 && (
              <span
                onClick={(e) => onClose(tabId, e)}
                className="ml-1 rounded p-0.5 opacity-60 hover:opacity-100 hover:bg-slate-200 dark:hover:bg-slate-700"
              >
                <X size={10} />
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
