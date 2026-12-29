import React from 'react'
import { useNavigate } from '@tanstack/react-router'
import {
  AlertTriangle,
  BarChart3,
  Building2,
  FileWarning,
  Repeat,
  ShieldAlert,
  TrendingUp
} from 'lucide-react'
import { APP_ROUTES } from '../../../constants/routeConstants'
import { useTabStore } from '../../../store/tabStore'

export interface RecurringBidderRow {
  firma_id: number | null
  unvan: string
  vergi_no: string
  dosya_sayisi: number
  teklif_sayisi: number
  kazanma_sayisi: number
  yasaklilik_eksik_sayisi: number
  toplam_kazanilan_tutar: number
}

export interface ProcurementTypeSummaryRow {
  tur: string
  dosya_sayisi: number
  toplam_tutar: number
}

export interface LowCompetitionDossierRow {
  id: number
  temin_no?: string | number | null
  konu?: string | null
  istekli_sayisi: number
  teklif_veren_sayisi: number
  status?: string | null
  durum_asama_id?: number | null
}

export interface DenetimRaporData {
  recurringBidders: RecurringBidderRow[]
  typeBreakdown: ProcurementTypeSummaryRow[]
  lowCompetitionDossiers: LowCompetitionDossierRow[]
  totalMissingYasaklilikCount: number
  totalZeroSnapshotDossiers: number
}

interface DenetimRaporOzetSectionProps {
  report: DenetimRaporData
  totalDossiersCount: number
  onSelectDosya: (dosyaId: number) => void
}

const currencyFmt = new Intl.NumberFormat('tr-TR', {
  style: 'currency',
  currency: 'TRY',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
})

function formatAlimTuruLabel(raw: string): string {
  const lower = (raw || '').toLowerCase()
  if (lower.includes('hizmet')) return 'Hizmet Alımı'
  if (lower.includes('yapım') || lower.includes('yapim')) return 'Yapım İşi'
  if (lower.includes('danışman') || lower.includes('danisman')) return 'Danışmanlık'
  return 'Mal Alımı'
}

