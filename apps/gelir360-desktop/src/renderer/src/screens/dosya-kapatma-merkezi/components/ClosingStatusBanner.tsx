import React from "react";
import { AlertTriangle, CheckCircle2, X } from "lucide-react";

interface ClosingStatusBannerProps {
  error: string | null;
  statusMessage: string | null;
  onDismissError: () => void;
  onDismissStatus: () => void;
}

export function ClosingStatusBanner({
  error,
  statusMessage,
  onDismissError,
  onDismissStatus,
}: ClosingStatusBannerProps): React.JSX.Element | null {
  if (!error && !statusMessage) return null;

  return (
    <>
      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 px-4 py-2.5 text-xs font-semibold text-rose-800 dark:text-rose-200 flex items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
            <span className="truncate">{error}</span>
          </div>
          <button
            type="button"
            onClick={onDismissError}
            aria-label="Hata mesajını kapat"
            className="p-0.5 rounded hover:bg-rose-100 dark:hover:bg-rose-900/50 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
      {statusMessage && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 px-4 py-2.5 text-xs font-semibold text-emerald-800 dark:text-emerald-200 flex items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2 min-w-0">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span className="truncate">{statusMessage}</span>
          </div>
          <button
            type="button"
            onClick={onDismissStatus}
            aria-label="Bilgi mesajını kapat"
            className="p-0.5 rounded hover:bg-emerald-100 dark:hover:bg-emerald-900/50 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </>
  );
}
