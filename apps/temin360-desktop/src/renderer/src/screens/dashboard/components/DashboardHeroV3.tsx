import React from 'react'
import { Link } from '@tanstack/react-router'
import {
  AlertTriangle,
  ChevronRight,
  FileSpreadsheet,
  Gavel,
  KeyRound,
  Plus,
  ShieldCheck,
  Sparkles
} from 'lucide-react'
import { APP_ROUTES } from '../../../constants/routeConstants'
import type { DashboardStats } from '../dashboard.hooks'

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
  actionText: string
  actionLink: string
  actionSearch?: Record<string, unknown>
}

export interface DashboardHeroV3Props {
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

export const DashboardHeroV3: React.FC<DashboardHeroV3Props> = ({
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
  const isIhaleMode =
    procurementMode === 'ihale' || (procurementMode !== 'dogrudan_temin' && Boolean(propIsIhale))

  const dogrudanTeminSayisi = Number(stats.dogrudanTeminSayisi || 0)
  const ihaleDosyaSayisi = Number(stats.ihaleDosyaSayisi || 0)
  const displayName =
    adminName && !adminName.includes('YÖNETİCİ') ? adminName : adminUsername || 'İdare Yöneticisi'
  const roleLabel =
    adminTitle && !adminTitle.includes('YÖNETİCİ')
      ? adminTitle
      : isIhaleMode
        ? 'İhale Yetkilisi'
        : 'Harcama Yetkilisi / Satın Alma'

  return (
    <div className="relative overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
      <div className="px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        {/* Sol: Tekil Mod Etiketi, Tarih ve Selamlama */}
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg font-bold bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200/80 dark:border-blue-800/60">
              {isIhaleMode ? (
                <Gavel className="w-3.5 h-3.5" />
              ) : (
                <ShieldCheck className="w-3.5 h-3.5" />
              )}
              <span>
                {isIhaleMode
                  ? 'Kamu İhale (4734 Md. 19/21)'
                  : 'Doğrudan Temin (4734 KİK Md. 22/d)'}
              </span>
            </span>
            <span className="text-slate-300 dark:text-slate-700">•</span>
            <span className="text-slate-500 dark:text-slate-400 font-medium inline-flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              {currentDate}
            </span>
          </div>

          <div className="flex flex-wrap items-baseline gap-2">
            <h1 className="text-lg md:text-xl font-black text-slate-900 dark:text-white tracking-tight truncate">
              {greeting}, {displayName}
            </h1>
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200/70 dark:border-slate-700">
              {roleLabel}
            </span>
          </div>
        </div>

        {/* Sağ: Yalnızca Ana Aksiyon Butonları */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {isIhaleMode ? (
            <Link to={APP_ROUTES.HARCAMA_MERKEZI}>
              <button
                type="button"
                className="h-9 px-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-xs flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Yeni İhale</span>
              </button>
            </Link>
          ) : (
            <Link to={APP_ROUTES.YENI_DOSYA}>
              <button
                type="button"
                className="h-9 px-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-xs flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Yeni Temin (22/d)</span>
              </button>
            </Link>
          )}

          <Link to={APP_ROUTES.DOSYALAR}>
            <button
              type="button"
              className="h-9 px-3.5 rounded-xl bg-slate-50 hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span>
                {isIhaleMode
                  ? `İhale Dosyaları (${ihaleDosyaSayisi})`
                  : `Dosyalar (${dogrudanTeminSayisi})`}
              </span>
            </button>
          </Link>

          <button
            type="button"
            onClick={isAiConfigured ? onOpenAi : onShowAiMissing}
            className={
              isAiConfigured
                ? 'h-9 px-3 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs shadow-xs flex items-center gap-1.5 cursor-pointer transition-colors'
                : 'h-9 px-3 rounded-xl bg-slate-50 hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 border border-dashed border-slate-300 dark:border-slate-700 font-semibold text-xs flex items-center gap-1.5 cursor-pointer transition-colors'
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
      </div>

      {/* Akıllı Durum Uyarısı (Varsa) */}
      {smartAlerts && smartAlerts.length > 0 && (
        <div className="px-5 py-2.5 border-t border-amber-200/80 dark:border-amber-900/50 bg-amber-50/80 dark:bg-amber-950/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-amber-900 dark:text-amber-200 text-xs">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
            <span>
              <strong className="font-bold">{smartAlerts[0].title}:</strong>{' '}
              <span className="text-slate-700 dark:text-slate-300">{smartAlerts[0].message}</span>
            </span>
          </div>
          <Link
            to={smartAlerts[0].actionLink as unknown as string}
            search={smartAlerts[0].actionSearch as unknown as Record<string, unknown>}
          >
            <button
              type="button"
              className="text-xs font-bold text-amber-700 dark:text-amber-300 hover:underline inline-flex items-center gap-1 cursor-pointer shrink-0"
            >
              {smartAlerts[0].actionText} <ChevronRight className="w-3 h-3" />
            </button>
          </Link>
        </div>
      )}
    </div>
  )
}