export const DenetimRaporOzetSection: React.FC<DenetimRaporOzetSectionProps> = ({
  report,
  totalDossiersCount,
  onSelectDosya
}) => {
  const navigate = useNavigate()
  const addTab = useTabStore((s) => s.addTab)

  const openRaporlar = () => {
    addTab(APP_ROUTES.RAPORLAR)
    navigate({ to: APP_ROUTES.RAPORLAR as any })
  }

  const repeatedOnly = report.recurringBidders.filter(
    (b) => b.dosya_sayisi >= 2 || b.kazanma_sayisi >= 2
  )
  const displayBidders =
    repeatedOnly.length > 0 ? repeatedOnly.slice(0, 8) : report.recurringBidders.slice(0, 8)

  const totalTypeAmount = report.typeBreakdown.reduce((acc, r) => acc + (r.toplam_tutar || 0), 0)

  const riskIndicators = [
    {
      label: 'Tekrar Eden İstekli',
      value: repeatedOnly.length,
      desc: '2+ dosyada yer alan veya kazanan firma',
      icon: Repeat,
      tone: 'text-purple-600 bg-purple-50 dark:bg-purple-950/50 border-purple-200/70 dark:border-purple-800/60'
    },
    {
      label: 'Yetersiz Rekabet (<3 İstekli)',
      value: report.lowCompetitionDossiers.length,
      desc: '3’ten az istekli eklenmiş dosya',
      icon: AlertTriangle,
      tone: 'text-amber-600 bg-amber-50 dark:bg-amber-950/50 border-amber-200/70 dark:border-amber-800/60'
    },
    {
      label: 'Yasaklılık Sorgusu Eksik',
      value: report.totalMissingYasaklilikCount,
      desc: 'Henüz sorgulanmamış firma kaydı',
      icon: ShieldAlert,
      tone: 'text-rose-600 bg-rose-50 dark:bg-rose-950/50 border-rose-200/70 dark:border-rose-800/60'
    },
    {
      label: 'Belgesi Hazırlanmamış Dosya',
      value: report.totalZeroSnapshotDossiers,
      desc: 'Henüz kayıtlı belge snapshot’ı olmayan dosya',
      icon: FileWarning,
      tone: 'text-slate-600 bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700'
    }
  ]

  return (
    <div className="space-y-4">
      {/* Bölüm Başlığı */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
        <div>
          <h2 className="text-sm font-black text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-blue-600" />
            <span>Rapor &amp; Denetim Analizi (Tüm Dosyalar)</span>
          </h2>
          <p className="text-[11px] text-slate-500">
            İsteklilerde tekrar eden firmalar, kazanma oranları, alım türü dağılımı ve rekabet /
            denetim risk özetleri.
          </p>
        </div>
        <button
          type="button"
          onClick={openRaporlar}
          className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-blue-400 text-[11px] font-bold text-blue-600 dark:text-blue-400 cursor-pointer transition-colors"
        >
          Detaylı Raporlara Git
        </button>
      </div>

      {/* 4 Denetim Risk / Uyarı Kartı */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {riskIndicators.map((item) => {
          const Icon = item.icon
          return (
            <div
              key={item.label}
              className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-start justify-between gap-3"
            >
              <div className="space-y-1 min-w-0">
                <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  {item.label}
                </div>
                <div className="text-xl font-black font-mono text-slate-900 dark:text-slate-100">
                  {item.value}
                </div>
                <div className="text-[10px] text-slate-400 leading-tight">{item.desc}</div>
              </div>
              <div
                className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 ${item.tone}`}
              >
                <Icon className="w-4 h-4" />
              </div>
            </div>
          )
        })}
      </div>

      {/* Tekrar Eden İstekliler Tablosu */}
      <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-extrabold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-purple-600" />
              <span>Tekrar Eden İstekliler &amp; Kazanma Özeti</span>
            </h3>
            <p className="text-[11px] text-slate-500">
              {repeatedOnly.length > 0
                ? 'Birden fazla dosyada davet edilen veya kazanan firmalar en yüksek sıklıktan başlayarak listelenir.'
                : 'Henüz 2+ dosyada tekrar eden firma yok; mevcut tüm istekli özeti gösteriliyor.'}
            </p>
          </div>
          <span className="text-[11px] font-bold text-slate-500">
            {report.recurringBidders.length} benzersiz firma
          </span>
        </div>

        {displayBidders.length === 0 ? (
          <p className="text-xs text-slate-400 italic">
            Dosyalarda kayıtlı istekli/firma verisi bulunamadı.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 font-bold">
                <tr>
                  <th className="p-2.5">Firma / İstekli</th>
                  <th className="p-2.5 text-center">Katılım</th>
                  <th className="p-2.5 text-center">Teklif</th>
                  <th className="p-2.5 text-center">Kazanma</th>
                  <th className="p-2.5 text-center">Oran</th>
                  <th className="p-2.5 text-center">Yasaklılık</th>
                  <th className="p-2.5 text-right">Kazanılan Tutar</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {displayBidders.map((b, idx) => {
                  const winRate =
                    b.dosya_sayisi > 0 ? Math.round((b.kazanma_sayisi / b.dosya_sayisi) * 100) : 0
                  const isFrequent = b.dosya_sayisi >= 3 || b.kazanma_sayisi >= 2
                  return (
                    <tr
                      key={`${b.firma_id ?? 'x'}-${b.vergi_no || b.unvan}-${idx}`}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                    >
                      <td className="p-2.5">
                        <div className="font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5 flex-wrap">
                          <span className="truncate max-w-[260px]">{b.unvan}</span>
                          {isFrequent && (
                            <span className="px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-purple-100 text-purple-700 dark:bg-purple-950/70 dark:text-purple-300">
                              Sık Tekrar
                            </span>
                          )}
                        </div>
                        {b.vergi_no && (
                          <div className="text-[10px] font-mono text-slate-400">
                            VKN: {b.vergi_no}
                          </div>
                        )}
                      </td>
                      <td className="p-2.5 text-center font-mono font-bold text-slate-700 dark:text-slate-200">
                        {b.dosya_sayisi} dosya
                      </td>
                      <td className="p-2.5 text-center font-mono text-slate-600 dark:text-slate-300">
                        {b.teklif_sayisi}
                      </td>
                      <td className="p-2.5 text-center font-mono font-bold text-emerald-700 dark:text-emerald-400">
                        {b.kazanma_sayisi}
                      </td>
                      <td className="p-2.5 text-center">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            winRate >= 60
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : winRate > 0
                                ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                                : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                          }`}
                        >
                          %{winRate}
                        </span>
                      </td>
                      <td className="p-2.5 text-center">
                        {b.yasaklilik_eksik_sayisi > 0 ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                            {b.yasaklilik_eksik_sayisi} eksik
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                            Tam
                          </span>
                        )}
                      </td>
                      <td className="p-2.5 text-right font-mono font-bold text-slate-800 dark:text-slate-100">
                        {b.toplam_kazanilan_tutar > 0
                          ? currencyFmt.format(b.toplam_kazanilan_tutar)
                          : '—'}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Alım Türü Dağılımı + Düşük Rekabetli Dosyalar */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-extrabold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5 text-blue-600" />
              <span>Alım Türüne Göre Dağılım</span>
            </h3>
            <span className="text-[10px] font-bold text-slate-400">
              Toplam: {totalDossiersCount} dosya
            </span>
          </div>

          {report.typeBreakdown.length === 0 ? (
            <p className="text-xs text-slate-400 italic">Alım türü özeti oluşturulamadı.</p>
          ) : (
            <div className="space-y-3">
              {report.typeBreakdown.map((t) => {
                const countPct =
                  totalDossiersCount > 0
                    ? Math.round((t.dosya_sayisi / totalDossiersCount) * 100)
                    : 0
                const amountPct =
                  totalTypeAmount > 0 ? Math.round((t.toplam_tutar / totalTypeAmount) * 100) : 0
                return (
                  <div key={t.tur} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-700 dark:text-slate-200">
                        {formatAlimTuruLabel(t.tur)}
                      </span>
                      <span className="text-[11px] font-mono text-slate-500">
                        {t.dosya_sayisi} dosya (%{countPct})
                        {t.toplam_tutar > 0 ? ` · ${currencyFmt.format(t.toplam_tutar)}` : ''}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-blue-600 dark:bg-blue-500 transition-all"
                        style={{ width: `${Math.max(4, totalTypeAmount > 0 ? amountPct : countPct)}%` }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-extrabold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
              <span>Yetersiz Rekabet / Eksik İstekli Dosyalar</span>
            </h3>
            <span className="text-[10px] font-bold text-amber-600">
              {report.lowCompetitionDossiers.length} dosya
            </span>
          </div>

          {report.lowCompetitionDossiers.length === 0 ? (
            <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">
              Tüm dosyalarda en az 3 istekli/firma kaydı bulunuyor.
            </p>
          ) : (
            <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
              {report.lowCompetitionDossiers.slice(0, 8).map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => onSelectDosya(d.id)}
                  className="w-full flex items-center justify-between gap-2 text-left text-xs py-1.5 px-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/60 border border-transparent hover:border-slate-200 dark:hover:border-slate-700 transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-slate-800 dark:text-slate-100 truncate">
                      #{d.temin_no || d.id} — {d.konu || 'Konu belirtilmedi'}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      Aşama {d.durum_asama_id || 1}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                      {d.istekli_sayisi} istekli
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      {d.teklif_veren_sayisi} teklif
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
