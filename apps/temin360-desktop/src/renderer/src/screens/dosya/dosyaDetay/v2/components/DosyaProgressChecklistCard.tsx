import React, { useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  Circle,
  Loader2,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { cn } from "../../../../../utils/cn";
import {
  type DossierProgressEvaluationInput,
  evaluateDossierProgress,
  parseProgressChecklist,
  persistProgressChecklistAndStage,
  type ProgressChecklistMap,
} from "../../../../system/takip/components/dossierProgress";
import { getKanbanStageDef } from "../../../../system/takip/components/kanbanStages";

export interface DosyaProgressChecklistCardProps {
  dosyaId?: number | null;
  teminNo?: string | null;
  rawSablonTercihleri?: unknown;
  evaluationInput: DossierProgressEvaluationInput;
  disabled?: boolean;
  onStageSynced?: (stageId: number, status: string, score: number) => void;
}

export function DosyaProgressChecklistCard({
  dosyaId,
  teminNo,
  rawSablonTercihleri,
  evaluationInput,
  disabled = false,
  onStageSynced,
}: DosyaProgressChecklistCardProps): React.JSX.Element {
  const queryClient = useQueryClient();
  const [busyItemId, setBusyItemId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [localChecklist, setLocalChecklist] =
    useState<ProgressChecklistMap | null>(null);

  const parsedChecklist = useMemo(
    () => parseProgressChecklist(rawSablonTercihleri),
    [rawSablonTercihleri],
  );

  useEffect(() => {
    setLocalChecklist(null);
  }, [dosyaId, rawSablonTercihleri]);

  const effectiveChecklist = localChecklist ?? parsedChecklist;

  const progress = useMemo(
    () => evaluateDossierProgress(evaluationInput, effectiveChecklist),
    [evaluationInput, effectiveChecklist],
  );

  const targetStageDef = getKanbanStageDef(progress.targetStageId);

  const handleToggleItem = async (itemId: string, currentDone: boolean): Promise<void> => {
    if (!dosyaId || disabled || busyItemId) return;

    const nextDone = !currentDone;
    const nextChecklist: ProgressChecklistMap = {
      ...effectiveChecklist,
      [itemId]: nextDone,
    };

    const nextEval = evaluateDossierProgress(evaluationInput, nextChecklist);
    setLocalChecklist(nextChecklist);
    setBusyItemId(itemId);
    setErrorMsg(null);

    try {
      const res = await persistProgressChecklistAndStage({
        dosyaId,
        nextChecklist,
        score: nextEval.score,
        targetStageId: nextEval.targetStageId,
        targetStatus: nextEval.targetStatus,
        teminNo,
        queryClient,
      });

      if (!res.success) {
        setLocalChecklist(null);
        setErrorMsg(res.error || "İlerleme kaydedilemedi.");
        window.setTimeout(() => setErrorMsg(null), 4000);
        return;
      }

      onStageSynced?.(
        nextEval.targetStageId,
        nextEval.targetStatus,
        nextEval.score,
      );
    } catch (err) {
      setLocalChecklist(null);
      setErrorMsg(err instanceof Error ? err.message : "İlerleme kaydedilemedi.");
      window.setTimeout(() => setErrorMsg(null), 4000);
    } finally {
      setBusyItemId(null);
    }
  };

  const handleResetToAuto = async (): Promise<void> => {
    if (!dosyaId || disabled || busyItemId) return;
    const nextChecklist: ProgressChecklistMap = {};
    const nextEval = evaluateDossierProgress(evaluationInput, nextChecklist);
    setLocalChecklist(nextChecklist);
    setBusyItemId("__reset__");
    setErrorMsg(null);

    try {
      const res = await persistProgressChecklistAndStage({
        dosyaId,
        nextChecklist,
        score: nextEval.score,
        targetStageId: nextEval.targetStageId,
        targetStatus: nextEval.targetStatus,
        teminNo,
        queryClient,
        reason: `#${teminNo || dosyaId} ilerleme maddeleri otomatiğe sıfırlandı (${nextEval.score}/100).`,
      });
      if (!res.success) {
        setLocalChecklist(null);
        setErrorMsg(res.error || "Sıfırlama başarısız.");
        window.setTimeout(() => setErrorMsg(null), 4000);
        return;
      }
      onStageSynced?.(
        nextEval.targetStageId,
        nextEval.targetStatus,
        nextEval.score,
      );
    } catch (err) {
      setLocalChecklist(null);
      setErrorMsg(err instanceof Error ? err.message : "Sıfırlama başarısız.");
      window.setTimeout(() => setErrorMsg(null), 4000);
    } finally {
      setBusyItemId(null);
    }
  };

  const barColorClass =
    progress.targetStageId === 4
      ? "bg-emerald-500"
      : progress.targetStageId === 3
        ? "bg-purple-500"
        : progress.targetStageId === 2
          ? "bg-blue-500"
          : "bg-amber-500";

  return (
    <div className="mt-4 rounded-xl border border-slate-200/90 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-800/30">
      {/* Header & Score Summary */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <Sparkles className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0" />
          <div className="min-w-0">
            <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100">
              İlerleme Maddeleri &amp; Otomatik Aşama Puanı
            </h3>
            <p className="text-[10.5px] text-slate-500 dark:text-slate-400">
              Yapıldı / yapılmadı durumuna göre puan hesaplanır ve Kanban aşaması otomatik güncellenir.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {progress.hasManualOverrides && !disabled && (
            <button
              type="button"
              disabled={busyItemId !== null}
              onClick={() => void handleResetToAuto()}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[10px] font-bold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50"
              title="Elle değiştirilen maddeleri temizleyip gerçek verilere göre yeniden hesapla"
            >
              {busyItemId === "__reset__" ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <RotateCcw className="h-3 w-3" />
              )}
              <span>Otomatiğe Sıfırla</span>
            </button>
          )}
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10.5px] font-bold",
              targetStageDef.pillColor,
            )}
          >
            <span className={cn("h-1.5 w-1.5 rounded-full", targetStageDef.dotColor)} />
            <span>Otomatik: {targetStageDef.title}</span>
          </span>
          <span className="font-mono text-xs font-black text-slate-900 dark:text-white">
            {progress.score} / {progress.maxScore} puan
          </span>
        </div>
      </div>

      {/* Animated Score Progress Bar */}
      <div className="mb-3">
        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700/80">
          <div
            className={cn(
              "h-full rounded-full transition-all duration-300 ease-out",
              barColorClass,
            )}
            style={{ width: `${Math.min(100, Math.max(0, progress.score))}%` }}
            role="progressbar"
            aria-valuenow={progress.score}
            aria-valuemin={0}
            aria-valuemax={progress.maxScore}
            aria-label="Dosya ilerleme puanı"
          />
        </div>
        <div className="mt-1 flex items-center justify-between text-[10px] font-semibold text-slate-400 dark:text-slate-500">
          <span>0–24: Hazırlıkta</span>
          <span>25–49: Teklif Toplanıyor</span>
          <span>50–99: Onayda</span>
          <span>100: Tamamlandı</span>
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="mb-2.5 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-semibold text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300"
        >
          {errorMsg}
        </div>
      )}

      {/* Checklist Grid by Stage */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {progress.stageBreakdown.map((stage) => {
          const stageItems = progress.items.filter((i) => i.stageId === stage.stageId);
          return (
            <div
              key={stage.stageId}
              className="rounded-xl border border-slate-200/80 bg-white p-2.5 dark:border-slate-700/70 dark:bg-slate-900"
            >
              <div className="flex items-center justify-between mb-1.5 px-1">
                <span className="text-[11px] font-extrabold text-slate-700 dark:text-slate-200">
                  {stage.stageId}. {stage.title}
                </span>
                <span className="font-mono text-[10px] font-bold text-slate-500 dark:text-slate-400">
                  {stage.earnedPoints}/{stage.maxPoints}p
                </span>
              </div>

              <div className="flex flex-col gap-1">
                {stageItems.map((item) => {
                  const isBusy = busyItemId === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={disabled || busyItemId !== null || !dosyaId}
                      aria-pressed={item.done}
                      onClick={() => void handleToggleItem(item.id, item.done)}
                      title={item.description}
                      className={cn(
                        "flex w-full items-center gap-2 rounded-lg border px-2 py-1.5 text-left transition-all",
                        item.done
                          ? "border-emerald-200 bg-emerald-50/70 text-emerald-900 dark:border-emerald-800/50 dark:bg-emerald-950/30 dark:text-emerald-200"
                          : "border-slate-200/80 bg-slate-50/50 text-slate-700 hover:border-blue-300 hover:bg-blue-50/40 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-300 dark:hover:border-blue-500/40",
                        disabled || !dosyaId
                          ? "cursor-not-allowed opacity-70"
                          : "cursor-pointer",
                      )}
                    >
                      {isBusy ? (
                        <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-blue-600" />
                      ) : item.done ? (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <Circle className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      )}
                      <span
                        className={cn(
                          "min-w-0 flex-1 truncate text-[11px] font-semibold",
                          item.done && "line-through decoration-emerald-500/40",
                        )}
                      >
                        {item.title}
                      </span>
                      <span
                        className={cn(
                          "shrink-0 rounded px-1 py-0.5 text-[9px] font-bold uppercase",
                          item.isManual
                            ? "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300"
                            : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400",
                        )}
                      >
                        {item.isManual ? "Elle" : "Oto"}
                      </span>
                      <span className="shrink-0 font-mono text-[10px] font-bold text-slate-500 dark:text-slate-400">
                        +{item.points}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
