import React from 'react'
import { ShieldAlert } from 'lucide-react'

interface BildirimStatsProps {
  total: number
  active: number
  critical: number
  closed: number
}

export const BildirimStats: React.FC<BildirimStatsProps> = ({
  total,
  active,
  critical,
  closed
}) => (
  <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
      <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
        Toplam Kayıt (Geçmiş Dahil)
      </div>
      <div className="text-2xl font-black text-slate-900 dark:text-white mt-1">{total}</div>
    </div>
    <div className="rounded-2xl border border-blue-200 dark:border-blue-900/50 bg-blue-50/40 dark:bg-blue-950/20 p-4">
      <div className="text-[11px] font-bold text-blue-700 dark:text-blue-400">
        Açık / Okunmamış
      </div>
      <div className="text-2xl font-black text-blue-700 dark:text-blue-400 mt-1">{active}</div>
    </div>
    <div className="rounded-2xl border border-rose-200 dark:border-rose-900/50 bg-rose-50/40 dark:bg-rose-950/20 p-4">
      <div className="text-[11px] font-bold text-rose-700 dark:text-rose-400 inline-flex items-center gap-1">
        <ShieldAlert className="w-3.5 h-3.5" />
        Kritik &amp; Uyarı
      </div>
      <div className="text-2xl font-black text-rose-700 dark:text-rose-400 mt-1">{critical}</div>
    </div>
    <div className="rounded-2xl border border-emerald-200 dark:border-emerald-900/50 bg-emerald-50/40 dark:bg-emerald-950/20 p-4">
      <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
        Kapattıklarım / Okunan
      </div>
      <div className="text-2xl font-black text-emerald-700 dark:text-emerald-400 mt-1">
        {closed}
      </div>
    </div>
  </section>
)
