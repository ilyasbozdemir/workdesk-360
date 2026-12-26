import React, { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Lock,
  LockOpen,
  Printer,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import {
  printerPreferenceService,
  type PrintJobRecord,
} from "../../../services/print/PrinterPreferenceService";
import { usePrintQueueStore } from "../../../store/printQueueStore";
import { APP_ROUTES } from "../../../constants/routeConstants";
import { cn } from "../../../utils/cn";

interface ActiveDosyaDenetimCardProps {
  activeDosyaId: number;
  activeDosya: any;
  navigate: (opts: any) => void;
}

export const ActiveDosyaDenetimCard: React.FC<ActiveDosyaDenetimCardProps> = ({
  activeDosyaId,
  activeDosya,
  navigate,
}) => {
  const queryClient = useQueryClient();
  const queueItems = usePrintQueueStore((s) => s.items);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [isUpdatingLock, setIsUpdatingLock] = useState(false);
  const [lockOverride, setLockOverride] = useState<{
    dosyaId: number;
    locked: boolean;
  } | null>(null);
  const [lockError, setLockError] = useState<string | null>(null);

  // Aktif dosyaya ait yazdırma kuyruğu ve geçmişi
  const dossierQueueItems = useMemo(
    () => queueItems.filter((item) => item.dosyaId === activeDosyaId),
    [queueItems, activeDosyaId],
  );

  const jobHistory = useMemo<PrintJobRecord[]>(
    () =>
      printerPreferenceService
        .getJobHistory()
        .filter((job) => job.dosyaId === activeDosyaId)
        .sort(
          (a, b) =>
            new Date(b.islemZamani).getTime() -
            new Date(a.islemZamani).getTime(),
        ),
    [activeDosyaId],
  );

  const printedCount = useMemo(
    () =>
      dossierQueueItems.filter((q) => q.status === "printed").length +
      jobHistory.filter((j) => j.durum === "spooler_submitted").length,
    [dossierQueueItems, jobHistory],
  );

  const pendingCount = useMemo(
    () =>
      dossierQueueItems.filter((q) => q.status === "ready_to_print").length +
      jobHistory.filter((j) => j.durum === "pending").length,
    [dossierQueueItems, jobHistory],
  );

  const failedCount = useMemo(
    () => jobHistory.filter((j) => j.durum === "failed").length,
    [jobHistory],
  );

  const stage = Number(activeDosya?.durum_asama_id || 1);
  const isCompleted = stage >= 5 || activeDosya?.status === "tamamlandi";
  const isLocked =
    lockOverride?.dosyaId === activeDosyaId
      ? lockOverride.locked
      : Number(activeDosya?.is_locked || 0) === 1;

  const handleToggleLock = async (): Promise<void> => {
    const ipc = (window as any).electron?.ipcRenderer;
    if (!ipc || !activeDosyaId || isUpdatingLock) return;

    const nextLocked = !isLocked;
    setLockError(null);
    setIsUpdatingLock(true);
    try {
      const res = await ipc.invoke(
        "db:run",
        "UPDATE DATA_TeminDosyasi SET is_locked = ?, lock_reason = ?, updated_at = ? WHERE id = ?",
        [
          nextLocked ? 1 : 0,
          nextLocked ? "Denetim ve veri bütünlüğü kilidi" : null,
          new Date().toISOString(),
          activeDosyaId,
        ],
      );
      if (res && res.success === false) {
        setLockError(res.error || "Kilit durumu güncellenemedi.");
        return;
      }
      setLockOverride({ dosyaId: activeDosyaId, locked: nextLocked });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["dosyalar"] }),
        queryClient.invalidateQueries({
          queryKey: ["active_dosya_summary_home", activeDosyaId],
        }),
      ]);
    } catch (err: any) {
      setLockError(err?.message || "Kilit durumu güncellenemedi.");
    } finally {
      setIsUpdatingLock(false);
    }
  };

  const handleToggleCompleted = async (): Promise<void> => {
    const ipc = (window as any).electron?.ipcRenderer;
    if (!ipc || !activeDosyaId || isUpdatingStatus) return;

    setIsUpdatingStatus(true);
    try {
      if (isCompleted) {
        await ipc.invoke(
          "db:run",
          "UPDATE DATA_TeminDosyasi SET durum_asama_id = 4, status = 'devam_ediyor', updated_at = ? WHERE id = ?",
          [new Date().toISOString(), activeDosyaId],
        );
      } else {
        await ipc.invoke(
          "db:run",
          "UPDATE DATA_TeminDosyasi SET durum_asama_id = 5, status = 'tamamlandi', updated_at = ? WHERE id = ?",
          [new Date().toISOString(), activeDosyaId],
        );
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["dosyalar"] }),
        queryClient.invalidateQueries({
          queryKey: ["active_dosya_summary_home", activeDosyaId],
        }),
      ]);
    } catch (err) {
      console.error("Dosya durumu güncellenemedi:", err);
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
      {/* Başlık ve Aksiyonlar */}
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-rose-500" />
            Denetim Masası Özeti & Yazdırma Durumu
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Bu dosyada hangi belgelerin yazdırıldığını ve tamamlanma durumunu
            takip edin.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isUpdatingLock}
            onClick={() => void handleToggleLock()}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-60",
              isLocked
                ? "border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-300"
                : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700",
            )}
            title={
              isLocked
                ? "Salt-okunur kilidi aç (düzenlemeye tekrar izin ver)"
                : "Dosyayı kilitle (kalem, teklif, belge ve fatura değişikliklerini engelle)"
            }
          >
            {isLocked ? (
              <>
                <LockOpen className="h-3.5 w-3.5" />
                <span>Kilidi Aç</span>
              </>
            ) : (
              <>
                <Lock className="h-3.5 w-3.5" />
                <span>Dosyayı Kilitle</span>
              </>
            )}
          </button>

          <button
            type="button"
            disabled={isUpdatingStatus}
            onClick={() => void handleToggleCompleted()}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-60",
              isCompleted
                ? "border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300"
                : "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300",
            )}
            title={
              isCompleted
                ? "Dosyayı tekrar aktif (devam ediyor) durumuna al"
                : "Dosyayı tamamlandı olarak işaretle (Denetim Masası ile senkron)"
            }
          >
            {isCompleted ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>Tekrar Aç</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>Tamamlandı İşaretle</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() =>
              navigate({
                to: APP_ROUTES.DENETIM_MASASI,
                search: { tab: "gecmis" } as any,
              })
            }
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
          >
            <span>Denetim Masası</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Durum Özeti Kutucukları */}
      <div className="grid grid-cols-3 gap-3 mb-4">
        <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/50 p-3 dark:border-emerald-500/20 dark:bg-emerald-500/10">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>Yazdırıldı</span>
          </div>
          <p className="mt-1 text-lg font-black text-emerald-800 dark:text-emerald-200">
            {printedCount}
          </p>
        </div>

        <div className="rounded-xl border border-amber-200/70 bg-amber-50/50 p-3 dark:border-amber-500/20 dark:bg-amber-500/10">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
            <Clock className="h-3.5 w-3.5" />
            <span>Bekliyor</span>
          </div>
          <p className="mt-1 text-lg font-black text-amber-800 dark:text-amber-200">
            {pendingCount}
          </p>
        </div>

        <div className="rounded-xl border border-rose-200/70 bg-rose-50/50 p-3 dark:border-rose-500/20 dark:bg-rose-500/10">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-rose-700 dark:text-rose-300">
            <XCircle className="h-3.5 w-3.5" />
            <span>Başarısız</span>
          </div>
          <p className="mt-1 text-lg font-black text-rose-800 dark:text-rose-200">
            {failedCount}
          </p>
        </div>
      </div>

      {/* Dosya Durum & Kilit Bilgi Notu */}
      <div
        className={cn(
          "mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-[11px]",
          isLocked
            ? "border-rose-200 bg-rose-50/70 text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200"
            : isCompleted
            ? "border-emerald-200 bg-emerald-50/60 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200"
            : "border-slate-200 bg-slate-50/70 text-slate-600 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-300",
        )}
      >
        <span className="font-medium flex items-center gap-1.5">
          {isLocked ? (
            <>
              <Lock className="h-3.5 w-3.5 shrink-0" />
              <span>
                Dosya salt-okunur kilitli: kalem, teklif, belge ve fatura
                değişiklikleri engelleniyor.
              </span>
            </>
          ) : isCompleted ? (
            "Bu dosya Denetim Masasında Tamamlandı olarak işaretli. İsterseniz ayrıca salt-okunur kilitleyebilirsiniz."
          ) : (
            "Dosya aktif ve düzenlemeye açık. Veri değişmesini önlemek için Dosyayı Kilitle butonunu kullanın."
          )}
        </span>
        <span className="shrink-0 font-bold">
          {isLocked ? "Kilitli" : isCompleted ? "Tamamlandı" : "Aktif"}
        </span>
      </div>

      {lockError && (
        <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {lockError}
        </div>
      )}

      {/* Son Yazdırma Kayıtları */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <Printer className="h-3.5 w-3.5" />
            Son Yazdırılan Belgeler ({jobHistory.length})
          </span>
          <button
            type="button"
            onClick={() =>
              navigate({
                to: APP_ROUTES.DENETIM_MASASI,
                search: { tab: "yazdirma" } as any,
              })
            }
            className="text-[11px] font-semibold text-blue-600 hover:text-blue-700 dark:text-blue-400 cursor-pointer"
          >
            Yazdırma Merkezine Git →
          </button>
        </div>

        {jobHistory.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 py-4 text-center text-xs text-slate-400 dark:border-slate-800">
            Bu dosya için henüz yazdırma kaydı bulunmuyor.
          </p>
        ) : (
          <div className="flex flex-col gap-2 max-h-56 overflow-y-auto">
            {jobHistory.slice(0, 6).map((job) => (
              <div
                key={job.jobId}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/50 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-800/30"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                    {job.belgeAdi}
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                    {job.yazici} · {job.nusha} nüsha ·{" "}
                    {new Date(job.islemZamani).toLocaleString("tr-TR")}
                    {job.reprintCount > 0 ? ` · Tekrar: ${job.reprintCount}` : ""}
                  </div>
                </div>
                <span
                  className={cn(
                    "shrink-0 rounded-md px-2 py-0.5 text-[10px] font-bold",
                    job.durum === "spooler_submitted"
                      ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300"
                      : job.durum === "failed"
                      ? "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300"
                      : "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300",
                  )}
                >
                  {job.durum === "spooler_submitted"
                    ? "Yazdırıldı"
                    : job.durum === "failed"
                    ? "Başarısız"
                    : "Bekliyor"}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
