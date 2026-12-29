import React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Lock,
  LockOpen,
  Printer,
  ShieldCheck,
} from "lucide-react";
import type { DossierClosingItem, DossierPrintSummary } from "../index.utils";
import { AktarimDurumBadge } from "../../dosyalar/components/Badges";

export function DossierFlags({
  item,
}: {
  item: DossierClosingItem;
}): React.JSX.Element {
  return (
    <>
      <AktarimDurumBadge
        kayitKaynagi={item.raw.kayit_kaynagi as string | null | undefined}
        kaynakKayitId={
          item.raw.kaynak_kayit_id as number | string | null | undefined
        }
        isLocked={item.isLocked ? 1 : 0}
        lockReason={item.lockReason}
      />
      {item.isPriorPeriod && !item.isClosed && !item.isLocked && (
        <span className="px-1.5 py-0.5 rounded-md bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200/70 dark:border-rose-800/60 text-[10px] font-bold whitespace-nowrap">
          Önceki Dönem
        </span>
      )}
      {item.isLocked && (
        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-slate-200/80 dark:bg-slate-700/80 text-slate-700 dark:text-slate-200 text-[10px] font-bold whitespace-nowrap">
          <Lock className="w-2.5 h-2.5" />
          Kilitli
        </span>
      )}
    </>
  );
}

export function DossierStatusBadge({
  item,
}: {
  item: DossierClosingItem;
}): React.JSX.Element {
  if (item.isLocked) {
    return (
      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/60 text-[11px] font-semibold">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        Kapatıldı &amp; Kilitli
      </span>
    );
  }
  if (item.isClosed) {
    return (
      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
        Kapatıldı (Kilitsiz)
      </span>
    );
  }
  if (item.missingItems.length > 0) {
    return (
      <div className="flex flex-wrap gap-1 max-w-xs">
        {item.missingItems.map((m) => (
          <span
            key={m}
            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800/60 text-[10px] font-semibold"
          >
            <AlertTriangle className="w-2.5 h-2.5 shrink-0" />
            {m}
          </span>
        ))}
      </div>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/60 text-[11px] font-semibold">
      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
      Kilide &amp; EKAP&apos;a Hazır
    </span>
  );
}

export function PrintStatusButton({
  pInfo,
  onClick,
  showLastDate = true,
}: {
  pInfo: DossierPrintSummary;
  onClick: () => void;
  showLastDate?: boolean;
}): React.JSX.Element {
  return (
    <button
      type="button"
      onClick={onClick}
      className="text-left group cursor-pointer"
      title="Yazdırma ve denetim merkezinde aç"
    >
      <div className="flex items-center gap-1.5 flex-wrap">
        <span
          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border transition-colors ${
            pInfo.printedCount > 0
              ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800 group-hover:bg-emerald-100 dark:group-hover:bg-emerald-900/50"
              : "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700 group-hover:bg-slate-200 dark:group-hover:bg-slate-700"
          }`}
        >
          <Printer className="w-3 h-3" />
          {pInfo.printedCount > 0
            ? `${pInfo.printedCount} yazdırıldı`
            : "Yazdırılmadı"}
        </span>
        {pInfo.readyCount > 0 && (
          <span className="px-1.5 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 text-[10px] font-semibold tabular-nums">
            {pInfo.readyCount} hazır
          </span>
        )}
        {pInfo.queuedCount > 0 && (
          <span className="px-1.5 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 text-[10px] font-semibold tabular-nums">
            {pInfo.queuedCount} kuyrukta
          </span>
        )}
      </div>
      {showLastDate && pInfo.lastPrintedAt && (
        <div className="text-[10px] text-slate-400 dark:text-slate-500 font-mono mt-0.5 tabular-nums">
          Son:{" "}
          {new Date(pInfo.lastPrintedAt).toLocaleString("tr-TR", {
            day: "2-digit",
            month: "2-digit",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
          })}
        </div>
      )}
    </button>
  );
}

export function EkapStatusControl({
  item,
  onEditEkap,
}: {
  item: DossierClosingItem;
  onEditEkap: (item: DossierClosingItem) => void;
}): React.JSX.Element {
  if (item.ekapNo && item.isEkapSent) {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[10px] font-bold font-mono tabular-nums whitespace-nowrap">
        <ShieldCheck className="w-3 h-3 shrink-0" />
        {item.ekapNo}
      </span>
    );
  }
  return (
    <button
      type="button"
      disabled={item.isLocked}
      onClick={() => onEditEkap(item)}
      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/50 dark:hover:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 text-[10px] font-bold cursor-pointer transition-colors disabled:opacity-40 whitespace-nowrap"
    >
      <ShieldCheck className="w-3 h-3" />
      <span>{item.ekapNo ? "Bildirimi İşaretle" : "EKAP No Gir"}</span>
    </button>
  );
}

export function DossierRowActions({
  item,
  isBusy,
  onOpenDossier,
  onOpenPrintCenter,
  onToggleLock,
  onCloseAndLock,
  fullWidth = false,
}: {
  item: DossierClosingItem;
  isBusy: boolean;
  onOpenDossier: (item: DossierClosingItem) => void;
  onOpenPrintCenter?: (item: DossierClosingItem) => void;
  onToggleLock: (item: DossierClosingItem) => void;
  onCloseAndLock: (item: DossierClosingItem) => void;
  fullWidth?: boolean;
}): React.JSX.Element {
  return (
    <div
      className={`inline-flex items-center gap-1.5 ${fullWidth ? "w-full" : ""}`}
    >
      {onOpenPrintCenter && (
        <button
          type="button"
          onClick={() => onOpenPrintCenter(item)}
          className="inline-flex items-center justify-center p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer transition-colors"
          title="Denetim Masası'nda aç"
          aria-label={`${item.teminNo} dosyasını Denetim Masası'nda aç`}
        >
          <Printer className="w-3.5 h-3.5 shrink-0" />
        </button>
      )}
      <button
        type="button"
        onClick={() => onOpenDossier(item)}
        className={`inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-bold cursor-pointer transition-colors ${
          fullWidth ? "flex-1" : ""
        }`}
        title={
          item.missingItems.length > 0 && !item.isLocked
            ? "Dosya detayında Eksikler sekmesini aç"
            : "Dosya detayını aç"
        }
      >
        <ExternalLink className="w-3 h-3 shrink-0" />
        <span>
          {item.missingItems.length > 0 && !item.isLocked
            ? "Eksikleri Gider"
            : "Dosyayı Aç"}
        </span>
      </button>

      {item.isLocked ? (
        <button
          type="button"
          disabled={isBusy}
          onClick={() => onToggleLock(item)}
          className={`inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 text-[11px] font-bold cursor-pointer transition-colors disabled:opacity-50 ${
            fullWidth ? "flex-1" : ""
          }`}
        >
          {isBusy ? (
            <Loader2 className="w-3 h-3 animate-spin shrink-0" />
          ) : (
            <LockOpen className="w-3 h-3 shrink-0" />
          )}
          <span>Kilidi Aç</span>
        </button>
      ) : (
        <button
          type="button"
          disabled={isBusy}
          onClick={() => onCloseAndLock(item)}
          className={`inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 text-[11px] font-bold cursor-pointer transition-colors disabled:opacity-50 ${
            fullWidth ? "flex-1" : ""
          }`}
        >
          {isBusy ? (
            <Loader2 className="w-3 h-3 animate-spin shrink-0" />
          ) : (
            <Lock className="w-3 h-3 shrink-0" />
          )}
          <span>Kapat &amp; Kilitle</span>
        </button>
      )}
    </div>
  );
}
