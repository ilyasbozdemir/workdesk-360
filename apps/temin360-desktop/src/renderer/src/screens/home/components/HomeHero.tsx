import React, { useEffect, useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import {
  AlertTriangle,
  Building2,
  ChevronLeft,
  ChevronRight,
  Coins,
  FileBarChart2,
  FileSpreadsheet,
  Gavel,
  Info,
  KeyRound,
  Landmark,
  Plus,
  ShieldCheck,
  Sparkles,
  Users,
  X
} from 'lucide-react'
import { APP_ROUTES } from '../../../constants/routeConstants'
import type { DashboardStats } from '../home.hooks'

export type HeroProcurementMode =
  | 'all'
  | 'dogrudan_temin'
  | 'ihale'
  | 'devlet_ihale_2886'
  | 'modul_magazasi'

export interface SmartAlertItem {
  id?: string | number
  title: string
  message: string
  type?: 'error' | 'warning' | 'info'
  actionText: string
  actionLink: string
  actionSearch?: Record<string, unknown>
}

const DISMISSED_ALERTS_STORAGE_KEY = 'temin360_dismissed_smart_alerts'

function readDismissedAlertIds(): string[] {
  try {
    const raw = localStorage.getItem(DISMISSED_ALERTS_STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed.map(String) : []
  } catch {
    return []
  }
}

export interface HomeHeroProps {
  procurementMode?:
    | 'all'
    | 'dogrudan_temin'
    | 'ihale'
    | 'devlet_ihale_2886'
    | 'modul_magazasi'
    | string
  onSwitchMode?: (mode: 'all' | 'dogrudan_temin' | 'ihale' | 'devlet_ihale_2886') => void
  isIhale?: boolean
  currentDate: string
  greeting: string
  adminName?: string
  adminUsername?: string
  adminTitle?: string
  institutionName?: string
  isAiConfigured: boolean
  stats: DashboardStats | Partial<DashboardStats> | Record<string, unknown>
  onOpenAi: () => void
  onShowAiMissing: () => void
  smartAlerts: SmartAlertItem[]
}

export const HomeHero: React.FC<HomeHeroProps> = ({
  procurementMode,
  isIhale: propIsIhale,
  currentDate,
  greeting,
  adminName,
  adminUsername,
  adminTitle,
  isAiConfigured,
  stats,
  onOpenAi,
  onShowAiMissing,
  smartAlerts
}) => {
  const is2886Mode = procurementMode === 'devlet_ihale_2886'
  const isIhaleMode =
    !is2886Mode &&
    (procurementMode === 'ihale' || (procurementMode !== 'dogrudan_temin' && Boolean(propIsIhale)))

  const dogrudanTeminSayisi = Number(stats.dogrudanTeminSayisi || 0)
  const ihaleDosyaSayisi = Number(stats.ihaleDosyaSayisi || 0)
  const kayitliFirmaSayisi = Number(stats.kayitliFirmaSayisi || 0)
  const displayName =
    adminName && !adminName.includes('YÖNETİCİ') ? adminName : adminUsername || 'İdare Yöneticisi'
  const roleLabel =
    adminTitle && !adminTitle.includes('YÖNETİCİ')
      ? adminTitle
      : is2886Mode
        ? '2886 İhale Yetkilisi'
        : isIhaleMode
          ? 'İhale Yetkilisi'
          : 'Harcama Yetkilisi'

  const [dismissedIds, setDismissedIds] = useState<string[]>(() => readDismissedAlertIds())
  const [alertIndex, setAlertIndex] = useState(0)

  const visibleAlerts = useMemo(
    () => (smartAlerts || []).filter((a) => !dismissedIds.includes(String(a.id ?? a.title))),
    [smartAlerts, dismissedIds]
  )

  useEffect(() => {
    if (alertIndex >= visibleAlerts.length) {
      setAlertIndex(0)
    }
  }, [alertIndex, visibleAlerts.length])

  const activeAlert = visibleAlerts[alertIndex] || null

  const handleDismissAlert = (alert: SmartAlertItem): void => {
    const key = String(alert.id ?? alert.title)
    const next = Array.from(new Set([...dismissedIds, key]))
    setDismissedIds(next)
    try {
      localStorage.setItem(DISMISSED_ALERTS_STORAGE_KEY, JSON.stringify(next))
    } catch {
      // ignore storage errors
    }
  }

  const alertStyles =
    activeAlert?.type === 'error'
      ? {
          wrap: 'border-rose-200/80 dark:border-rose-900/50 bg-rose-50/80 dark:bg-rose-950/30',
          text: 'text-rose-900 dark:text-rose-200',
          icon: 'text-rose-600 dark:text-rose-400',
          btn: 'text-rose-700 dark:text-rose-300',
          isInfo: false
        }
      : activeAlert?.type === 'info'
        ? {
            wrap: 'border-sky-200/80 dark:border-sky-900/50 bg-sky-50/80 dark:bg-sky-950/30',
            text: 'text-sky-900 dark:text-sky-200',
            icon: 'text-sky-600 dark:text-sky-400',
            btn: 'text-sky-700 dark:text-sky-300',
            isInfo: true
          }
        : {
            wrap: 'border-amber-200/80 dark:border-amber-900/50 bg-amber-50/80 dark:bg-amber-950/30',
            text: 'text-amber-900 dark:text-amber-200',
            icon: 'text-amber-600 dark:text-amber-400',
            btn: 'text-amber-700 dark:text-amber-300',
            isInfo: false
          }

  const programCards = is2886Mode
    ? [
        {
          to: APP_ROUTES.DEVLET_IHALE_2886,
          title: '2886 İhale Masası',
          subtitle: 'Satış & Kiralama',
          icon: Landmark,
          tone: 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 border-emerald-200/70 dark:border-emerald-900/50'
        },
        {
          to: APP_ROUTES.DOSYALAR,
          title: 'Tüm Dosyalar',
          subtitle: `${ihaleDosyaSayisi} kayıt`,
          icon: FileSpreadsheet,
          tone: 'bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 border-blue-200/70 dark:border-blue-900/50'
        },
        {
          to: APP_ROUTES.FIRMALAR,
          title: 'İstekli Firmalar',
          subtitle: `${kayitliFirmaSayisi} firma`,
          icon: Users,
          tone: 'bg-teal-50 dark:bg-teal-950/50 text-teal-600 dark:text-teal-400 border-teal-200/70 dark:border-teal-900/50'
        },
        {
          to: APP_ROUTES.BUTCE_KOD,
          title: 'Bütçe Kodları',
          subtitle: '4 düzey tertip',
          icon: Coins,
          tone: 'bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 border-amber-200/70 dark:border-amber-900/50'
        },
        {
          to: APP_ROUTES.KURUM,
          title: 'Kurum & Birimler',
          subtitle: 'Yetkili & kodlar',
          icon: Building2,
          tone: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200/80 dark:border-slate-700'
        },
        {
          to: APP_ROUTES.RAPORLAR,
          title: 'Raporlar & Çıktı',
          subtitle: 'Özet & belgeler',
          icon: FileBarChart2,
          tone: 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 border-indigo-200/70 dark:border-indigo-900/50'
        }
      ]
    : isIhaleMode
      ? [
          {
            to: APP_ROUTES.HARCAMA_MERKEZI,
            title: 'Yeni İhale',
            subtitle: '4734 Md. 19/21',
            icon: Plus,
            tone: 'bg-indigo-600 text-white border-indigo-600'
          },
          {
            to: APP_ROUTES.DOSYALAR,
            title: 'İhale Dosyaları',
            subtitle: `${ihaleDosyaSayisi} dosya`,
            icon: FileSpreadsheet,
            tone: 'bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 border-blue-200/70 dark:border-blue-900/50'
          },
          {
            to: APP_ROUTES.FIRMALAR,
            title: 'Firmalar',
            subtitle: `${kayitliFirmaSayisi} kayıtlı`,
            icon: Users,
            tone: 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 border-emerald-200/70 dark:border-emerald-900/50'
          },
          {
            to: APP_ROUTES.BUTCE_KOD,
            title: 'Bütçe Kodları',
            subtitle: '4 düzey tertip',
            icon: Coins,
            tone: 'bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 border-amber-200/70 dark:border-amber-900/50'
          },
          {
            to: APP_ROUTES.HAKEDIS,
            title: 'Hakediş',
            subtitle: 'İcmal & ödeme',
            icon: Landmark,
            tone: 'bg-cyan-50 dark:bg-cyan-950/50 text-cyan-600 dark:text-cyan-400 border-cyan-200/70 dark:border-cyan-900/50'
          },
          {
            to: APP_ROUTES.RAPORLAR,
            title: 'Raporlar',
            subtitle: 'Analiz & çıktı',
            icon: FileBarChart2,
            tone: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200/80 dark:border-slate-700'
          }
        ]
      : [
          {
            to: APP_ROUTES.YENI_DOSYA,
            title: 'Yeni Temin',
            subtitle: 'KİK Md. 22/d',
            icon: Plus,
            tone: 'bg-blue-600 text-white border-blue-600'
          },
          {
            to: APP_ROUTES.DOSYALAR,
            title: 'Dosyalar',
            subtitle: `${dogrudanTeminSayisi} dosya`,
            icon: FileSpreadsheet,
            tone: 'bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 border-blue-200/70 dark:border-blue-900/50'
          },
          {
            to: APP_ROUTES.FIRMALAR,
            title: 'Firmalar',
            subtitle: `${kayitliFirmaSayisi} tedarikçi`,
            icon: Users,
            tone: 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 border-emerald-200/70 dark:border-emerald-900/50'
          },
          {
            to: APP_ROUTES.BUTCE_KOD,
            title: 'Bütçe Kodları',
            subtitle: 'Tertip listesi',
            icon: Coins,
            tone: 'bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 border-amber-200/70 dark:border-amber-900/50'
          },
          {
            to: APP_ROUTES.KURUM,
            title: 'Kurum & Birimler',
            subtitle: 'Yetkili & imza',
            icon: Building2,
            tone: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200/80 dark:border-slate-700'
          },
          {
            to: APP_ROUTES.RAPORLAR,
            title: 'Raporlar',
            subtitle: 'Özet & belgeler',
            icon: FileBarChart2,
            tone: 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 border-indigo-200/70 dark:border-indigo-900/50'
          }
        ]

  return (
    <div className="flex flex-col gap-3">
      {/* Kompakt Üst Başlık Şeridi */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs overflow-hidden">
        <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg text-[11px] font-bold bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200/80 dark:border-blue-800/60">
              {is2886Mode ? (
                <Landmark className="w-3 h-3" />
              ) : isIhaleMode ? (
                <Gavel className="w-3 h-3" />
              ) : (
                <ShieldCheck className="w-3 h-3" />
              )}
              <span>
                {is2886Mode
                  ? '2886 Devlet İhale'
                  : isIhaleMode
                    ? 'Kamu İhale (4734)'
                    : 'Doğrudan Temin (22/d)'}
              </span>
            </span>

            <h1 className="text-base md:text-lg font-black text-slate-900 dark:text-white tracking-tight truncate">
              {greeting}, {displayName}
            </h1>

            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200/70 dark:border-slate-700">
              {roleLabel}
            </span>

            <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              {currentDate}
            </span>
          </div>

          <button
            type="button"
            onClick={isAiConfigured ? onOpenAi : onShowAiMissing}
            className={
              isAiConfigured
                ? 'h-8 px-3 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs shadow-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors shrink-0'
                : 'h-8 px-3 rounded-xl bg-slate-50 hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 border border-dashed border-slate-300 dark:border-slate-700 font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors shrink-0'
            }
            title={
              isAiConfigured
                ? 'TEMİN 360 AI Karar Desteği'
                : 'TEMİN 360 AI (API Anahtarı Gerekli)'
            }
          >
            {isAiConfigured ? (
              <Sparkles className="w-3.5 h-3.5" />
            ) : (
              <KeyRound className="w-3.5 h-3.5 text-amber-500" />
            )}
            <span>AI Asistan</span>
          </button>
        </div>

        {/* Akıllı Durum Uyarısı (Varsa) */}
        {activeAlert && (
          <div
            className={`px-4 py-2 border-t flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 ${alertStyles.wrap}`}
          >
            <div className={`flex items-center gap-2 text-xs min-w-0 ${alertStyles.text}`}>
              {alertStyles.isInfo ? (
                <Info className={`w-3.5 h-3.5 shrink-0 ${alertStyles.icon}`} />
              ) : (
                <AlertTriangle className={`w-3.5 h-3.5 shrink-0 ${alertStyles.icon}`} />
              )}
              <span className="min-w-0">
                <strong className="font-bold">{activeAlert.title}:</strong>{' '}
                <span className="text-slate-700 dark:text-slate-300">{activeAlert.message}</span>
              </span>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              {visibleAlerts.length > 1 && (
                <div className="flex items-center gap-0.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  <button
                    type="button"
                    onClick={() =>
                      setAlertIndex((i) => (i - 1 + visibleAlerts.length) % visibleAlerts.length)
                    }
                    className="p-0.5 rounded hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                    aria-label="Önceki uyarı"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <span className="tabular-nums px-0.5">
                    {alertIndex + 1}/{visibleAlerts.length}
                  </span>
                  <button
                    type="button"
                    onClick={() => setAlertIndex((i) => (i + 1) % visibleAlerts.length)}
                    className="p-0.5 rounded hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                    aria-label="Sonraki uyarı"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              <Link
                to={activeAlert.actionLink as unknown as string}
                search={activeAlert.actionSearch as unknown as Record<string, unknown>}
              >
                <button
                  type="button"
                  className={`text-xs font-bold hover:underline inline-flex items-center gap-1 cursor-pointer shrink-0 ${alertStyles.btn}`}
                >
                  {activeAlert.actionText} <ChevronRight className="w-3 h-3" />
                </button>
              </Link>

              <button
                type="button"
                onClick={() => handleDismissAlert(activeAlert)}
                className="p-1 rounded text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                title="Bu uyarıyı gizle"
                aria-label="Bu uyarıyı gizle"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Programa Göre Hızlı Erişim Kartları */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        {programCards.map((card) => {
          const Icon = card.icon
          return (
            <Link
              key={card.title}
              to={card.to as unknown as string}
              className="group p-3 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-blue-300 dark:hover:border-slate-700 hover:shadow-xs transition-all flex items-center gap-2.5 min-w-0"
            >
              <div
                className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${card.tone}`}
              >
                <Icon className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                  {card.title}
                </div>
                <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400 truncate">
                  {card.subtitle}
                </div>
              </div>
            </Link>
          )
        })}
      </div>
    </div>
  )
}
