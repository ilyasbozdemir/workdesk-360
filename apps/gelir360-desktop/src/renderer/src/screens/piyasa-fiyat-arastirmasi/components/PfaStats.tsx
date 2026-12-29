import React from 'react'
import { CheckCircle2, AlertTriangle, Clock, Building2 } from 'lucide-react'
import type { PfaStatsData } from '../index.utils'

interface PfaStatsProps {
  stats: PfaStatsData
}

export function PfaStats({ stats }: PfaStatsProps): React.JSX.Element {
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      <div className="p-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col justify-between">
        <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-1">
          <span className="text-[11px] font-bold uppercase tracking-wider">İncelenen Dosya</span>
          <Building2 className="w-4 h-4 text-blue-500" />
        </div>
        <div className="text-2xl font-black text-slate-900 dark:text-white">
          {stats.totalDosya}
        </div>
        <span className="text-[10px] text-slate-400 mt-1">Doğrudan temin kaydı</span>
      </div>

      <div className="p-4 rounded-3xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-900/50 shadow-xs flex flex-col justify-between">
        <div className="flex items-center justify-between text-emerald-700 dark:text-emerald-400 mb-1">
          <span className="text-[11px] font-black uppercase tracking-wider">
            ≥3 Teklif (Yeterli Havuz)
          </span>
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
        </div>
        <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400">
          {stats.yeterliTeklif}
        </div>
        <span className="text-[10px] text-emerald-600 font-semibold mt-1">
          %{stats.totalDosya > 0 ? Math.round((stats.yeterliTeklif / stats.totalDosya) * 100) : 0}{' '}
          Asgari Teklif Havuzu Sağlandı (≥ 3 Kayıt)
        </span>
      </div>

      <div className="p-4 rounded-3xl bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-900/50 shadow-xs flex flex-col justify-between">
        <div className="flex items-center justify-between text-amber-700 dark:text-amber-400 mb-1">
          <span className="text-[11px] font-black uppercase tracking-wider">
            1-2 Teklif (Ek Önerilir)
          </span>
          <AlertTriangle className="w-4 h-4 text-amber-600" />
        </div>
        <div className="text-2xl font-black text-amber-600 dark:text-amber-400">
          {stats.eksikTeklif}
        </div>
        <span className="text-[10px] text-amber-600 font-semibold mt-1">
          Yeterli rekabet/havuz için ek teklif önerilir
        </span>
      </div>

      <div className="p-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col justify-between">
        <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-1">
          <span className="text-[11px] font-bold uppercase tracking-wider">Teklif Kaydı Yok</span>
          <Clock className="w-4 h-4 text-slate-400" />
        </div>
        <div className="text-2xl font-black text-slate-700 dark:text-slate-300">
          {stats.teklifBekleyen}
        </div>
        <span className="text-[10px] text-slate-400 mt-1">Piyasa araştırması aşamasında</span>
      </div>
    </div>
  )
}
