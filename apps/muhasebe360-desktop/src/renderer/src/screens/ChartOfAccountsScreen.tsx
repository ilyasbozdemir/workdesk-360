import React, { useEffect, useState } from 'react'
import { Plus, Search, BookOpen } from 'lucide-react'
import type { HesapPlaniItem, HesapTuru, PlanTipi } from '../../../shared/types'

interface Props {
  planTipi: PlanTipi
}

const TUR_LABELS: Record<HesapTuru, string> = {
  aktif: 'Aktif',
  pasif: 'Pasif',
  ozkaynak: 'Özkaynak',
  gelir: 'Gelir',
  gider: 'Gider',
  butce: 'Bütçe',
  nazim: 'Nazım'
}

export const ChartOfAccountsScreen: React.FC<Props> = ({ planTipi }) => {
  const [accounts, setAccounts] = useState<HesapPlaniItem[]>([])
  const [search, setSearch] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [kod, setKod] = useState('')
  const [ad, setAd] = useState('')
  const [tur, setTur] = useState<HesapTuru>('gider')
  const [error, setError] = useState<string | null>(null)

  const load = async () => {
    const res = await window.muhasebeApi.listAccounts(planTipi, search)
    setAccounts(res)
  }

  useEffect(() => {
    load()
  }, [planTipi, search])

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    try {
      await window.muhasebeApi.createAccount({
        kod,
        ad,
        tur,
        plan_tipi: planTipi
      })
      setKod('')
      setAd('')
      setShowForm(false)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Hesap eklenemedi.')
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white">Hesap Planı</h1>
          <p className="text-xs text-slate-400 mt-1">
            {planTipi === 'kamu'
              ? 'Genel Yönetim / Mahalli İdareler Hesap Planı'
              : 'Özel Sektör Tekdüzen Hesap Planı (THP)'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Kod veya hesap adı ara..."
              className="rounded-xl border border-slate-700 bg-slate-900 pl-8 pr-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <button
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
          >
            <Plus size={14} /> Hesap Ekle
          </button>
        </div>
      </div>

      {showForm && (
        <form
          onSubmit={handleCreate}
          className="rounded-2xl border border-emerald-500/30 bg-slate-900/90 p-4 space-y-3"
        >
          <div className="text-xs font-semibold text-emerald-300">Yeni Hesap Kodu Tanımla</div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <input
              value={kod}
              onChange={(e) => setKod(e.target.value)}
              placeholder="Örn: 630.03.02.01"
              required
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white font-mono focus:border-emerald-500 focus:outline-none"
            />
            <input
              value={ad}
              onChange={(e) => setAd(e.target.value)}
              placeholder="Hesap adı"
              required
              className="sm:col-span-2 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
            />
            <select
              value={tur}
              onChange={(e) => setTur(e.target.value as HesapTuru)}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
            >
              {Object.entries(TUR_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          {error && <div className="text-xs text-rose-400">{error}</div>}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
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

      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-950/60 text-slate-400">
              <tr>
                <th className="px-4 py-2.5 font-medium">Hesap Kodu</th>
                <th className="px-4 py-2.5 font-medium">Hesap Adı</th>
                <th className="px-4 py-2.5 font-medium">Tür</th>
                <th className="px-4 py-2.5 font-medium">Seviye</th>
                <th className="px-4 py-2.5 font-medium">Kayıt Tipi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {accounts.map((a) => (
                <tr key={a.id} className="hover:bg-slate-800/40">
                  <td className="px-4 py-2.5 font-mono text-emerald-300 font-semibold">
                    <span style={{ paddingLeft: `${(a.seviye - 1) * 14}px` }}>{a.kod}</span>
                  </td>
                  <td className="px-4 py-2.5 text-slate-100">
                    <span style={{ paddingLeft: `${(a.seviye - 1) * 10}px` }}>{a.ad}</span>
                  </td>
                  <td className="px-4 py-2.5">
                    <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[10px] font-medium text-slate-300">
                      {TUR_LABELS[a.tur]}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-slate-400">{a.seviye}</td>
                  <td className="px-4 py-2.5 text-slate-400">
                    {a.alt_hesap_mi ? 'Detay (İşlem Görür)' : 'Ana Grup'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {accounts.length === 0 && (
          <div className="flex flex-col items-center justify-center py-10 text-slate-500 text-xs">
            <BookOpen size={22} className="mb-2 opacity-60" />
            Aramanızla eşleşen hesap kodu bulunamadı.
          </div>
        )}
      </div>
    </div>
  )
}
