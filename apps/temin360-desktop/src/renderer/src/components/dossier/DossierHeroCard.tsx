import React from 'react'
import { cn } from '../../utils/cn'

export interface DossierHeroCardProps {
  /** Üst konum satırı (örn. Dosya Detay breadcrumb) */
  breadcrumb?: React.ReactNode
  /** Üst rozet satırı (örn. Aktif Dosya, Dosya No, Aşama, Alım Türü) */
  badges?: React.ReactNode
  /** Dosya başlığı / konusu */
  title: string
  /** Başlık altı meta satırı (durum, birim, kayıt tarihi, kalem sayısı vb.) */
  meta?: React.ReactNode
  /** Sol alt hızlı geçiş butonları (örn. 4 aşama butonları) */
  quickLinks?: React.ReactNode
  /** Sağ üst metrik kutusu başlığı */
  costLabel?: string
  /** Sağ üst metrik değeri (formatlanmış kuruşlu tutar) */
  costFormatted?: string
  /** Sağ üst metrik kutusu içi opsiyonel CTA (örn. yaklaşık maliyet belirlenmediyse Piyasa Araştırması) */
  costAction?: React.ReactNode
  /** Opsiyonel ilerleme yüzdesi (0-100) */
  progressPercent?: number
  /** Opsiyonel ilerleme etiketi (örn. "%6 imzalı") */
  progressLabel?: string
  /** Sağ / alt aksiyon butonları (ekrana göre değişir) */
  actions?: React.ReactNode
  /** Sol vurgu rengi */
  accentTone?: 'blue' | 'indigo' | 'emerald'
  className?: string
}

const ACCENT_CLASSES: Record<NonNullable<DossierHeroCardProps['accentTone']>, string> = {
  blue: 'border-l-blue-600 dark:border-l-blue-500',
  indigo: 'border-l-indigo-600 dark:border-l-indigo-500',
  emerald: 'border-l-emerald-600 dark:border-l-emerald-500'
}

/**
 * Gösterge Paneli (`ActiveDosyaCard`) ve Dosya Detay (`DosyaMerkeziView`) arasında
 * paylaşılan, light/dark tema uyumlu ortak dosya özet kartı.
 * Bulunduğu ekrana göre `breadcrumb`, `badges`, `meta`, `quickLinks` ve `actions`
 * prop'ları ile esnek biçimde yapılandırılır.
 */
export const DossierHeroCard: React.FC<DossierHeroCardProps> = ({
  breadcrumb,
  badges,
  title,
  meta,
  quickLinks,
  costLabel = 'Yaklaşık Maliyet',
  costFormatted,
  costAction,
  progressPercent,
  progressLabel,
  actions,
  accentTone = 'blue',
  className
}) => {
  const showCostBox = Boolean(costFormatted) || Boolean(costAction) || progressPercent !== undefined

  return (
    <section
      className={cn(
        'relative overflow-hidden rounded-2xl border border-slate-200/90 border-l-4 bg-gradient-to-br from-white via-slate-50/70 to-blue-50/40 p-5 text-slate-900 shadow-sm transition-colors md:p-6',
        'dark:border-slate-800 dark:from-slate-900 dark:via-slate-900 dark:to-blue-950/25 dark:text-slate-100',
        ACCENT_CLASSES[accentTone],
        className
      )}
    >
      {/* Hafif tema-uyumlu ambiyans */}
      <div className="pointer-events-none absolute -right-20 -top-24 size-64 rounded-full bg-blue-500/[0.06] blur-3xl dark:bg-blue-500/15" />
      <div className="pointer-events-none absolute -bottom-24 left-1/3 size-56 rounded-full bg-indigo-500/[0.05] blur-3xl dark:bg-indigo-500/10" />

      <div className="relative z-10 flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
        {/* Sol: Kimlik, Başlık, Meta ve Hızlı Geçişler */}
        <div className="min-w-0 flex-1 space-y-2.5">
          {breadcrumb && <div className="text-xs text-slate-500 dark:text-slate-400">{breadcrumb}</div>}

          {badges && <div className="flex flex-wrap items-center gap-2">{badges}</div>}

          <h2 className="text-xl font-bold leading-snug tracking-tight text-slate-900 dark:text-white md:text-2xl line-clamp-2">
            {title}
          </h2>

          {meta && (
            <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-600 dark:text-slate-300">
              {meta}
            </div>
          )}

          {quickLinks && <div className="flex flex-wrap items-center gap-2 pt-1">{quickLinks}</div>}
        </div>

        {/* Sağ: Yaklaşık Maliyet Metriği & Ekrana Özel Aksiyonlar */}
        {(showCostBox || actions) && (
          <div className="flex w-full shrink-0 flex-col gap-3 lg:w-auto lg:items-end">
            {showCostBox && (
              <div className="rounded-xl border border-slate-200/80 bg-white/85 px-4 py-3 shadow-2xs backdrop-blur-sm dark:border-slate-700/80 dark:bg-slate-800/70 lg:min-w-[260px] lg:text-right">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  {costLabel}
                </div>
                {costFormatted && (
                  <div className="mt-0.5 text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
                    {costFormatted}
                  </div>
                )}
                {costAction && <div className="mt-2">{costAction}</div>}
                {progressPercent !== undefined && (
                  <div className="mt-2 flex items-center gap-2 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                      <i
                        className="block h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all"
                        style={{ width: `${Math.max(0, Math.min(100, progressPercent))}%` }}
                      />
                    </div>
                    {progressLabel && <span className="tabular-nums">{progressLabel}</span>}
                  </div>
                )}
              </div>
            )}

            {actions && (
              <div className="flex flex-wrap items-center gap-2 lg:justify-end">{actions}</div>
            )}
          </div>
        )}
      </div>
    </section>
  )
}
