import React, { useEffect, useState } from 'react'
import { CheckCircle2, AlertTriangle } from 'lucide-react'
import { formatKurus, type MizanSummary, type PlanTipi } from '../../../shared/types'

interface Props {
  planTipi: PlanTipi
}

export const TrialBalanceScreen: React.FC<Props> = ({ planTipi }) => {
  const [baslangic, setBaslangic] = useState('')
  const [bitis, setBitis] = useState('')
  const [mizan, setMizan] = useState<MizanSummary | null>(null)

  useEffect(() => {
    window.muhasebeApi
      .getTrialBalance(planTipi, baslangic || null, bitis || null)
      .then(setMizan)
  }, [planTipi, baslangic, bitis])

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white">Mizan</h1>
          <p className="text-xs text-slate-400 mt-1">
            Tüm hesapların toplam borç / alacak tutarları ve bakiyeleri
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={baslangic}
            onChange={(e) => setBaslangic(e.target.value)}
            className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white"
          />
          <span className="text-xs text-slate-500">—</span>
          <input
            type="date"
            value={bitis}
            onChange={(e) => setBitis(e.target.value)}
            className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white"
          />
          {mizan && (
            <div
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                mizan.dengeli_mi
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                  : 'border-amber-500/30 bg-amber-500/10 text-amber-300'
              }`}
            >
              {mizan.dengeli_mi ? <CheckCircle2 size={14} /> : <AlertTriangle size={14} />}
              {mizan.dengeli_mi ? 'Mizan Dengede' : 'Mizan Dengesiz'}
            </div>
          )}
        </div>
      </div>

      {mizan && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950/60 text-slate-400">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Hesap Kodu</th>
                  <th className="px-4 py-2.5 font-medium">Hesap Adı</th>
                  <th className="px-4 py-2.5 font-medium text-right">Borç Toplamı</th>
                  <th className="px-4 py-2.5 font-medium text-right">Alacak Toplamı</th>
                  <th className="px-4 py-2.5 font-medium text-right">Borç Bakiye</th>
                  <th className="px-4 py-2.5 font-medium text-right">Alacak Bakiye</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {mizan.rows.map((r) => (
                  <tr key={r.hesap_kodu} className="hover:bg-slate-800/40">
                    <td className="px-4 py-2.5 font-mono text-emerald-300 font-semibold">
                      {r.hesap_kodu}
                    </td>
                    <td className="px-4 py-2.5 text-slate-100">{r.hesap_adi}</td>
                    <td className="px-4 py-2.5 text-right font-mono text-emerald-300">
                      {formatKurus(r.toplam_borc_kurus)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-sky-300">
                      {formatKurus(r.toplam_alacak_kurus)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-white">
                      {r.borc_bakiye_kurus > 0 ? formatKurus(r.borc_bakiye_kurus) : '-'}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-white">
                      {r.alacak_bakiye_kurus > 0 ? formatKurus(r.alacak_bakiye_kurus) : '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-slate-950/70 border-t border-slate-700 font-semibold">
                <tr>
                  <td colSpan={2} className="px-4 py-3 text-right text-slate-300">
                    GENEL TOPLAM
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-emerald-300">
                    {formatKurus(mizan.genel_toplam_borc_kurus)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-sky-300">
                    {formatKurus(mizan.genel_toplam_alacak_kurus)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-white">
                    {formatKurus(mizan.genel_borc_bakiye_kurus)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-white">
                    {formatKurus(mizan.genel_alacak_bakiye_kurus)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          {mizan.rows.length === 0 && (
            <div className="py-10 text-center text-xs text-slate-500">
              Seçili aralıkta kesinleşmiş yevmiye kaydı bulunmuyor.
            </div>
          )}
        </div>
      )}
    </div>
  )
}
