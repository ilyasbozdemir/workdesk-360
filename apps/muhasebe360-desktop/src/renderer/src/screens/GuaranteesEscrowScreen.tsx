import React, { useEffect, useState } from 'react'
import { ShieldCheck, Plus, CheckCircle2, RotateCcw } from 'lucide-react'
import {
  formatKurus,
  tlToKurus,
  type EmanetTeminat,
  type TeminatDurumu,
  type TeminatTuru
} from '../../../shared/types'

export const GuaranteesEscrowScreen: React.FC = () => {
  const [items, setItems] = useState<EmanetTeminat[]>([])
  const [filterDurum, setFilterDurum] = useState<TeminatDurumu | 'all'>('all')
  const [showForm, setShowForm] = useState(false)
  const [tur, setTur] = useState<TeminatTuru>('kesin')
  const [mektupNo, setMektupNo] = useState('')
  const [dosyaNo, setDosyaNo] = useState('')
  const [unvan, setUnvan] = useState('')
  const [banka, setBanka] = useState('')
  const [tutar, setTutar] = useState('')
  const [vade, setVade] = useState('2027-12-31')

  const load = async () => {
    const res = await window.muhasebeApi.listGuarantees(filterDurum)
    setItems(res)
  }

  useEffect(() => {
    load()
  }, [filterDurum])

  const aktifToplam = items
    .filter((i) => i.durum === 'aktif')
    .reduce((acc, i) => acc + i.tutar_kurus, 0)

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    await window.muhasebeApi.createGuarantee({
      tur,
      mektup_no: mektupNo,
      dosya_no: dosyaNo,
      istekli_unvan: unvan,
      banka_adi: banka,
      tutar_kurus: tlToKurus(tutar),
      vade_tarihi: vade
    })
    setMektupNo('')
    setDosyaNo('')
    setUnvan('')
    setBanka('')
    setTutar('')
    setShowForm(false)
    await load()
  }

  const handleStatus = async (id: number, durum: TeminatDurumu) => {
    await window.muhasebeApi.updateGuaranteeStatus(id, durum)
    await load()
  }

  return (
    <div className="space-y-5">
      <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <ShieldCheck size={22} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Teminat Mektupları ve Emanetler Masası
              </h2>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                330 / 333 Emanet
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Geçici/kesin teminat mektupları, banka teyit bilgileri ve 333 emanet hesap takibi.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="px-3 py-1.5 rounded-xl bg-amber-500/10 text-amber-700 dark:text-amber-300 text-xs font-semibold">
            Aktif Toplam: <span className="font-bold font-mono">{formatKurus(aktifToplam)}</span>
          </div>
          <select
            value={filterDurum}
            onChange={(e) => setFilterDurum(e.target.value as TeminatDurumu | 'all')}
            className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-xs"
          >
            <option value="all">Tümü</option>
            <option value="aktif">Aktif</option>
            <option value="iade_edildi">İade Edildi</option>
            <option value="gelir_kaydedildi">Gelir Kaydedildi</option>
          </select>
          <button
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
          >
            <Plus size={14} /> Kayıt Ekle
          </button>
        </div>
      </div>

      {showForm && (
        <form
          onSubmit={handleCreate}
          className="rounded-2xl bg-white dark:bg-slate-900 border border-amber-500/30 p-4 space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
            <select
              value={tur}
              onChange={(e) => setTur(e.target.value as TeminatTuru)}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-xs"
            >
              <option value="gecici">Geçici Teminat</option>
              <option value="kesin">Kesin Teminat</option>
              <option value="ek_kesin">Ek Kesin Teminat</option>
              <option value="emanet">333 Emanet</option>
            </select>
            <input
              value={mektupNo}
              onChange={(e) => setMektupNo(e.target.value)}
              placeholder="Mektup / Ref No"
              required
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-xs font-mono"
            />
            <input
              value={dosyaNo}
              onChange={(e) => setDosyaNo(e.target.value)}
              placeholder="Dosya No (2026/DT-018)"
              required
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-xs font-mono"
            />
            <input
              value={banka}
              onChange={(e) => setBanka(e.target.value)}
              placeholder="Banka Adı"
              required
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-xs"
            />
            <input
              value={unvan}
              onChange={(e) => setUnvan(e.target.value)}
              placeholder="İstekli / Yüklenici Unvanı"
              required
              className="sm:col-span-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-xs"
            />
            <input
              value={tutar}
              onChange={(e) => setTutar(e.target.value)}
              placeholder="Tutar (TL)"
              required
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-xs font-mono text-right"
            />
            <input
              type="date"
              value={vade}
              onChange={(e) => setVade(e.target.value)}
              required
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-xs"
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
                <th className="px-4 py-3 font-semibold">Mektup No</th>
                <th className="px-4 py-3 font-semibold">Dosya No</th>
                <th className="px-4 py-3 font-semibold">İstekli / Yüklenici</th>
                <th className="px-4 py-3 font-semibold">Banka</th>
                <th className="px-4 py-3 font-semibold">Vade</th>
                <th className="px-4 py-3 font-semibold text-right">Tutar</th>
                <th className="px-4 py-3 font-semibold">Durum</th>
                <th className="px-4 py-3 font-semibold text-right">İşlem</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {items.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-3 font-mono font-semibold text-slate-900 dark:text-slate-100">
                    {item.mektup_no}
                  </td>
                  <td className="px-4 py-3 font-mono text-slate-500">{item.dosya_no}</td>
                  <td className="px-4 py-3 font-medium text-slate-800 dark:text-slate-200">
                    {item.istekli_unvan}
                  </td>
                  <td className="px-4 py-3 text-slate-500">{item.banka_adi}</td>
                  <td className="px-4 py-3 text-slate-500">{item.vade_tarihi}</td>
                  <td className="px-4 py-3 text-right font-mono font-bold text-amber-600 dark:text-amber-400">
                    {formatKurus(item.tutar_kurus)}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        item.durum === 'aktif'
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {item.durum}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    {item.durum === 'aktif' ? (
                      <button
                        onClick={() => handleStatus(item.id, 'iade_edildi')}
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 px-2.5 py-1 text-[11px] font-semibold hover:bg-emerald-500/15 hover:text-emerald-600"
                      >
                        <CheckCircle2 size={12} /> İade Et
                      </button>
                    ) : (
                      <button
                        onClick={() => handleStatus(item.id, 'aktif')}
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 px-2.5 py-1 text-[11px] font-semibold hover:text-amber-500"
                      >
                        <RotateCcw size={12} /> Aktifleştir
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
