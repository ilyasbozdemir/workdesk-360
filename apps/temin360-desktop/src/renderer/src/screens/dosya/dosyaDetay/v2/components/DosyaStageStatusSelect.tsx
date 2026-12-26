import React, { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Check, ChevronDown, Loader2 } from "lucide-react";
import { cn } from "../../../../../utils/cn";
import {
  getKanbanStageDef,
  KANBAN_STAGES,
  normalizeKanbanStageId,
  persistDossierKanbanStage,
} from "../../../../system/takip/components/kanbanStages";

export interface DosyaStageStatusSelectProps {
  dosyaId?: number | null;
  teminNo?: string | null;
  currentStageNo?: number | null;
  isCompleted?: boolean;
  disabled?: boolean;
  disabledTitle?: string;
  size?: "sm" | "md";
  align?: "left" | "right";
  className?: string;
  onChanged?: (stageId: number, status: string) => void;
}

export function DosyaStageStatusSelect({
  dosyaId,
  teminNo,
  currentStageNo,
  isCompleted = false,
  disabled = false,
  disabledTitle = "Dosya kilitli olduğu için aşama değiştirilemez",
  size = "sm",
  align = "left",
  className,
  onChanged,
}: DosyaStageStatusSelectProps): React.JSX.Element {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [optimisticStage, setOptimisticStage] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const propStage = normalizeKanbanStageId(
    currentStageNo,
    isCompleted ? "tamamlandi" : "devam_ediyor",
  );
  const activeStageId = optimisticStage ?? propStage;
  const activeStage = getKanbanStageDef(activeStageId);

  useEffect(() => {
    setOptimisticStage(null);
  }, [dosyaId, propStage]);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent): void => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent): void => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const handleSelectStage = async (targetStageId: number): Promise<void> => {
    if (!dosyaId || busy || disabled) return;
    setOpen(false);
    if (targetStageId === activeStageId) return;

    setOptimisticStage(targetStageId);
    setBusy(true);
    setErrorMsg(null);

    try {
      const res = await persistDossierKanbanStage({
        dosyaId,
        targetStageId,
        teminNo,
        queryClient,
        source: "Dosya Detayı",
      });
      if (!res.success) {
        setOptimisticStage(null);
        setErrorMsg(res.error || "Aşama güncellenemedi");
        window.setTimeout(() => setErrorMsg(null), 4000);
        return;
      }
      onChanged?.(targetStageId, res.status);
    } catch (err) {
      setOptimisticStage(null);
      setErrorMsg(
        err instanceof Error ? err.message : "Aşama güncellenemedi",
      );
      window.setTimeout(() => setErrorMsg(null), 4000);
    } finally {
      setBusy(false);
    }
  };

  const isDisabled = disabled || busy || !dosyaId;

  return (
    <div ref={containerRef} className={cn("relative inline-block", className)}>
      <button
        type="button"
        disabled={isDisabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Dosya durumu: ${activeStage.title}. Değiştirmek için tıklayın.`}
        title={disabled ? disabledTitle : "Dosya aşamasını (Kanban durumu) değiştir"}
        onClick={() => setOpen((prev) => !prev)}
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full border font-bold transition-all active:scale-95",
          size === "sm"
            ? "px-2.5 py-0.5 text-[10px]"
            : "px-3 py-1 text-[11px]",
          activeStage.pillColor,
          isDisabled ? "cursor-not-allowed opacity-70" : "cursor-pointer",
        )}
      >
        {busy ? (
          <Loader2 className="h-3 w-3 animate-spin" />
        ) : (
          <span
            className={cn("h-1.5 w-1.5 rounded-full", activeStage.dotColor)}
          />
        )}
        <span>{activeStage.title}</span>
        {!disabled && (
          <ChevronDown
            className={cn(
              "h-3 w-3 opacity-70 transition-transform",
              open && "rotate-180",
            )}
          />
        )}
      </button>

      {errorMsg && (
        <span
          role="alert"
          className="ml-2 text-[10px] font-semibold text-rose-600 dark:text-rose-400"
        >
          {errorMsg}
        </span>
      )}

      {open && (
        <div
          role="listbox"
          aria-label="Dosya aşamaları"
          className={cn(
            "absolute z-50 mt-1.5 w-64 overflow-hidden rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-slate-700 dark:bg-slate-900",
            align === "right" ? "right-0" : "left-0",
          )}
        >
          <div className="px-2.5 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            Dosya Durumu (Kanban Aşaması)
          </div>
          <div className="flex flex-col gap-0.5">
            {KANBAN_STAGES.map((stage) => {
              const isSelected = stage.stageId === activeStageId;
              return (
                <button
                  key={stage.stageId}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => void handleSelectStage(stage.stageId)}
                  className={cn(
                    "flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors cursor-pointer",
                    isSelected
                      ? "bg-slate-100 dark:bg-slate-800"
                      : "hover:bg-slate-50 dark:hover:bg-slate-800/60",
                  )}
                >
                  <span
                    className={cn(
                      "flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[11px] font-black",
                      stage.badgeColor,
                    )}
                  >
                    {stage.stageId}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                        {stage.title}
                      </span>
                    </div>
                    <span className="block truncate text-[10px] text-slate-500 dark:text-slate-400">
                      {stage.subtitle}
                    </span>
                  </div>
                  {isSelected && (
                    <Check className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
