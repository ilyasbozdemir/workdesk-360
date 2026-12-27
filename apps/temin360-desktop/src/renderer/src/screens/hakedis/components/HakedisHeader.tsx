import React from 'react'
import { Hammer, Printer } from 'lucide-react'

interface HakedisHeaderProps {
  hakedisNo: number
  onHakedisNoChange: (no: number) => void
  onPrintA4: () => void
}

export function HakedisHeader({
  hakedisNo,
  onHakedisNoChange,
  onPrintA4
}: HakedisHeaderProps): React.JSX.Element {
  return (
    <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 border border-slate-800 rounded-2xl p-6 text-white shadow-xl relative overflow-hidden">
      <div className="absolute top-0 right-0 p-8 opacity-10 pointer-events-none">
        <Hammer size={180} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 relative z-10">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
              Hakediş.org &amp; Kamu Standardı
            </span>
            <span className="text-xs text-slate-400">• 4734 &amp; 5018 Sayılı Kanunlar</span>
          </div>
          <h1 className="text-2xl font-black tracking-tight text-white flex items-center gap-2.5">
            <Hammer className="text-emerald-400" size={24} />
            Kamu Hakediş Masası &amp; Yeşil Defter Cetveli
          </h1>
          <p className="text-xs text-slate-300 max-w-2xl">
            İmalat metrajları, fiyat farkı hesabı, yasal kesintiler ve dizi pusulası ile resmî
            hakediş tahakkuku.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 bg-white/10 backdrop-blur-md px-3 py-1.5 rounded-xl border border-white/10">
            <span className="text-xs font-semibold text-slate-300">Hakediş No:</span>
            <select
              value={hakedisNo}
              onChange={(e) => onHakedisNoChange(parseInt(e.target.value, 10))}
              className="bg-slate-800 text-white font-bold text-xs rounded px-2 py-1 border border-slate-700"
            >
              <option value={1}>1. Hakediş</option>
              <option value={2}>2. Hakediş</option>
              <option value={3}>3. Hakediş</option>
              <option value={4}>4. Hakediş</option>
              <option value={5}>5. Hakediş (Kesin Hakediş)</option>
            </select>
          </div>

          <button
            onClick={onPrintA4}
            className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold flex items-center gap-2 transition-all border border-white/10 cursor-pointer"
          >
            <Printer size={15} />
            <span>Yazdır (A4)</span>
          </button>
        </div>
      </div>
    </div>
  )
}
