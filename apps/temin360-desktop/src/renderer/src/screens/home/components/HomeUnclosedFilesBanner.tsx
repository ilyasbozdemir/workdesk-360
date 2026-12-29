import React, { useMemo } from 'react'
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  Lock,
  ShieldCheck
} from 'lucide-react'
import {
  getCurrentMonthlyClosingInfo,
  isFileFromPriorPeriod
} from '../../../../../shared/monthlyClosingRule'
import { useSettingsStore } from '../../../store/settingsStore'

interface HomeUnclosedFilesBannerProps {
  dosyalar: any[]
  onOpenClosingCenter: () => void
}

function isClosedOrCompleted(d: any): boolean {
  const status = String(d?.status ?? d?.durum ?? '').toLowerCase()
  return (
    Boolean(d?.dosya_kapali_mi || d?.isClosed) ||
    status === 'tamamlandi' ||
    status === 'kapandi' ||
    status === 'completed' ||
    status === 'iptal'
  )
}

function isLocked(d: any): boolean {
  return Number(d?.is_locked ?? (d?.isLocked ? 1 : 0)) === 1
}

function getFileDate(d: any): string | null {
  return (
    d?.temin_tarihi ||
    d?.tarih ||
    d?.onay_tarihi ||
    d?.dosya_acilis_tarihi ||
    d?.created_at ||
    d?.updated_at ||
    null
  )
}

export const HomeUnclosedFilesBanner: React.FC<HomeUnclosedFilesBannerProps> = ({
  dosyalar,
  onOpenClosingCenter
}) => {
  const monthlyClosingRuleSettings = useSettingsStore((s) => s.monthlyClosingRuleSettings)

  const summary = useMemo(() => {
    const closingInfo = getCurrentMonthlyClosingInfo(new Date(), {
      deadlineDay: monthlyClosingRuleSettings.deadlineDay,
      shiftOnHoliday: monthlyClosingRuleSettings.shiftOnHoliday,
      approachingDays: monthlyClosingRuleSettings.approachingDays,
      extraHolidays: monthlyClosingRuleSettings.extraHolidays
    })
    const unclosed = dosyalar.filter((d) => !isClosedOrCompleted(d) && !isLocked(d))
    const priorPeriodUnclosed = unclosed.filter((d) =>
      isFileFromPriorPeriod(getFileDate(d), new Date())
    )
    const missingEkap = unclosed.filter((d) => Number(d?.is_ekap_sent ?? 0) !== 1)
    const missingData = unclosed.filter((d) => {
      const subject = String(d?.konu ?? '').trim()
      const amount = Number(d?.yaklasik_maliyet ?? 0) || 0
      const hasWinner = Boolean(d?.firma_id || d?.kazanan_firma_id || d?.winnerFirmaId)
      return subject.length < 3 || amount <= 0 || !hasWinner
    })

    return {
      closingInfo,
      unclosedCount: unclosed.length,
      priorPeriodCount: priorPeriodUnclosed.length,
      missingEkapCount: missingEkap.length,
      missingDataCount: missingData.length
    }
  }, [dosyalar, monthlyClosingRuleSettings])

  if (!monthlyClosingRuleSettings.enabled || summary.unclosedCount === 0) {
    return (
      <section className="rounded-2xl border border-emerald-200/80 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/20 p-3.5 sm:p-4 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
              <ShieldCheck className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                {!monthlyClosingRuleSettings.enabled
                  ? 'Dosya Kapatma & EKAP Hazırlık Merkezi'
                  : 'Tüm dosyalar kapatılmış veya kilitli'}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {!monthlyClosingRuleSettings.enabled
                  ? 'Aylık kapanış uyarısı ayarlarda kapalı. Dosya kapanış ve EKAP işlemlerine buradan ulaşabilirsiniz.'
                  : `Seçili filtrede açık dosya yok. Son tarih kuralı: ${summary.closingInfo.ruleShortLabel}.`}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenClosingCenter}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 text-xs font-bold shadow-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>Dosya Kapatma Merkezi</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </section>
    )
  }

  const { closingInfo } = summary
  const isUrgent =
    summary.priorPeriodCount > 0 && (closingInfo.isOverdue || closingInfo.daysRemaining === 0)
  const isWarning = summary.priorPeriodCount > 0 || closingInfo.isApproaching

  const toneClasses = isUrgent
    ? 'border-rose-200 dark:border-rose-900/70 bg-rose-50/80 dark:bg-rose-950/30'
    : isWarning
      ? 'border-amber-200 dark:border-amber-900/70 bg-amber-50/80 dark:bg-amber-950/25'
      : 'border-blue-200 dark:border-blue-900/70 bg-blue-50/70 dark:bg-blue-950/25'

  const iconBg = isUrgent
    ? 'bg-rose-600 text-white'
    : isWarning
      ? 'bg-amber-500 text-white'
      : 'bg-blue-600 text-white'

  const timingLabel = closingInfo.isOverdue
    ? `Son tarih ${Math.abs(closingInfo.daysRemaining)} gün geçti`
    : closingInfo.daysRemaining === 0
      ? 'Son tarih BUGÜN'
      : `Son tarihe ${closingInfo.daysRemaining} gün kaldı`

  return (
    <section
      className={`rounded-2xl border p-4 sm:p-5 shadow-xs transition-colors ${toneClasses}`}
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-xs ${iconBg}`}
          >
            {isUrgent ? (
              <AlertTriangle className="w-5 h-5" />
            ) : (
              <CalendarClock className="w-5 h-5" />
            )}
          </div>

          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                {summary.priorPeriodCount > 0
                  ? `${summary.priorPeriodCount} Kapatılmayan Dosya Mevcut (${closingInfo.periodLabel} ve öncesi)`
                  : `${summary.unclosedCount} Açık Dosya Kapanış & EKAP Kontrolü Bekliyor`}
              </h3>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                  isUrgent
                    ? 'bg-rose-100 dark:bg-rose-900/50 text-rose-800 dark:text-rose-200 border-rose-300 dark:border-rose-800'
                    : isWarning
                      ? 'bg-amber-100 dark:bg-amber-900/50 text-amber-900 dark:text-amber-200 border-amber-300 dark:border-amber-800'
                      : 'bg-blue-100 dark:bg-blue-900/50 text-blue-800 dark:text-blue-200 border-blue-300 dark:border-blue-800'
                }`}
              >
                {timingLabel} • {closingInfo.deadlineTr}
              </span>
            </div>

            <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
              {closingInfo.ruleSummary} Eksikleri giderip dosyaları kilitleyin ve EKAP için hazır
              hale getirin.
            </p>

            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/80 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-700 text-[11px] font-bold text-slate-700 dark:text-slate-200">
                Toplam Açık: {summary.unclosedCount}
              </span>
              {summary.missingDataCount > 0 && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/80 dark:bg-slate-900/70 border border-amber-200 dark:border-amber-800 text-[11px] font-bold text-amber-800 dark:text-amber-300">
                  Eksikli: {summary.missingDataCount}
                </span>
              )}
              {summary.missingEkapCount > 0 && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/80 dark:bg-slate-900/70 border border-indigo-200 dark:border-indigo-800 text-[11px] font-bold text-indigo-700 dark:text-indigo-300">
                  <ShieldCheck className="w-3 h-3" />
                  EKAP Bekleyen: {summary.missingEkapCount}
                </span>
              )}
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/80 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-700 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                <Lock className="w-3 h-3" />
                Kural: {closingInfo.ruleShortLabel}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenClosingCenter}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 text-xs font-bold shadow-xs transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>Kapatılmayan Dosyaları Yönet</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </section>
  )
}
