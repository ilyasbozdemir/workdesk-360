import React from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  CheckCircle2,
  FolderOpen,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { PROCUREMENT_TYPES, titleOf, UI_TEXTS } from "../belgeEngine";
import { getStageNavItems } from "../dosyaBelgeAdapter";
import type { TopBarProps } from "../types";

export function TopBar({
  dosyaId,
  ctx,
  evals,
  heroDocKey,
  xpInfo,
  achievements,
  chronology,
  notice,
  adapterMode = "live",
  isRefreshing,
  onNavigateBack,
  onNavigateStage,
  onChangeAlimTuru,
  onRefresh,
}: TopBarProps): React.JSX.Element {
  const stages = getStageNavItems();
  const active = evals.filter((e) => e.status !== "forbidden");
  const savedCount = active.filter((e) => e.status === "saved").length;
  const pct = active.length
    ? Math.round((savedCount / active.length) * 100)
    : 0;
  const heroEval = evals.find((e) => e.node.key === heroDocKey);

  return (
    <header className="shrink-0 px-3 sm:px-4 pt-1.5 pb-2 border-b border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-slate-950/90 backdrop-blur-xs">
      <div className="max-w-[1320px] mx-auto space-y-2">
        {/* Üst satır: geri dönüş, dosya adı, mod & XP */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={onNavigateBack}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{UI_TEXTS.backButtonLabel}</span>
          </button>

          <div className="min-w-0 flex-1">
            <h1 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-slate-100 flex items-center gap-2 flex-wrap">
              <FolderOpen className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
              <span className="truncate">{UI_TEXTS.screenTitle}</span>
              {dosyaId && (
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300">
                  {ctx.dosyaNo ? `${ctx.dosyaNo} · #${dosyaId}` : `#${dosyaId}`}
                </span>
              )}
            </h1>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {ctx.konu} · {PROCUREMENT_TYPES[ctx.alimTuru]}
              {ctx.harcamaBirimi ? ` · ${ctx.harcamaBirimi}` : ""}
            </p>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {adapterMode === "mock" && (
              <select
                value={ctx.alimTuru}
                onChange={(e) =>
                  onChangeAlimTuru(e.target.value as typeof ctx.alimTuru)}
                aria-label="Alım türü seçimi"
                className="rounded-lg text-xs border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 px-2 py-1.5"
              >
                {(Object.keys(PROCUREMENT_TYPES) as Array<
                  keyof typeof PROCUREMENT_TYPES
                >).map(
                  (t) => (
                    <option key={t} value={t}>
                      {PROCUREMENT_TYPES[t]}
                    </option>
                  ),
                )}
              </select>
            )}

            <button
              type="button"
              onClick={onRefresh}
              disabled={isRefreshing}
              title={adapterMode === "live"
                ? "Veriyi yenile"
                : "Süreci sıfırla"}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer disabled:opacity-50"
              aria-label={adapterMode === "live"
                ? "Veriyi yenile"
                : "Süreci sıfırla"}
            >
              <RotateCcw
                className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin" : ""}`}
              />
            </button>
          </div>
        </div>

        {/* Orta satır: 4 aşama sayacı + genel ilerleme + seviye/XP + başarımlar */}
        <div className="grid gap-2 lg:grid-cols-[minmax(0,1fr)_auto] items-center">
          <ol className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            {stages.map((s) => {
              const inStage = active.filter((e) => e.node.stage === s.step);
              const doneInStage = inStage.filter((e) =>
                e.status === "saved"
              ).length;
              const isCurrent = heroEval?.node.stage === s.step;
              const complete = inStage.length > 0 &&
                doneInStage === inStage.length;

              return (
                <li key={s.step}>
                  <button
                    type="button"
                    onClick={() => onNavigateStage(s.route)}
                    className={`w-full text-left rounded-xl border px-2.5 py-1.5 transition-colors cursor-pointer ${
                      isCurrent
                        ? "border-indigo-400 bg-indigo-50/80 dark:bg-indigo-950/35 dark:border-indigo-700"
                        : "border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/70"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 text-[11px] font-bold text-slate-800 dark:text-slate-100">
                      <span className="truncate flex items-center gap-1">
                        {complete && (
                          <CheckCircle2 className="w-3 h-3 text-emerald-500 shrink-0" />
                        )}
                        <span>
                          {s.step}. {s.label}
                        </span>
                      </span>
                      <span className="tabular-nums text-[10px] text-slate-500 dark:text-slate-400 shrink-0">
                        {doneInStage}/{inStage.length} belge
                      </span>
                    </div>
                  </button>
                </li>
              );
            })}
          </ol>

          {/* Seviye + XP + Başarım rozetleri */}
          <div className="flex flex-wrap items-center gap-2.5 text-[11px]">
            <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl px-2.5 py-1">
              <span className="inline-flex items-center gap-1 font-extrabold text-indigo-700 dark:text-indigo-300">
                <Sparkles className="w-3 h-3" />
                Sv.{xpInfo.level} · {xpInfo.xp} XP
              </span>
              <div
                className="w-16 h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden"
                role="progressbar"
                aria-label="Seviye ilerlemesi"
                aria-valuenow={xpInfo.progressPct}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div
                  className="h-full bg-indigo-500 motion-safe:transition-[width] motion-safe:duration-300"
                  style={{ width: `${xpInfo.progressPct}%` }}
                />
              </div>
            </div>

            {achievements.length > 0 && (
              <div className="flex items-center gap-1 overflow-x-auto max-w-full">
                {achievements.map((ach) => (
                  <span
                    key={ach.id}
                    title={ach.description}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800 shrink-0"
                  >
                    <Award className="w-3 h-3 shrink-0" />
                    <span>{ach.title}</span>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Genel ilerleme çubuğu */}
        <div className="flex items-center gap-2">
          <div
            className="flex-1 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden"
            role="progressbar"
            aria-label="Genel dosya ilerlemesi"
            aria-valuenow={pct}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className="h-full bg-emerald-500 motion-safe:transition-[width] motion-safe:duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>
          <span className="text-[11px] font-bold tabular-nums text-slate-600 dark:text-slate-300">
            {savedCount}/{active.length} · %{pct}
          </span>
        </div>

        {/* Tarih / kronoloji uyarısı */}
        {chronology.length > 0 && (
          <div className="rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50/70 dark:bg-amber-950/30 px-3 py-1.5 text-[11px] text-amber-800 dark:text-amber-200 flex items-center gap-2">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span>
              {chronology
                .map((i) =>
                  `${titleOf(i.earlier)} tarihi ${
                    titleOf(i.later)
                  } sonrası görünüyor`
                )
                .join(" · ")}
            </span>
          </div>
        )}

        {/* Tek bildirim mesajı */}
        {notice && (
          <div
            role="status"
            aria-live="polite"
            className="motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-1 rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 px-3 py-1.5 text-xs font-medium text-emerald-800 dark:text-emerald-200 flex items-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{notice}</span>
          </div>
        )}
      </div>
    </header>
  );
}
