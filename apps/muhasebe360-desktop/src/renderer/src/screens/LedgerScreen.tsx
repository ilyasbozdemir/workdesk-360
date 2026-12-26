import React, { useEffect, useState } from 'react'
import {
  formatKurus,
  type HesapPlaniItem,
  type KebirSummary,
  type PlanTipi
} from '../../../shared/types'

interface Props {
  planTipi: PlanTipi
}

export const LedgerScreen: React.FC<Props> = ({ planTipi }) => {
  const [accounts, setAccounts] = useState<HesapPlaniItem[]>([])
  const [selectedCode, setSelectedCode] = useState('')
  const [ledger, setLedger] = useState<KebirSummary | null>(null)

  useEffect(() => {
    window.muhasebeApi.listAccounts(planTipi).then((list) => {
      setAccounts(list)
      if (list.length > 0) {
        const defaultCode = list.find((a) => a.alt_hesap_mi === 1)?.kod ?? list[0].kod
        setSelectedCode(defaultCode)
      }
    })
  }, [planTipi])

  useEffect(() => {
    if (!selectedCode) return
    window.muhasebeApi.getLedger(planTipi, selectedCode).then(setLedger)
  }, [planTipi, selectedCode])

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white">Defter-i Kebir (Büyük Defter)</h1>
          <p className="text-xs text-slate-400 mt-1">
            Seçilen hesap kodunun kesinleşmiş borç / alacak hareketleri ve yürüyen bakiyesi
          </p>
        </div>

        <select
          value={selectedCode}
          onChange={(e) => setSelectedCode(e.target.value)}
          className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white min-w-[260px] focus:border-emerald-500 focus:outline-none"
        >
          {accounts.map((a) => (
            <option key={a.id} value={a.kod}>
              {a.kod} — {a.ad}
            </option>
          ))}
        </select>
      </div>

      {ledger && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-5 py-3.5">
            <div>
              <span className="font-mono text-sm font-bold text-emerald-300">
                {ledger.hesap?.kod ?? selectedCode}
              </span>
              <span className="ml-2 text-sm text-white">{ledger.hesap?.ad ?? ''}</span>
            </div>
            <div className="flex items-center gap-4 text-xs font-mono">
              <span className="text-emerald-300">
                Borç: {formatKurus(ledger.toplam_borc_kurus)}
              </span>
              <span className="text-sky-300">
                Alacak: {formatKurus(ledger.toplam_alacak_kurus)}
              </span>
              <span className="text-white font-semibold">
                Bakiye: {formatKurus(ledger.kapanis_bakiye_kurus)}
              </span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950/60 text-slate-400">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Tarih</th>
                  <th className="px-4 py-2.5 font-medium">Yevmiye No</th>
                  <th className="px-4 py-2.5 font-medium">Açıklama</th>
                  <th className="px-4 py-2.5 font-medium text-right">Borç</th>
                  <th className="px-4 py-2.5 font-medium text-right">Alacak</th>
                  <th className="px-4 py-2.5 font-medium text-right">Yürüyen Bakiye</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {ledger.hareketler.map((h) => (
                  <tr key={h.satir_id} className="hover:bg-slate-800/40">
                    <td className="px-4 py-2.5 text-slate-400">{h.tarih}</td>
                    <td className="px-4 py-2.5 font-mono text-slate-200">{h.yevmiye_no}</td>
                    <td className="px-4 py-2.5 text-slate-200">
                      {h.satir_aciklama || h.fis_aciklama}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-emerald-300">
                      {h.borc_kurus > 0 ? formatKurus(h.borc_kurus) : ''}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-sky-300">
                      {h.alacak_kurus > 0 ? formatKurus(h.alacak_kurus) : ''}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-white font-semibold">
                      {formatKurus(h.yuruyen_bakiye_kurus)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {ledger.hareketler.length === 0 && (
            <div className="py-10 text-center text-xs text-slate-500">
              Bu hesapta henüz kesinleşmiş hareket bulunmuyor.
            </div>
          )}
        </div>
      )}
    </div>
  )
}
