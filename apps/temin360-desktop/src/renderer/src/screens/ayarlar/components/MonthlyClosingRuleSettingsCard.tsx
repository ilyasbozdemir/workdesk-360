import React, { useEffect, useMemo, useState } from 'react'
import { CalendarClock, RotateCcw, Scale, Check } from 'lucide-react'
import {
  DEFAULT_MONTHLY_CLOSING_RULE_SETTINGS,
  getCurrentMonthlyClosingInfo,
  normalizeExtraHolidays
} from '../../../../../shared/monthlyClosingRule'
import { useSettingsStore } from '../../../store/settingsStore'

interface MonthlyClosingRuleSettingsCardProps {
  compact?: boolean
  onSaved?: () => void
}

export const MonthlyClosingRuleSettingsCard: React.FC<MonthlyClosingRuleSettingsCardProps> = ({
  compact = false,
  onSaved
}) => {
  const {
    monthlyClosingRuleSettings,
    updateMonthlyClosingRuleSettings,
    resetMonthlyClosingRuleSettings
  } = useSettingsStore()

  const [enabled, setEnabled] = useState(monthlyClosingRuleSettings.enabled)
  const [deadlineDay, setDeadlineDay] = useState(String(monthlyClosingRuleSettings.deadlineDay))
  const [shiftOnHoliday, setShiftOnHoliday] = useState(monthlyClosingRuleSettings.shiftOnHoliday)
  const [approachingDays, setApproachingDays] = useState(
    String(monthlyClosingRuleSettings.approachingDays)
  )
  const [extraHolidaysText, setExtraHolidaysText] = useState(
    monthlyClosingRuleSettings.extraHolidays.join('\n')
  )
  const [savedNotice, setSavedNotice] = useState(false)

  useEffect(() => {
    setEnabled(monthlyClosingRuleSettings.enabled)
    setDeadlineDay(String(monthlyClosingRuleSettings.deadlineDay))
    setShiftOnHoliday(monthlyClosingRuleSettings.shiftOnHoliday)
    setApproachingDays(String(monthlyClosingRuleSettings.approachingDays))
    setExtraHolidaysText(monthlyClosingRuleSettings.extraHolidays.join('\n'))
  }, [monthlyClosingRuleSettings])

  const parsedExtraHolidays = useMemo(
    () => normalizeExtraHolidays(extraHolidaysText),
    [extraHolidaysText]
  )

  const previewInfo = useMemo(
    () =>
      getCurrentMonthlyClosingInfo(new Date(), {
        deadlineDay: Number(deadlineDay) || DEFAULT_MONTHLY_CLOSING_RULE_SETTINGS.deadlineDay,
        shiftOnHoliday,
        approachingDays: Number(approachingDays),
        extraHolidays: parsedExtraHolidays
      }),
    [deadlineDay, shiftOnHoliday, approachingDays, parsedExtraHolidays]
  )

  const isRegulationDefault =
    enabled === DEFAULT_MONTHLY_CLOSING_RULE_SETTINGS.enabled &&
    (Number(deadlineDay) || 10) === DEFAULT_MONTHLY_CLOSING_RULE_SETTINGS.deadlineDay &&
    shiftOnHoliday === DEFAULT_MONTHLY_CLOSING_RULE_SETTINGS.shiftOnHoliday &&
    Number(approachingDays) === DEFAULT_MONTHLY_CLOSING_RULE_SETTINGS.approachingDays &&
    parsedExtraHolidays.length === 0

  const handleSave = async () => {
    await updateMonthlyClosingRuleSettings({
      enabled,
      deadlineDay: Number(deadlineDay) || DEFAULT_MONTHLY_CLOSING_RULE_SETTINGS.deadlineDay,
      shiftOnHoliday,
      approachingDays: Number(approachingDays),
      extraHolidays: parsedExtraHolidays
    })
    setSavedNotice(true)
    setTimeout(() => setSavedNotice(false), 2000)
    onSaved?.()
  }

  const handleReset = async () => {
    await resetMonthlyClosingRuleSettings()
    setSavedNotice(true)
    setTimeout(() => setSavedNotice(false), 2000)
    onSaved?.()
  }

  return (
    <div
      className={`${
        compact ? 'space-y-4' : 'p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4 shadow-xs'
      }`}
    >
      {!compact && (
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <label className="text-sm font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-rose-500" />
              Aylık Dosya Kapatma &amp; EKAP Bildirim Kuralı
            </label>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed max-w-2xl">
              Ana sayfa uyarısı, Dosya Kapatma Merkezi ve arka plan bildirim tarayıcısının esas
              alacağı son tarih kuralını yönetmeliğe uygun şekilde yapılandırın.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60 shrink-0">
            <Scale className="w-3.5 h-3.5" />
            KİK Genel Tebliği · 40666
          </span>
        </div>
      )}

      <div className="rounded-xl border border-blue-200/80 dark:border-blue-900/60 bg-blue-50/70 dark:bg-blue-950/30 p-3 text-xs text-blue-900 dark:text-blue-200 leading-relaxed">
        <strong>Mevzuat Varsayılanı:</strong> 4734 s. KİK m. 22 kapsamında yapılan doğrudan temin
        alımları, takip eden <strong>ayın 10&apos;una kadar</strong> EKAP&apos;a kaydedilir. Son gün
        hafta sonuna veya resmî tatile rastlarsa takip eden <strong>ilk resmî iş günü</strong> esas
        alınır.
      </div>

      <label className="flex items-start gap-3 p-3.5 rounded-xl bg-slate-50/70 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800 cursor-pointer">
        <input
          type="checkbox"
          checked={enabled}
          onChange={(e) => setEnabled(e.target.checked)}
          className="mt-0.5 rounded border-slate-300 dark:border-slate-700 text-blue-600 focus:ring-blue-500 accent-blue-600 cursor-pointer"
        />
        <div>
          <span className="text-xs font-extrabold text-slate-800 dark:text-slate-200 block">
            Aylık Kapanış ve EKAP Son Tarih Uyarısını Göster
          </span>
          <span className="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5">
            Kapalı veya kilitli olmayan önceki dönem dosyaları için ana sayfa bandı ve bildirim
            üretilir.
          </span>
        </div>
      </label>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
            Son Tarih Günü (Takip eden ayın)
          </label>
          <input
            type="number"
            min={1}
            max={28}
            value={deadlineDay}
            onChange={(e) => setDeadlineDay(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
          />
          <p className="text-[10px] text-slate-500">Yönetmelik varsayılanı: 10 (aralık: 1-28)</p>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
            Yaklaşıyor Uyarı Süresi (Gün kala)
          </label>
          <input
            type="number"
            min={0}
            max={30}
            value={approachingDays}
            onChange={(e) => setApproachingDays(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
          />
          <p className="text-[10px] text-slate-500">Varsayılan: 5 gün kala sarı uyarı</p>
        </div>
      </div>

      <label className="flex items-start gap-3 p-3.5 rounded-xl bg-slate-50/70 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800 cursor-pointer">
        <input
          type="checkbox"
          checked={shiftOnHoliday}
          onChange={(e) => setShiftOnHoliday(e.target.checked)}
          className="mt-0.5 rounded border-slate-300 dark:border-slate-700 text-blue-600 focus:ring-blue-500 accent-blue-600 cursor-pointer"
        />
        <div>
          <span className="text-xs font-extrabold text-slate-800 dark:text-slate-200 block">
            Hafta Sonu / Resmî Tatilde İlk İş Gününe Kaydır
          </span>
          <span className="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5">
            Sabit ulusal bayramlar (1 Ocak, 23 Nisan, 1 Mayıs, 19 Mayıs, 15 Temmuz, 30 Ağustos, 29
            Ekim) ve hafta sonları otomatik olarak kaydırılır.
          </span>
        </div>
      </label>

      <div className="space-y-1.5">
        <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
          Ek Resmî / İdari Tatil Günleri (isteğe bağlı)
        </label>
        <textarea
          rows={2}
          value={extraHolidaysText}
          onChange={(e) => setExtraHolidaysText(e.target.value)}
          placeholder="Örn: 2026-03-20, 2026-05-27 (dini bayram / idari tatil, YYYY-AA-GG)"
          className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40 font-mono"
        />
        <p className="text-[10px] text-slate-500">
          Tanımlı geçerli tarih sayısı: <strong>{parsedExtraHolidays.length}</strong>
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 p-3 text-xs text-slate-700 dark:text-slate-300">
        <div className="font-bold text-slate-900 dark:text-white mb-0.5">
          Güncel Önizleme ({previewInfo.periodLabel} dönemi): {previewInfo.deadlineTr}
        </div>
        <div className="text-[11px] text-slate-600 dark:text-slate-400">
          {previewInfo.ruleSummary}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <button
          type="button"
          onClick={handleReset}
          disabled={isRegulationDefault}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Yönetmeliğe Dön (Ayın 10&apos;u)
        </button>

        <button
          type="button"
          onClick={handleSave}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 text-xs font-bold shadow-xs transition-colors cursor-pointer"
        >
          {savedNotice ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-400 dark:text-emerald-600" />
              Kaydedildi
            </>
          ) : (
            'Kural Ayarlarını Kaydet'
          )}
        </button>
      </div>
    </div>
  )
}
