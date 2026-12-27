import React from 'react'
import { Link } from '@tanstack/react-router'
import {
  Coins,
  FileSpreadsheet,
  PlusCircle,
  ShieldCheck,
  RefreshCw,
  ArrowLeft,
  ChevronRight
} from 'lucide-react'
import { cn } from '../../../utils/cn'
import { NewFeatureBadge } from '../../../components/ui/NewFeatureBadge'

interface PfaHeaderProps {
  isLoading: boolean
  canExport: boolean
  onRefresh: () => void
  onExportCsv: () => void
  onOpenGlobalAudit: () => void
}

export function PfaHeader({
  isLoading,
  canExport,
  onRefresh,
  onExportCsv,
  onOpenGlobalAudit
}: PfaHeaderProps): React.JSX.Element {
  return (
    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm">
      <div className="space-y-1.5">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
          <Link
            to="/"
            className="hover:text-blue-600 dark:hover:text-blue-400 flex items-center gap-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Ana Sayfa</span>
          </Link>
          <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
          <span className="text-slate-800 dark:text-slate-200 font-bold">
            Piyasa Fiyat Araştırmaları Masası
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-900/50 flex items-center justify-center text-blue-600 dark:text-blue-400 shadow-xs">
            <Coins className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl md:text-2xl font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-2.5">
              <span>Piyasa Fiyat Araştırmaları Masası</span>
              <span className="text-xs font-black px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-900">
                KİK Md. 22/d
              </span>
              <NewFeatureBadge routeOrId="/piyasa-fiyat-arastirmasi" size="sm" />
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              4734 Sayılı Kamu İhale Kanunu uyarınca toplanan piyasa teklifleri, geçerlilik denetimi
              ve kazanan firma analiz paneli
            </p>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={onRefresh}
          disabled={isLoading}
          className="px-3.5 py-2 text-xs font-bold rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer flex items-center gap-1.5 transition-colors"
        >
          <RefreshCw className={cn('w-3.5 h-3.5 text-slate-500', isLoading && 'animate-spin')} />
          <span>Yenile</span>
        </button>
        <button
          type="button"
          onClick={onExportCsv}
          disabled={!canExport}
          className="px-3.5 py-2 text-xs font-bold rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer flex items-center gap-1.5 transition-colors disabled:opacity-50"
        >
          <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
          <span>CSV İndir</span>
        </button>
        <button
          type="button"
          onClick={onOpenGlobalAudit}
          className="px-3.5 py-2 text-xs font-bold rounded-xl bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:hover:bg-indigo-900/60 border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 cursor-pointer flex items-center gap-1.5 transition-colors shadow-2xs"
          title="Adli Bilişim & Teftiş Kurulu Güvenlik Günlüğü"
        >
          <ShieldCheck className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
          <span>Teftiş Günlüğü</span>
        </button>
        <Link to="/dosyalar/yeni">
          <button
            type="button"
            className="px-4 py-2 text-xs font-bold rounded-xl bg-blue-600 hover:bg-blue-700 text-white cursor-pointer flex items-center gap-1.5 shadow-sm transition-transform hover:scale-[1.02]"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span>Yeni Temin Dosyası</span>
          </button>
        </Link>
      </div>
    </div>
  )
}
