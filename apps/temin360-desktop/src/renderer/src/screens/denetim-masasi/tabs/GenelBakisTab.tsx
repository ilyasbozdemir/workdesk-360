import React from 'react'
import { useNavigate } from '@tanstack/react-router'
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  FileCheck2,
  FileSpreadsheet,
  FolderOpen,
  Printer,
  Receipt,
  Send
} from 'lucide-react'
import { APP_ROUTES } from '../../../constants/routeConstants'
import { useTabStore } from '../../../store/tabStore'
import type { DistributionRecord } from '../../../services/print/DistributionService'
import type { PrintJobRecord } from '../../../services/print/PrinterPreferenceService'

interface GenelBakisTabProps {
  activeDosya: any | null
  stats: {
    activeDossiersCount: number
    pendingDossiersCount: number
    completedDossiersCount: number
    readyDocsCount: number
    missingDocsCount: number
    invoicesCount: number
    distributionsPendingCount: number
    printQueuePendingCount: number
    printQueueFailedCount: number
  }
  distributions: DistributionRecord[]
  jobHistory: PrintJobRecord[]
  onSelectTab: (tab: string) => void
}

export const GenelBakisTab: React.FC<GenelBakisTabProps> = ({
  activeDosya,
  stats,
  distributions,
  jobHistory,
  onSelectTab
}) => {
  const navigate = useNavigate()
  const addTab = useTabStore((s) => s.addTab)

  const go = (route: string) => {
    addTab(route)
    navigate({ to: route as any })
  }

  const getNextStepInfo = () => {
    if (!activeDosya) {
      return { label: 'Dosya Seçin veya Yeni Dosya Açın', route: APP_ROUTES.DOSYALAR }
    }
    const stage = Number(activeDosya.durum_asama_id || 1)
    if (stage <= 1) {
      return {
        label: '1. İhtiyaç Listesi, Onay ve Kalemleri Tamamlayın',
        route: APP_ROUTES.HAZIRLIK_VE_IHTIYAC
      }
    }
    if (stage === 2) {
      return {
        label: '2. Piyasa Fiyat Araştırması ve Teklifleri Tamamlayın',
        route: APP_ROUTES.PIYASA_FIYAT_ARASTIRMASI
      }
    }
    if (stage === 3) {
      return {
        label: '3. Yüklenici, Sipariş ve Kabul İşlemlerini Tamamlayın',
        route: APP_ROUTES.SIPARIS_VE_SOZLESME
      }
    }
    return {
      label: '4. Muayene, Kabul & Ödeme ve Klasörleme',
      route: APP_ROUTES.KABUL_VE_ODEME
    }
  }

  const nextStep = getNextStepInfo()

  const cards = [
    {
      label: 'Aktif TEMİN Dosyaları',
      value: stats.activeDossiersCount,
      icon: FolderOpen,
      tone: 'text-blue-600 bg-blue-50 dark:bg-blue-950/50',
      onClick: () => go(APP_ROUTES.DOSYALAR)
    },
    {
      label: 'İşlem Bekleyen Dosyalar',
      value: stats.pendingDossiersCount,
      icon: Clock,
      tone: 'text-amber-600 bg-amber-50 dark:bg-amber-950/50',
      onClick: () => go(APP_ROUTES.DOSYALAR)
    },
    {
      label: 'Hazır Belge Snapshot',
      value: stats.readyDocsCount,
      icon: FileCheck2,
      tone: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/50',
      onClick: () => onSelectTab('belgeler')
    },
    {
      label: 'Dağıtım Bekleyenler',
      value: stats.distributionsPendingCount,
      icon: Send,
      tone: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-950/50',
      onClick: () => onSelectTab('dagitim')
    },
    {
      label: 'Gelen Faturalar',
      value: stats.invoicesCount,
      icon: Receipt,
      tone: 'text-purple-600 bg-purple-50 dark:bg-purple-950/50',
      onClick: () => onSelectTab('faturalar')
    },
    {
      label: 'Eksik / Hazırlanacak Belge',
      value: stats.missingDocsCount,
      icon: FileSpreadsheet,
      tone: 'text-rose-600 bg-rose-50 dark:bg-rose-950/50',
      onClick: () => onSelectTab('belgeler')
    },
    {
      label: 'Yazdırma Kuyruğu / Hata',
      value: `${stats.printQueuePendingCount} / ${stats.printQueueFailedCount}`,
      icon: Printer,
      tone: 'text-cyan-600 bg-cyan-50 dark:bg-cyan-950/50',
      onClick: () => onSelectTab('yazdirma')
    },
    {
      label: 'Tamamlanmış Süreçler',
      value: stats.completedDossiersCount,
      icon: CheckCircle2,
      tone: 'text-teal-600 bg-teal-50 dark:bg-teal-950/50',
      onClick: () => go(APP_ROUTES.DOSYALAR)
    }
  ]

  return (
    <div className="space-y-6">
      {/* Aktif Dosya ve Bir Sonraki İşlem */}
      <div className="p-4 rounded-2xl border border-blue-200 dark:border-blue-800/60 bg-blue-50/60 dark:bg-blue-950/20 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-[11px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
            Aktif Çalışma Bağlamı
          </div>
          {activeDosya ? (
            <>
              <div className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
                #{activeDosya.temin_no || activeDosya.id} — {activeDosya.konu}
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-300">
                Aşama: <strong>{activeDosya.durum_asama_id || 1}</strong> · Alım Türü:{' '}
                <strong className="uppercase">{activeDosya.tur || 'mal'}</strong> · Sonraki
                Önerilen Adım: <strong>{nextStep.label}</strong>
              </div>
            </>
          ) : (
            <div className="text-xs text-slate-600 dark:text-slate-300">
              Henüz aktif doğrudan temin dosyası seçilmedi.
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => go(nextStep.route)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs cursor-pointer shrink-0"
        >
          <span>Sürece Git</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Gerçek Veri Kartları */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {cards.map((c) => {
          const Icon = c.icon
          return (
            <button
              key={c.label}
              type="button"
              onClick={c.onClick}
              className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-blue-300 dark:hover:border-blue-700 text-left transition-all cursor-pointer space-y-2 shadow-2xs"
            >
              <div className="flex items-center justify-between">
                <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${c.tone}`}>
                  <Icon className="w-4 h-4" />
                </div>
                <span className="text-lg font-black font-mono text-slate-900 dark:text-slate-100">
                  {c.value}
                </span>
              </div>
              <div className="text-xs font-bold text-slate-600 dark:text-slate-300">{c.label}</div>
            </button>
          )
        })}
      </div>

      {/* Son Dağıtım ve Yazdırma İşlemleri */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
              Son Yazdırma İşleri
            </h3>
            <button
              type="button"
              onClick={() => onSelectTab('gecmis')}
              className="text-[11px] font-bold text-blue-600 hover:underline cursor-pointer"
            >
              Tümünü Gör
            </button>
          </div>
          {jobHistory.length === 0 ? (
            <p className="text-xs text-slate-400 italic">Henüz kayıtlı yazdırma işi yok.</p>
          ) : (
            <div className="space-y-1.5">
              {jobHistory.slice(0, 5).map((j) => (
                <div
                  key={j.jobId}
                  className="flex items-center justify-between text-xs py-1.5 border-b border-slate-100 dark:border-slate-800 last:border-0"
                >
                  <div className="min-w-0 truncate">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {j.belgeAdi}
                    </span>{' '}
                    <span className="text-slate-400">({j.nusha} nüsha)</span>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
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

        <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
              Son Dağıtım Hareketleri
            </h3>
            <button
              type="button"
              onClick={() => onSelectTab('dagitim')}
              className="text-[11px] font-bold text-blue-600 hover:underline cursor-pointer"
            >
              Dağıtım Merkezi
            </button>
          </div>
          {distributions.length === 0 ? (
            <p className="text-xs text-slate-400 italic">Henüz dağıtım kaydı bulunmuyor.</p>
          ) : (
            <div className="space-y-1.5">
              {distributions.slice(0, 5).map((d) => (
                <div
                  key={d.id}
                  className="flex items-center justify-between text-xs py-1.5 border-b border-slate-100 dark:border-slate-800 last:border-0"
                >
                  <div className="min-w-0 truncate">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {d.belgeAdi}
                    </span>{' '}
                    <span className="text-slate-400">→ {d.aliciAdi}</span>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0">
                    {d.durum}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
