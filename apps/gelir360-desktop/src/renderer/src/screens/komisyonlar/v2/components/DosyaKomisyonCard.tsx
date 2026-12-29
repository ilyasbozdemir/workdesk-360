import React from 'react'
import { Building2, CheckCircle2, ChevronRight, FileSearch, Sparkles } from 'lucide-react'
import { Button } from '../../../../components/ui/Button'
import type { DosyaKomisyonItem } from '../types'

interface DosyaKomisyonCardProps {
  item: DosyaKomisyonItem
  onApplyTemplate: (dosyaId: number) => void
  onOpenCopyModal: (item: DosyaKomisyonItem) => void
  onOpenDetail: (item: DosyaKomisyonItem, tab: 'kadro' | 'revizyon') => void
  onApplyToAllDossiers?: (sourceDosyaId: number) => void
  isActive?: boolean
}

export const DosyaKomisyonCard: React.FC<DosyaKomisyonCardProps> = ({
  item,
  onApplyTemplate,
  onOpenDetail,
  isActive = false
}) => {
  const hasAnyMember = item.piyasaMembers.length > 0 || item.muayeneMembers.length > 0

  return (
    <div
      className={`p-3.5 sm:p-4 rounded-2xl border transition-all duration-150 ${
        isActive
          ? 'bg-blue-50/40 dark:bg-blue-950/20 border-blue-400 dark:border-blue-600 shadow-xs ring-1 ring-blue-400/40'
          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800/80 hover:border-blue-300 dark:hover:border-blue-700/60 shadow-2xs'
      }`}
    >
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        {/* Sol: Dosya Bilgileri ve Yalnızca Atanmış Gereken Personeller */}
        <div className="space-y-2 flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            {isActive && (
              <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950/80 text-blue-800 dark:text-blue-200 font-black border border-blue-300 dark:border-blue-700">
                Aktif Dosya
              </span>
            )}
            <span className="font-mono font-black text-xs text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 px-2 py-0.5 rounded-lg border border-blue-200 dark:border-blue-800">
              {item.dosya_no}
            </span>
            <span className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100 truncate max-w-xl">
              {item.is_tanimi}
            </span>

            {item.source === 'custom' ? (
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 font-bold border border-emerald-200 dark:border-emerald-800">
                Özel Kadro
              </span>
            ) : item.source === 'template' ? (
              <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 font-bold border border-amber-200 dark:border-amber-800">
                <Building2 className="w-3 h-3" />
                Kurumsal Şablon
              </span>
            ) : (
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 font-semibold">
                Atanmamış
              </span>
            )}
          </div>

          {/* Yalnızca görevli atanan komisyonları sade ve öz göster */}
          {hasAnyMember && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
              {item.piyasaMembers.length > 0 && (
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-600 dark:text-blue-400">
                    <FileSearch className="w-3.5 h-3.5" />
                    Piyasa ({item.piyasaMembers.length}):
                  </span>
                  {item.piyasaMembers.map((m, mIdx) => (
                    <span
                      key={mIdx}
                      className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                    >
                      {m.ad_soyad}
                    </span>
                  ))}
                </div>
              )}

              {item.muayeneMembers.length > 0 && (
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Muayene ({item.muayeneMembers.length}):
                  </span>
                  {item.muayeneMembers.map((m, mIdx) => (
                    <span
                      key={mIdx}
                      className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                    >
                      {m.ad_soyad}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sağ: Sade Detay / Kadro Aksiyonu */}
        <div className="flex items-center gap-2 shrink-0 self-end md:self-center">
          {item.source === 'template' && (
            <button
              type="button"
              onClick={() => onApplyTemplate(item.id)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300 border border-amber-200 dark:border-amber-800 text-xs font-bold transition-colors cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Sabitle</span>
            </button>
          )}

          <Button
            size="sm"
            className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs gap-1 rounded-xl px-3.5 py-1.5 shadow-2xs cursor-pointer"
            onClick={() => onOpenDetail(item, 'kadro')}
          >
            <span>{hasAnyMember ? 'Detay & Kadro' : 'Kadro Ata'}</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </Button>
        </div>
      </div>
    </div>
  )
}
