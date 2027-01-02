import React from 'react'
import { FolderOpen, GitFork, Globe } from 'lucide-react'
import type { RotaScopeMode } from '../utils/rotaYonetimi.utils'

interface RotaHeaderBarProps {
  scopeMode: RotaScopeMode
  onScopeModeChange: (mode: RotaScopeMode) => void
  activeDosyaId: number | null | undefined
}

export function RotaHeaderBar({
  scopeMode,
  onScopeModeChange,
  activeDosyaId
}: RotaHeaderBarProps): React.JSX.Element {
  return (
    <div className="shrink-0 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-9 h-9 rounded-xl bg-purple-100 dark:bg-purple-950/60 border border-purple-200 dark:border-purple-800 flex items-center justify-center text-purple-600 dark:text-purple-400 shrink-0">
          <GitFork className="w-4 h-4" />
        </div>
        <div className="min-w-0">
          <h1 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-slate-100 flex items-center gap-2 truncate">
            <span>Şablon Bazlı Belge Rota &amp; Görevli Yönetimi</span>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-purple-100 text-purple-700 dark:bg-purple-950/80 dark:text-purple-300 font-bold shrink-0">
              SLOT ROTA SİSTEMİ
            </span>
          </h1>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
            Kurumsal Antet, İlgili Birim, Hazırlayan, Onaylayan ve Komisyon Görevlilerini canlı A4 önizlemesiyle yönetin.
          </p>
        </div>
      </div>

      {/* Eylem Çubuğu: Kapsam Seçimi */}
      <div className="flex items-center gap-2.5 shrink-0">
        <div className="flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700">
          <button
            type="button"
            onClick={() => onScopeModeChange('global')}
            className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
              scopeMode === 'global'
                ? 'bg-white dark:bg-slate-900 text-purple-600 dark:text-purple-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            <span>Genel Varsayılan</span>
          </button>
          {activeDosyaId && (
            <button
              type="button"
              onClick={() => onScopeModeChange('dosya')}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                scopeMode === 'dosya'
                  ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              <FolderOpen className="w-3.5 h-3.5" />
              <span>Aktif Dosya (#{activeDosyaId})</span>
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
