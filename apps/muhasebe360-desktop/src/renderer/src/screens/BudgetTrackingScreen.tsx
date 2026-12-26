import React, { useEffect, useState } from 'react'
import { Coins, Plus, TrendingUp, AlertCircle } from 'lucide-react'
import { formatKurus, tlToKurus, type ButceTertip } from '../../../shared/types'

export const BudgetTrackingScreen: React.FC = () => {
  const [items, setItems] = useState<ButceTertip[]>([])
  const [showForm, setShowForm] = useState(false)
  const [kurumsal, setKurumsal] = useState('46.01.00.01')
  const [fonksiyonel, setFonksiyonel] = useState('01.3.9.00')
  const [finansman, setFinansman] = useState('5')
  const [ekonomik, setEkonomik] = useState('')
  const [aciklama, setAciklama] = useState('')
  const [odenek, setOdenek] = useState('')
  const [error, setError] = useState<string | null>(null)

  const load = async () => {
    const res = await window.muhasebeApi.listBudgetItems()
    setItems(res)
  }

  useEffect(() => {
    load()
  }, [])

  const totals = items.reduce(
    (acc, item) => {
      acc.odenek += item.baslangic_odenek_kurus
      acc.harcanan += item.harcanan_kurus
      acc.bloke += item.bloke_kurus
      return acc
    },
    { odenek: 0, harcanan: 0, bloke: 0 }
  )
  const serbest = Math.max(0, totals.odenek - totals.harcanan - totals.bloke)

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    try {
      await window.muhasebeApi.createBudgetItem({
        yil: 2026,
        kurumsal_kod: kurumsal,
        fonksiyonel_kod: fonksiyonel,
        finansman_kod: finansman,
        ekonomik_kod: ekonomik,
        aciklama,
        baslangic_odenek_kurus: tlToKurus(odenek)
      })
      setEkonomik('')
      setAciklama('')
      setOdenek('')
      setShowForm(false)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Bütçe tertibi eklenemedi.')
    }
  }

  return (
    <div className="space-y-5">
      <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <Coins size={22} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Analitik Bütçe &amp; Ödenek Masası
              </h2>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                5018 Tertip
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Kurumsal, fonksiyonel, finansman ve ekonomik kodlar bazında ödenek, harcanan ve bloke takibi.
            </p>
          </div>
        </div>

        <button
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
        >
          <Plus size={14} /> Yeni Tertip Ekle
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="text-[11px] font-semibold text-slate-500">Başlangıç Ödenek</div>
          <div className="text-lg font-black text-slate-900 dark:text-white mt-1">
            {formatKurus(totals.odenek)}
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="text-[11px] font-semibold text-slate-500">Gerçekleşen Harcama</div>
          <div className="text-lg font-black text-blue-600 dark:text-blue-400 mt-1">
            {formatKurus(totals.harcanan)}
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="text-[11px] font-semibold text-slate-500">Bloke / Taahhüt</div>
          <div className="text-lg font-black text-amber-600 dark:text-amber-400 mt-1">
            {formatKurus(totals.bloke)}
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
            <TrendingUp size={12} className="text-emerald-500" /> Serbest Kalan
          </div>
          <div className="text-lg font-black text-emerald-600 dark:text-emerald-400 mt-1">
            {formatKurus(serbest)}
          </div>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-600 dark:text-rose-300">
          <AlertCircle size={14} /> {error}
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleCreate}
          className="rounded-2xl bg-white dark:bg-slate-900 border border-emerald-500/30 p-4 space-y-3"
        >
          <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
            Yeni Analitik Bütçe Tertibi
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-6 gap-2.5">
            <input
              value={kurumsal}
              onChange={(e) => setKurumsal(e.target.value)}
              placeholder="Kurumsal"
              required
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-xs font-mono"
            />
            <input
              value={fonksiyonel}
              onChange={(e) => setFonksiyonel(e.target.value)}
              placeholder="Fonksiyonel"
              required
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-xs font-mono"
            />
            <input
              value={finansman}
              onChange={(e) => setFinansman(e.target.value)}
              placeholder="Finansman"
              required
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-xs font-mono"
            />
            <input
              value={ekonomik}
              onChange={(e) => setEkonomik(e.target.value)}
              placeholder="Ekonomik (03.2.1.01)"
              required
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-xs font-mono"
            />
            <input
              value={aciklama}
              onChange={(e) => setAciklama(e.target.value)}
              placeholder="Tertip açıklaması"
              required
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-xs"
            />
            <input
              value={odenek}
              onChange={(e) => setOdenek(e.target.value)}
              placeholder="Ödenek (TL)"
              required
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-xs font-mono text-right"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs"
            >
              Vazgeç
            </button>
            <button
              type="submit"
              className="rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
            >
              Kaydet
            </button>
          </div>
        </form>
      )}

      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3 font-semibold">Tertip Kodu</th>
                <th className="px-4 py-3 font-semibold">Açıklama</th>
                <th className="px-4 py-3 font-semibold text-right">Ödenek</th>
                <th className="px-4 py-3 font-semibold text-right">Harcanan</th>
                <th className="px-4 py-3 font-semibold text-right">Bloke</th>
                <th className="px-4 py-3 font-semibold text-right">Serbest</th>
                <th className="px-4 py-3 font-semibold text-right">Kullanım</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {items.map((item) => {
                const free = Math.max(
                  0,
                  item.baslangic_odenek_kurus - item.harcanan_kurus - item.bloke_kurus
                )
                const pct =
                  item.baslangic_odenek_kurus > 0
                    ? Math.round(
                        ((item.harcanan_kurus + item.bloke_kurus) / item.baslangic_odenek_kurus) *
                          100
                      )
                    : 0
                return (
                  <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-mono text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                      {item.kurumsal_kod}.{item.fonksiyonel_kod}.{item.finansman_kod}.
                      {item.ekonomik_kod}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-800 dark:text-slate-200">
                      {item.aciklama}
                    </td>
                    <td className="px-4 py-3 text-right font-mono">
                      {formatKurus(item.baslangic_odenek_kurus)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-blue-600 dark:text-blue-400">
                      {formatKurus(item.harcanan_kurus)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-amber-600 dark:text-amber-400">
                      {formatKurus(item.bloke_kurus)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                      {formatKurus(free)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                        %{pct}
                      </span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
