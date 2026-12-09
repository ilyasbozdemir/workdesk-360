import React from 'react'
import { History, Printer, Send } from 'lucide-react'
import type { DistributionRecord } from '../../../services/print/DistributionService'
import type { PrintJobRecord } from '../../../services/print/PrinterPreferenceService'

interface GecmisTabProps {
  jobHistory: PrintJobRecord[]
  distributions: DistributionRecord[]
}

export const GecmisTab: React.FC<GecmisTabProps> = ({ jobHistory, distributions }) => {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
        <div className="text-xs font-extrabold flex items-center gap-2">
          <Printer className="w-4 h-4 text-blue-500" />
          <span>Yazdırma Kuyruğu &amp; İşlem Geçmişi ({jobHistory.length})</span>
        </div>
        {jobHistory.length === 0 ? (
          <p className="text-xs text-slate-400 italic">Henüz yazdırma kaydı yok.</p>
        ) : (
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {jobHistory.map((j) => (
              <div
                key={j.jobId}
                className="p-2.5 rounded-xl border border-slate-100 dark:border-slate-800 text-xs flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="font-bold truncate">{j.belgeAdi}</div>
                  <div className="text-[11px] text-slate-500">
                    {j.yazici} · {j.nusha} nüsha ·{' '}
                    {new Date(j.islemZamani).toLocaleString('tr-TR')}
                    {j.reprintCount > 0 && ` · Tekrar: ${j.reprintCount}`}
                  </div>
                </div>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                    j.durum === 'spooler_submitted'
                      ? 'bg-emerald-50 text-emerald-700'
                      : j.durum === 'failed'
                        ? 'bg-rose-50 text-rose-700'
                        : 'bg-amber-50 text-amber-700'
                  }`}
                >
                  {j.durum === 'spooler_submitted'
                    ? 'Spooler’a İletildi'
                    : j.durum === 'failed'
                      ? 'Başarısız'
                      : 'Bekliyor'}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
        <div className="text-xs font-extrabold flex items-center gap-2">
          <Send className="w-4 h-4 text-indigo-500" />
          <span>Dağıtım &amp; Gönderim Geçmişi ({distributions.length})</span>
        </div>
        {distributions.length === 0 ? (
          <p className="text-xs text-slate-400 italic">Henüz dağıtım kaydı yok.</p>
        ) : (
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {distributions.map((d) => (
              <div
                key={d.id}
                className="p-2.5 rounded-xl border border-slate-100 dark:border-slate-800 text-xs flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="font-bold truncate">
                    {d.belgeAdi} → {d.aliciAdi}
                  </div>
                  <div className="text-[11px] text-slate-500 flex items-center gap-1">
                    <History className="w-3 h-3" />
                    <span>
                      {d.belgeAdedi} adet · {d.kanal} ·{' '}
                      {new Date(d.gonderimTarihi).toLocaleString('tr-TR')}
                    </span>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-bold shrink-0">
                  {d.durum}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
