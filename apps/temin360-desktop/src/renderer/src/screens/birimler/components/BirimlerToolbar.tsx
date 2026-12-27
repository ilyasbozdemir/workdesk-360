import React from 'react'
import { Search, X } from 'lucide-react'
import { Input } from '../../../components/ui/Input'
import { cn } from '../../../utils/cn'
import type { BirimFilterMode } from '../useBirimlerScreenState'

interface BirimlerToolbarProps {
  searchQuery: string
  onSearchChange: (value: string) => void
  filterMode: BirimFilterMode
  onFilterModeChange: (mode: BirimFilterMode) => void
  totalCount: number
  filteredCount: number
}

const FILTER_OPTIONS: { id: BirimFilterMode; label: string }[] = [
  { id: 'all', label: 'Tümü' },
  { id: 'with_personel', label: 'Personelli' },
  { id: 'with_detsis', label: 'DETSİS Kayıtlı' }
]

export const BirimlerToolbar: React.FC<BirimlerToolbarProps> = ({
  searchQuery,
  onSearchChange,
  filterMode,
  onFilterModeChange,
  totalCount,
  filteredCount
}) => (
  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 mb-4 border-b border-slate-100 dark:border-slate-800/80">
    <div className="relative flex-1 max-w-md">
      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
      <Input
        value={searchQuery}
        onChange={(e) => onSearchChange(e.target.value)}
        placeholder="Birim adı, e-Bütçe, Say2000i veya DETSİS kodu ara..."
        aria-label="Birim ara"
        className="pl-9 pr-8 h-9 text-xs bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800"
      />
      {searchQuery && (
        <button
          type="button"
          onClick={() => onSearchChange('')}
          aria-label="Aramayı temizle"
          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>

    <div className="flex items-center gap-2 flex-wrap">
      <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
        {FILTER_OPTIONS.map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => onFilterModeChange(opt.id)}
            className={cn(
              'px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer',
              filterMode === opt.id
                ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-2xs'
                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            )}
          >
            {opt.label}
          </button>
        ))}
      </div>
      <span className="text-xs text-slate-500 dark:text-slate-400 font-medium px-1">
        {filteredCount === totalCount ? `${totalCount} birim` : `${filteredCount} / ${totalCount} birim`}
      </span>
    </div>
  </div>
)
