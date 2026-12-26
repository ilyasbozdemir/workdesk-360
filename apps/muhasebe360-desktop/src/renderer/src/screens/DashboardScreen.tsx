import React, { useEffect, useState } from 'react'
import {
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  FileText,
  Layers,
  Coins,
  ShieldCheck,
  TrendingUp,
  Scale,
  BookOpen
} from 'lucide-react'
import { formatKurus, type DashboardSummary, type PlanTipi } from '../../../shared/types'

export type NavTabKey =
  | 'dashboard'
  | 'budget-tracking'
  | 'tax-deductions'
  | 'mif-drafts'
  | 'oeb-drafts'
  | 'guarantees-escrow'
  | 'journal'
  | 'accounts'
  | 'ledger'
  | 'trial-balance'
  | 'settings'

interface Props {
  planTipi: PlanTipi
  onNavigate: (tab: NavTabKey) => void
}

export const DashboardScreen: React.FC<Props> = ({ planTipi, onNavigate }) => {
  const [summary, setSummary] = useState<DashboardSummary | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    setLoading(true)
    window.muhasebeApi
      .getDashboard(planTipi)
      .then((res) => {
        if (active) setSummary(res)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [planTipi])

  if (loading || !summary) {
    return (
      <div className="flex h-64 items-center justify-center text-sm text-slate-400">
        Mali göstergeler yükleniyor...
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-black text-slate-900 dark:text-white tracking-tight">
            Mali Hizmetler &amp; Muhasebe Dashboard
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {planTipi === 'kamu'
              ? '5018 Sayılı Kanun • Kamu Muhasebesi (BKMYBS) çift kayıtlı özet paneli'
              : 'Özel Sektör • Tekdüzen Hesap Planı (THP) çift kayıtlı özet paneli'}
          </p>
        </div>

        <div
          className={`flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold ${
            summary.dengeli_mi
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
              : 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300'
          }`}
        >
          {summary.dengeli_mi ? <CheckCircle2 size={15} /> : <AlertTriangle size={15} />}
          <span>{summary.dengeli_mi ? 'Defter Dengede (Borç = Alacak)' : 'Denge Kontrolü Gerekli'}</span>
        </div>
      </div>

      {/* 4 Önemli Mali Metrik Kartı (Temin 360 FinanceDashboard düzeni) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
              <span>5018 Serbest Ödenek</span>
              <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                <Coins size={16} />
              </div>
            </div>
            <div className="text-2xl font-black text-slate-900 dark:text-slate-100 mt-2 font-mono">
              {formatKurus(summary.toplam_serbest_kurus)}
            </div>
            <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium mt-1 flex items-center gap-1">
              <TrendingUp size={12} /> Bütçe Harcanabilir Limit
            </div>
          </div>
          <button
            onClick={() => onNavigate('budget-tracking')}
            className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-semibold text-blue-600 hover:text-blue-700 dark:text-blue-400"
          >
            <span>Bütçe Tertipleri Masası</span>
            <ArrowRight size={13} />
          </button>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
              <span>Aktif Teminat &amp; Emanet</span>
              <div className="w-8 h-8 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                <ShieldCheck size={16} />
              </div>
            </div>
            <div className="text-2xl font-black text-slate-900 dark:text-slate-100 mt-2 font-mono">
              {formatKurus(summary.toplam_teminat_kurus)}
            </div>
            <div className="text-[11px] text-slate-500 font-medium mt-1">
              330 / 333 Emanet ve Mektup Toplamı
            </div>
          </div>
          <button
            onClick={() => onNavigate('guarantees-escrow')}
            className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-semibold text-amber-600 hover:text-amber-700 dark:text-amber-400"
          >
            <span>Teminat &amp; Emanet Masası</span>
            <ArrowRight size={13} />
          </button>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
              <span>Yevmiye Borç / Alacak</span>
              <div className="w-8 h-8 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                <Scale size={16} />
              </div>
            </div>
            <div className="text-2xl font-black text-slate-900 dark:text-slate-100 mt-2 font-mono">
              {formatKurus(summary.toplam_borc_kurus)}
            </div>
            <div className="text-[11px] text-slate-500 font-medium mt-1">
              Kesin: {summary.kesinlesen_fis} • Taslak: {summary.taslak_fis} • İptal: {summary.iptal_fis}
            </div>
          </div>
          <button
            onClick={() => onNavigate('trial-balance')}
            className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-semibold text-emerald-600 hover:text-emerald-700 dark:text-emerald-400"
          >
            <span>Mizan Tablosunu Aç</span>
            <ArrowRight size={13} />
          </button>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
              <span>Aktif Hesap Kodu</span>
              <div className="w-8 h-8 rounded-lg bg-purple-500/10 text-purple-600 dark:text-purple-400 flex items-center justify-center">
                <BookOpen size={16} />
              </div>
            </div>
            <div className="text-2xl font-black text-slate-900 dark:text-slate-100 mt-2">
              {summary.hesap_sayisi}
            </div>
            <div className="text-[11px] text-slate-500 font-medium mt-1">
              {planTipi === 'kamu' ? 'Kamu Muhasebe Hesap Planı' : 'Özel Tekdüzen Hesap Planı'}
            </div>
          </div>
          <button
            onClick={() => onNavigate('accounts')}
            className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-semibold text-purple-600 hover:text-purple-700 dark:text-purple-400"
          >
            <span>Hesap Planı Ağacı</span>
            <ArrowRight size={13} />
          </button>
        </div>
      </div>

      {/* Son Yevmiye Fişleri */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 px-5 py-3.5">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <FileText size={16} className="text-emerald-500" />
            Son Yevmiye Fişleri (MİF / ÖEB / Mahsup)
          </div>
          <button
            onClick={() => onNavigate('journal')}
            className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
          >
            Tümünü yönet
          </button>
        </div>

        {summary.son_fisler.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <Layers size={28} className="text-slate-400 mb-2" />
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              Henüz yevmiye fişi bulunmuyor.
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Yevmiye Fişleri veya Vergi &amp; Kesintiler ekranından ilk çift kayıtlı fişinizi oluşturabilirsiniz.
            </p>
            <div className="mt-4 flex gap-2">
              <button
                onClick={() => onNavigate('tax-deductions')}
                className="rounded-xl bg-purple-600 px-4 py-2 text-xs font-semibold text-white hover:bg-purple-500"
              >
                Kesinti Hesapla &amp; Fiş Üret
              </button>
              <button
                onClick={() => onNavigate('journal')}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
              >
                Yeni Fiş Oluştur
              </button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Yevmiye No</th>
                  <th className="px-4 py-2.5 font-semibold">Tarih</th>
                  <th className="px-4 py-2.5 font-semibold">Tür</th>
                  <th className="px-4 py-2.5 font-semibold">Açıklama</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Borç</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Alacak</th>
                  <th className="px-4 py-2.5 font-semibold">Durum</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {summary.son_fisler.map((f) => (
                  <tr key={f.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-2.5 font-mono text-slate-800 dark:text-slate-200 font-semibold">
                      {f.yevmiye_no ?? `TASLAK-#${f.id}`}
                    </td>
                    <td className="px-4 py-2.5 text-slate-500">{f.tarih}</td>
                    <td className="px-4 py-2.5 uppercase text-[10px] font-bold text-slate-600 dark:text-slate-300">
                      {f.fis_turu}
                    </td>
                    <td className="px-4 py-2.5 text-slate-700 dark:text-slate-200 max-w-xs truncate">
                      {f.aciklama}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-emerald-600 dark:text-emerald-300 font-semibold">
                      {formatKurus(f.toplam_borc_kurus)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-sky-600 dark:text-sky-300 font-semibold">
                      {formatKurus(f.toplam_alacak_kurus)}
                    </td>
                    <td className="px-4 py-2.5">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          f.durum === 'kesinlesti'
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : f.durum === 'iptal'
                              ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                              : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                        }`}
                      >
                        {f.durum}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
