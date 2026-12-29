import React from 'react'
import { ArrowRight, PartyPopper } from 'lucide-react'
import { STAGES, UI_TEXTS } from '../belgeEngine'
import { RequirementBadges } from './RequirementBadges'
import type { HeroCardProps } from '../types'

export function HeroCard({
  docEval,
  finished,
  activeDocKeys,
  onOpenDrawer,
  onSelectDocKey,
  onExecuteHero
}: HeroCardProps): React.JSX.Element | null {
  if (finished) {
    return (
      <section className="motion-safe:animate-in motion-safe:fade-in rounded-2xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/20 p-6 text-center space-y-2">
        <PartyPopper className="w-8 h-8 mx-auto text-emerald-600 dark:text-emerald-400" />
        <h2 className="text-base font-extrabold text-slate-900 dark:text-slate-100">
          {UI_TEXTS.allMandatoryDoneTitle}
        </h2>
        <p className="text-xs text-slate-600 dark:text-slate-400">
          {UI_TEXTS.allMandatoryDoneSubtitle}
        </p>
      </section>
    )
  }

  if (!docEval) return null

  const totalNeeds = docEval.node.needs.length
  const missingCount = docEval.hardMissing.length + docEval.softMissing.length
  const satisfiedCount = Math.max(0, totalNeeds - missingCount)
  const reqPct = totalNeeds > 0 ? Math.round((satisfiedCount / totalNeeds) * 100) : 100
  const stageMeta = STAGES.find((s) => s.step === docEval.node.stage)

  const hasHardMissing = docEval.hardMissing.length > 0
  const hasSoftMissing = docEval.softMissing.length > 0

  const primaryLabel = hasHardMissing
    ? UI_TEXTS.buttons.fillMissing
    : hasSoftMissing
      ? UI_TEXTS.buttons.createWithoutSoft
      : `${UI_TEXTS.buttons.createReady} (+${docEval.node.xp} XP)`

  const handlePrimaryClick = (): void => {
    if (hasHardMissing) {
      const firstDataNeed = docEval.hardMissing.find((m) => m.need.kind === 'data')
      const fieldId = firstDataNeed?.need.kind === 'data' ? firstDataNeed.need.id : null
      onOpenDrawer(fieldId)
      return
    }
    onExecuteHero(docEval)
  }

  return (
    <section
      key={docEval.node.key}
      className="motion-safe:animate-in motion-safe:fade-in rounded-2xl border-2 border-indigo-300 dark:border-indigo-700 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4 shadow-xs"
    >
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <p className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
            {UI_TEXTS.heroEyebrow}
            {stageMeta ? ` · ${stageMeta.label}` : ''}
          </p>
          <span className="text-[11px] font-semibold tabular-nums text-slate-500 dark:text-slate-400">
            {totalNeeds} şartın {satisfiedCount}&apos;i tamam
          </span>
        </div>

        <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-slate-100">
          {docEval.node.title}
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-400">{docEval.node.hint}</p>
      </div>

      {/* Şart ilerleme çubuğu */}
      <div
        className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden"
        role="progressbar"
        aria-label="Belge önşart ilerlemesi"
        aria-valuenow={reqPct}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className={`h-full motion-safe:transition-[width] motion-safe:duration-300 ${
            hasHardMissing ? 'bg-indigo-500' : hasSoftMissing ? 'bg-amber-500' : 'bg-emerald-500'
          }`}
          style={{ width: `${reqPct}%` }}
        />
      </div>

      {/* Önşart rozetleri (buton değil, küçük rozetler) */}
      <RequirementBadges
        docEval={docEval}
        activeDocKeys={activeDocKeys}
        onSelectDataBadge={(fieldId) => onOpenDrawer(fieldId)}
        onSelectDocBadge={(docKey) => onSelectDocKey(docKey)}
      />

      {/* Tek ana buton */}
      <div>
        <button
          type="button"
          onClick={handlePrimaryClick}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold bg-indigo-600 hover:bg-indigo-700 text-white transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-indigo-500 shadow-xs"
        >
          <span>{primaryLabel}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </section>
  )
}
