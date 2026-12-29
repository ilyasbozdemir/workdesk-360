import React from 'react'
import { AlertTriangle, KeyRound, Plus, Search, Upload } from 'lucide-react'
import type { BelgelerimFilterMode } from '../index.utils'

export interface BelgelerimToolbarProps {
  activeFilter: BelgelerimFilterMode
  searchQuery: string
  onSearchChange: (value: string) => void
  onPurgeExpired: () => void
  onOpenPlaceholders: () => void
  onOpenImport: () => void
  onCreateBelge: () => void
}

export function BelgelerimToolbar({
  activeFilter,
  searchQuery,
  onSearchChange,
  onPurgeExpired,
  onOpenPlaceholders,
  onOpenImport,
  onCreateBelge
}: BelgelerimToolbarProps): React.JSX.Element {
  return (
    <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-center gap-3 flex-1 max-w-md">
        <div className="relative w-full">
          <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
          <input
            type="text"
            placeholder="Belge adı veya içerik ara..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
      </div>

      <div className="flex items-center gap-2">
        {activeFilter === 'cop' ? (
          <button
            type="button"
            onClick={onPurgeExpired}
            className="flex items-center gap-1.5 px-3 py-2 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 text-rose-600 dark:text-rose-300 rounded-xl text-xs font-semibold border border-rose-200 dark:border-rose-800/60"
          >
            <AlertTriangle className="w-3.5 h-3.5" /> 30 Günü Dolanları Temizle
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={onOpenPlaceholders}
              className="flex items-center gap-1.5 px-3 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-semibold"
            >
              <KeyRound className="w-3.5 h-3.5 text-blue-500" /> Yer Tutucu Havuzu
            </button>
            <button
              type="button"
              onClick={onOpenImport}
              className="flex items-center gap-1.5 px-3 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-semibold"
            >
              <Upload className="w-3.5 h-3.5 text-emerald-500" /> JSON İçe Aktar
            </button>
            <button
              type="button"
              onClick={onCreateBelge}
              className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow-xs transition-all"
            >
              <Plus className="w-4 h-4" /> Yeni Belge
            </button>
          </>
        )}
      </div>
    </div>
  )
}
