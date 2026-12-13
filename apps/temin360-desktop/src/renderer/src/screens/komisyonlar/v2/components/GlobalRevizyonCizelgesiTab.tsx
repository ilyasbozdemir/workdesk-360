import React from 'react'
import { CheckCircle2, ExternalLink, FileSpreadsheet, History, RotateCcw, Search } from 'lucide-react'
import { Input } from '../../../../components/ui/Input'
import type { GlobalHistoryItem } from '../types'

interface GlobalRevizyonCizelgesiTabProps {
  searchTerm: string
  onSearchChange: (val: string) => void
  isGlobalHistoryLoading: boolean
  filteredHistoryList: GlobalHistoryItem[]
  onOpenDosyaDetail: (dosyaId: number, dosyaNo: string, isTanimi: string) => void
  onRestoreFis?: (historyId: number, mode: 'single' | 'all') => void
  isBulkApplying?: boolean
  bulkFeedback?: string | null
}

export const GlobalRevizyonCizelgesiTab: React.FC<GlobalRevizyonCizelgesiTabProps> = ({
  searchTerm,
  onSearchChange,
  isGlobalHistoryLoading,
  filteredHistoryList,
  onOpenDosyaDetail,
  onRestoreFis,
  isBulkApplying = false,
  bulkFeedback = null
}) => {
  return (
    <div className="flex-1 overflow-y-auto custom-scrollbar space-y-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
        <div>
          <h3 className="text-sm font-black text-slate-800 dark:text-white flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-indigo-600" />
            Komisyon İşlem Fişleri
          </h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            Kadro değişiklikleri özet fiş olarak tutulur; tek tıkla dosyaya geri yükleyebilirsiniz.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <Input
            type="text"
            placeholder="Fiş no, dosya no, personel veya işlem ara..."
            value={searchTerm}
            onChange={(e) => onSearchChange(e.target.value)}
            className="pl-8 pr-3 py-1.5 w-full bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 rounded-xl text-xs"
          />
        </div>
      </div>

      {bulkFeedback && (
        <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs font-bold animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{bulkFeedback}</span>
        </div>
      )}

      {isGlobalHistoryLoading ? (
        <div className="p-16 text-center text-xs text-slate-400">
          Komisyon işlem fişleri yükleniyor...
        </div>
      ) : filteredHistoryList.length === 0 ? (
        <div className="p-16 text-center text-xs text-slate-400 dark:text-slate-500 bg-slate-50/50 dark:bg-slate-950/30 border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl space-y-2">
          <History className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600" />
          <p className="font-semibold">Kayıtlı komisyon işlem fişi bulunamadı.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredHistoryList.map((log) => {
            let parsedSnapshot: any[] = []
            try {
              parsedSnapshot = JSON.parse(log.snapshot_data)
            } catch {
              parsedSnapshot = []
            }

            const fisNoFromSnapshot =
              Array.isArray(parsedSnapshot) && parsedSnapshot[0]?.fisNo
                ? parsedSnapshot[0].fisNo
                : null
            const fisBadgeText = fisNoFromSnapshot || `FİŞ #${String(log.id).padStart(4, '0')}`
            const cleanIslemTuru = String(log.islem_turu || 'Kadro Güncelleme').replace(
              /^\[FIS-[^\]]+\]\s*/i,
              ''
            )

            return (
              <div
                key={log.id}
                className="px-3.5 py-2.5 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 hover:bg-white dark:hover:bg-slate-900 transition-all flex flex-col lg:flex-row lg:items-center justify-between gap-2 text-xs"
              >
                <div className="flex items-center gap-2 flex-wrap min-w-0">
                  <span className="font-mono font-black text-[11px] text-amber-800 dark:text-amber-300 bg-amber-100 dark:bg-amber-950/80 px-2 py-0.5 rounded-md border border-amber-300 dark:border-amber-800 shrink-0">
                    {fisBadgeText}
                  </span>

                  <span className="font-mono font-bold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950 px-2 py-0.5 rounded-md border border-blue-200 dark:border-blue-900 shrink-0">
                    {log.dosya_no}
                  </span>

                  <span className="font-bold text-slate-800 dark:text-slate-200 truncate max-w-xs">
                    {log.is_tanimi}
                  </span>

                  <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 shrink-0">
                    {log.komisyon_turu}
                  </span>

                  <span className="text-slate-500 dark:text-slate-400 shrink-0">
                    {cleanIslemTuru}
                    {Array.isArray(parsedSnapshot) && parsedSnapshot.length > 0
                      ? ` · ${parsedSnapshot.length} kişi`
                      : ''}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                  <span className="font-mono text-[11px] text-slate-400 mr-1">
                    {new Date(log.created_at).toLocaleString('tr-TR')}
                  </span>

                  {onRestoreFis && Array.isArray(parsedSnapshot) && parsedSnapshot.length > 0 && (
                    <button
                      type="button"
                      disabled={isBulkApplying}
                      onClick={() => onRestoreFis(log.id, 'single')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 transition-colors cursor-pointer disabled:opacity-50"
                      title="Bu fişteki komisyon üyelerini ilgili dosyaya geri yükle"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Geri Yükle</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() =>
                      onOpenDosyaDetail(log.temin_dosya_id, log.dosya_no, log.is_tanimi)
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 transition-colors cursor-pointer"
                  >
                    <span>Aç</span>
                    <ExternalLink className="w-3 h-3" />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
