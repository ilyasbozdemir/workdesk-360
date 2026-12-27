import React from 'react'
import {
  Archive,
  Edit,
  FileText,
  Folder,
  FolderPlus,
  FolderTree,
  Star,
  Trash2
} from 'lucide-react'
import type { KutuphaneGrup } from '../services/kutuphaneService'
import type { BelgelerimFilterMode, BelgelerimGrupSelection } from '../index.utils'

export interface BelgelerimSidebarProps {
  gruplar: KutuphaneGrup[]
  availableTags: string[]
  selectedGrupId: BelgelerimGrupSelection
  activeFilter: BelgelerimFilterMode
  selectedTag: string | null
  onSelectFilter: (filter: BelgelerimFilterMode, grupId?: BelgelerimGrupSelection) => void
  onSelectGrup: (grupId: BelgelerimGrupSelection) => void
  onSelectTag: (tag: string | null) => void
  onNewGrup: () => void
  onEditGrup: (grup: KutuphaneGrup) => void
  onDeleteGrup: (id: number) => void
}

export function BelgelerimSidebar({
  gruplar,
  availableTags,
  selectedGrupId,
  activeFilter,
  selectedTag,
  onSelectFilter,
  onSelectGrup,
  onSelectTag,
  onNewGrup,
  onEditGrup,
  onDeleteGrup
}: BelgelerimSidebarProps): React.JSX.Element {
  return (
    <div className="w-64 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col">
      <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="p-1.5 bg-emerald-100 dark:bg-emerald-950/60 rounded-lg text-emerald-600 dark:text-emerald-400">
            <FolderTree className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-sm font-bold text-slate-800 dark:text-slate-100 leading-tight">
              Belgelerim
            </h1>
            <p className="text-[10px] text-slate-400">Şablon &amp; Belge Alanı</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onNewGrup}
          title="Yeni Klasör Oluştur"
          className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <FolderPlus className="w-4 h-4" />
        </button>
      </div>

      <div className="p-3 border-b border-slate-100 dark:border-slate-800/60 space-y-1">
        <button
          type="button"
          onClick={() => onSelectFilter('all', 'all')}
          className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
            activeFilter === 'all' && selectedGrupId === 'all'
              ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50'
          }`}
        >
          <span className="flex items-center gap-2">
            <FileText className="w-4 h-4" /> Tüm Belgeler
          </span>
        </button>

        <button
          type="button"
          onClick={() => onSelectFilter('favori', 'all')}
          className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
            activeFilter === 'favori'
              ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50'
          }`}
        >
          <span className="flex items-center gap-2">
            <Star className="w-4 h-4 text-amber-500" /> Favoriler
          </span>
        </button>

        <button
          type="button"
          onClick={() => onSelectFilter('arsiv', 'all')}
          className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
            activeFilter === 'arsiv'
              ? 'bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50'
          }`}
        >
          <span className="flex items-center gap-2">
            <Archive className="w-4 h-4" /> Arşivdekiler
          </span>
        </button>

        <button
          type="button"
          onClick={() => onSelectFilter('cop', 'all')}
          className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
            activeFilter === 'cop'
              ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50'
          }`}
        >
          <span className="flex items-center gap-2">
            <Trash2 className="w-4 h-4 text-rose-500" /> Çöp Kutusu (30 Gün)
          </span>
        </button>
      </div>

      {activeFilter !== 'cop' && (
        <div className="flex-1 overflow-y-auto p-3 space-y-1 custom-scrollbar">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-3 py-1">
            Klasörler
          </div>

          <button
            type="button"
            onClick={() => onSelectGrup('root')}
            className={`w-full flex items-center justify-between px-3 py-1.5 rounded-lg text-xs font-medium ${
              selectedGrupId === 'root'
                ? 'bg-slate-100 dark:bg-slate-800 text-blue-600'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50'
            }`}
          >
            <span className="flex items-center gap-2">
              <Folder className="w-3.5 h-3.5 text-slate-400" /> Klasörsüz Belgeler
            </span>
          </button>

          {gruplar.map((g) => (
            <div
              key={g.id}
              className={`group flex items-center justify-between px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-all ${
                selectedGrupId === g.id
                  ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50'
              }`}
              onClick={() => onSelectGrup(g.id)}
            >
              <span className="flex items-center gap-2 truncate">
                <Folder className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                <span className="truncate">{g.ad}</span>
              </span>

              <div className="opacity-0 group-hover:opacity-100 flex items-center gap-1">
                <button
                  type="button"
                  aria-label={`${g.ad} klasörünü düzenle`}
                  onClick={(e) => {
                    e.stopPropagation()
                    onEditGrup(g)
                  }}
                  className="p-1 hover:text-blue-600"
                >
                  <Edit className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  aria-label={`${g.ad} klasörünü sil`}
                  onClick={(e) => {
                    e.stopPropagation()
                    onDeleteGrup(g.id)
                  }}
                  className="p-1 hover:text-rose-600"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            </div>
          ))}

          <div className="pt-3 mt-3 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400 px-3 py-1">
              <span>Etiketler</span>
              {selectedTag && (
                <button
                  type="button"
                  onClick={() => onSelectTag(null)}
                  className="text-blue-500 hover:underline normal-case"
                >
                  Temizle
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1 px-2 py-1">
              {availableTags.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => onSelectTag(selectedTag === t ? null : t)}
                  className={`px-2 py-0.5 rounded text-[10px] font-medium transition-all ${
                    selectedTag === t
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                  }`}
                >
                  #{t}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
