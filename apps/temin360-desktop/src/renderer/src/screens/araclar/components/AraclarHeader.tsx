import React from 'react'
import { Scale } from 'lucide-react'

interface AraclarHeaderProps {
  totalToolsCount: number
}

export function AraclarHeader({ totalToolsCount }: AraclarHeaderProps): React.JSX.Element {
  return (
    <div className="p-5 md:p-6 bg-linear-to-r from-blue-900 via-indigo-900 to-slate-900 text-white rounded-3xl shadow-lg border border-blue-800/40 flex flex-col md:flex-row md:items-center justify-between gap-4">
      <div className="flex items-center gap-3.5">
        <div className="w-12 h-12 rounded-2xl bg-blue-500/20 border border-blue-400/30 flex items-center justify-center text-blue-300 shadow-inner shrink-0">
          <Scale className="w-6 h-6" />
        </div>
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-lg md:text-xl font-black tracking-tight text-white">
              İhale, Belge &amp; Hesaplama Araçları
            </h1>
            <span className="text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
              4734, 2886 &amp; Ofis Araçları
            </span>
          </div>
          <p className="text-xs text-blue-200/80 mt-1">
            Decimal.js hassas finans süiti, Word/PDF dönüştürücüler, mevzuat limitleri, vergi ve
            formül motoru
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <span className="text-xs px-3 py-1.5 rounded-xl border font-bold bg-white/10 text-white border-white/20">
          {totalToolsCount} Entegre Araç
        </span>
      </div>
    </div>
  )
}
