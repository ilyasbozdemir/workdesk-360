import React from 'react'
import { Boxes, Plus, ShieldCheck } from 'lucide-react'
import { Button } from '../../../components/ui/Button'
import { ExcelActions } from '../../../components/ui/ExcelActions'

interface AmbarHeaderCardProps {
  filteredCount: number
  totalCount: number
  onOpenNewHareket: () => void
  onOpenNewAmbar: () => void
}

export function AmbarHeaderCard({
  filteredCount,
  totalCount,
  onOpenNewHareket,
  onOpenNewAmbar
}: AmbarHeaderCardProps): React.JSX.Element {
  return (
    <div className="sticky top-0 z-20 flex flex-col xl:flex-row xl:items-center justify-between gap-3 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 shadow-2xs">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <Boxes className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                Ambar &amp; Stok Yönetimi (TİF)
              </h1>
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-mono">
                {filteredCount} / {totalCount} Depo
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Depolar, anlık stok durumu, taşınır işlem fişleri (TİF) ve zimmet kayıtlarını tek
              merkezden yönetin
            </p>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 justify-end shrink-0">
        <ExcelActions tableName="TANIM_Ambar" title="Ambarlar" uniqueCol="id" />
        <Button
          onClick={onOpenNewHareket}
          variant="outline"
          className="h-8 gap-1.5 border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/20 px-3 text-xs font-semibold rounded-xl"
        >
          <ShieldCheck className="w-3.5 h-3.5 text-indigo-600" /> Stok Hareketi / Zimmet
        </Button>
        <Button
          onClick={onOpenNewAmbar}
          className="h-8 gap-1.5 bg-blue-600 hover:bg-blue-700 text-white shadow-xs px-3 text-xs font-semibold rounded-xl"
        >
          <Plus className="w-3.5 h-3.5" /> Yeni Ambar Deposu
        </Button>
      </div>
    </div>
  )
}
