import React from 'react'
import { Archive, Clock, FileText, Sparkles, Star, Trash2 } from 'lucide-react'
import type { KutuphaneBelge } from '../services/kutuphaneService'
import { parseBelgeTags, type BelgelerimFilterMode } from '../index.utils'

export interface BelgelerimGridProps {
  loading: boolean
  belgeler: KutuphaneBelge[]
  activeFilter: BelgelerimFilterMode
  onOpenBelge: (id: number) => void
  onCreateBelge: () => void
  onCreateSampleDoc: () => void
  onToggleFavori: (belge: KutuphaneBelge) => void
  onToggleArsiv: (belge: KutuphaneBelge) => void
  onTrashBelge: (id: number) => void
  onRestoreBelge: (id: number) => void
  onPermanentDelete: (id: number) => void
}

export function BelgelerimGrid({
  loading,
  belgeler,
  activeFilter,
  onOpenBelge,
  onCreateBelge,
  onCreateSampleDoc,
  onToggleFavori,
  onToggleArsiv,
  onTrashBelge,
  onRestoreBelge,
  onPermanentDelete
}: BelgelerimGridProps): React.JSX.Element {
  return (
    <div className="flex-1 overflow-y-auto p-6 custom-scrollbar">
      {loading ? (
        <div className="text-center py-20 text-slate-400 text-xs">Belgeler yükleniyor...</div>
      ) : belgeler.length === 0 ? (
        <div className="text-center py-20 max-w-sm mx-auto">
          <div className="p-4 bg-blue-50 dark:bg-blue-950/40 rounded-2xl w-16 h-16 mx-auto mb-4 flex items-center justify-center text-blue-600 dark:text-blue-400">
            <FileText className="w-8 h-8" />
          </div>
          <h3 className="text-base font-bold text-slate-800 dark:text-slate-100 mb-1">
            Henüz Belge Eklenmedi
          </h3>
          <p className="text-xs text-slate-500 mb-6">
            Belgelerim alanı serbestçe adlandırıp düzenleyebileceğiniz özel şablon ve metin alanıdır.
          </p>
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={onCreateBelge}
              className="w-full py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow-xs"
            >
              Boş Belge Oluştur
            </button>
            <button
              type="button"
              onClick={onCreateSampleDoc}
              className="w-full py-2 bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-500" /> Örnek Belge Yükle
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {belgeler.map((b) => {
            const tags = parseBelgeTags(b.etiketler)

            return (
              <div
                key={b.id}
                onClick={() => {
                  if (activeFilter !== 'cop') {
                    onOpenBelge(b.id)
                  }
                }}
                className="p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs hover:shadow-md transition-all cursor-pointer flex flex-col justify-between group"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400">
                      {b.aktif_surum_etiket || `v${b.aktif_surum_no || 1}.0`}
                    </span>

                    {activeFilter !== 'cop' && (
                      <div
                        className="flex items-center gap-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          aria-label={`${b.ad} favori`}
                          onClick={() => onToggleFavori(b)}
                          className={`p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 ${
                            b.favori_mi ? 'text-amber-500' : 'text-slate-300'
                          }`}
                        >
                          <Star className="w-4 h-4 fill-current" />
                        </button>
                        <button
                          type="button"
                          aria-label={`${b.ad} arşiv`}
                          onClick={() => onToggleArsiv(b)}
                          className={`p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 ${
                            b.arsiv_mi ? 'text-blue-500' : 'text-slate-300'
                          }`}
                        >
                          <Archive className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          aria-label={`${b.ad} çöp kutusuna taşı`}
                          onClick={() => onTrashBelge(b.id)}
                          className="p-1 rounded text-slate-300 hover:text-rose-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>

                  <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 group-hover:text-blue-600 transition-colors mb-2">
                    {b.ad}
                  </h3>

                  {tags.length > 0 && (
                    <div className="flex flex-wrap gap-1 mb-3">
                      {tags.map((t) => (
                        <span
                          key={t}
                          className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
                        >
                          #{t}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-[11px] text-slate-400">
                  <span className="flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {b.son_guncelleme_at
                      ? new Date(b.son_guncelleme_at).toLocaleDateString('tr-TR')
                      : 'Yeni'}
                  </span>

                  {activeFilter === 'cop' ? (
                    <div
                      className="flex items-center gap-2"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => onRestoreBelge(b.id)}
                        className="text-blue-600 dark:text-blue-400 hover:underline font-semibold"
                      >
                        Geri Yükle
                      </button>
                      <button
                        type="button"
                        onClick={() => onPermanentDelete(b.id)}
                        className="text-rose-600 dark:text-rose-400 hover:underline font-semibold"
                      >
                        Kalıcı Sil
                      </button>
                    </div>
                  ) : (
                    <span className="text-blue-600 dark:text-blue-400 font-semibold text-[11px]">
                      Düzenle ➔
                    </span>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
