/* eslint-disable */
import React, { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  FileCheck,
  FileText,
  UploadCloud,
} from "lucide-react";
import { APP_ROUTES } from "../../../../constants/routeConstants";

export interface UretilenBelgeRow {
  id: number;
  belge_adi: string;
  is_signed: number;
  belge_tarihi?: string | null;
  updated_at?: string | null;
  sablon_kodu?: string | null;
}

interface TakipUretilenBelgelerWidgetProps {
  dbBelgeler: UretilenBelgeRow[];
  onToggleSign: (belgeId: number, currentState: number) => void;
  onOpenBelge?: (belge: UretilenBelgeRow) => void;
}

type SignFilter = "all" | "pending" | "signed";

function formatShortDate(raw?: string | null): string | null {
  if (!raw) return null;
  const s = String(raw).trim().slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const [y, m, d] = s.split("-");
    return `${d}.${m}.${y}`;
  }
  return s || null;
}

export function TakipUretilenBelgelerWidget({
  dbBelgeler,
  onToggleSign,
  onOpenBelge,
}: TakipUretilenBelgelerWidgetProps): React.JSX.Element {
  const [filter, setFilter] = useState<SignFilter>("all");

  const stats = useMemo(() => {
    const total = dbBelgeler.length;
    const signed = dbBelgeler.filter((b) => Boolean(b.is_signed)).length;
    const pending = total - signed;
    const pct = total > 0 ? Math.round((signed / total) * 100) : 0;
    return { total, signed, pending, pct };
  }, [dbBelgeler]);

  const filtered = useMemo(() => {
    if (filter === "signed") return dbBelgeler.filter((b) => Boolean(b.is_signed));
    if (filter === "pending") return dbBelgeler.filter((b) => !b.is_signed);
    return dbBelgeler;
  }, [dbBelgeler, filter]);

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.05),0_4px_12px_rgba(15,23,42,0.03)] dark:border-slate-700/70 dark:bg-slate-800/95 dark:shadow-none">
      {/* Başlık şeridi */}
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-3.5 py-2.5 dark:border-slate-700/70 dark:bg-slate-800/80">
        <div className="flex items-center gap-2 min-w-0">
          <i className="h-4 w-1 shrink-0 rounded-full bg-gradient-to-b from-blue-500 to-indigo-600" />
          <div className="min-w-0">
            <h3 className="flex items-center gap-1.5 text-[13px] font-bold tracking-tight text-slate-900 dark:text-white">
              <FileCheck className="h-3.5 w-3.5 shrink-0 text-indigo-500" />
              <span className="truncate">Üretilen Belgeler &amp; İmza Takibi</span>
            </h3>
          </div>
        </div>

        <Link
          to={APP_ROUTES.IMZALI_BELGELER as any}
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-700 ring-1 ring-inset ring-blue-200/70 transition-colors hover:bg-blue-100 cursor-pointer dark:bg-blue-950/50 dark:text-blue-300 dark:ring-blue-800/60 dark:hover:bg-blue-900/50"
          title="İmzalı evrak yükleme ve arşiv merkezine git"
        >
          <UploadCloud className="h-3.5 w-3.5" />
          <span>İmzalı Yükle</span>
        </Link>
      </header>

      <div className="p-3.5 space-y-3">
        {/* İlerleme ve filtre çubuğu */}
        {stats.total > 0 && (
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="font-medium text-slate-500 dark:text-slate-400">
                İmza tamamlama
              </span>
              <span className="font-bold tabular-nums text-slate-700 dark:text-slate-200">
                {stats.signed}/{stats.total} İmzalı (%{stats.pct})
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-700">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-300"
                style={{ width: `${stats.pct}%` }}
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              {([
                ["all", "Tümü", stats.total],
                ["pending", "Bekleyen", stats.pending],
                ["signed", "İmzalı", stats.signed],
              ] as const).map(([key, label, count]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilter(key)}
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset transition-colors cursor-pointer ${
                    filter === key
                      ? "bg-slate-900 text-white ring-slate-900 dark:bg-white dark:text-slate-900 dark:ring-white"
                      : "bg-slate-50 text-slate-600 ring-slate-200 hover:bg-slate-100 dark:bg-slate-900/60 dark:text-slate-300 dark:ring-slate-700"
                  }`}
                >
                  {label} <span className="tabular-nums opacity-75">{count}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Belge satırları */}
        {stats.total === 0
          ? (
            <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-6 text-center dark:border-slate-700 dark:bg-slate-900/40">
              <div className="grid size-9 place-items-center rounded-xl bg-white text-slate-400 ring-1 ring-slate-200 dark:bg-slate-800 dark:ring-slate-700">
                <FileText className="h-4 w-4" />
              </div>
              <div className="text-xs font-medium text-slate-600 dark:text-slate-300">
                Henüz üretilmiş veya yüklenmiş belge yok
              </div>
              <p className="text-[11px] text-slate-400 dark:text-slate-500">
                Üretilen belgeler ve yüklenen imzalı evraklar burada otomatik takip edilir.
              </p>
            </div>
          )
          : filtered.length === 0
          ? (
            <div className="rounded-xl bg-slate-50/70 py-4 text-center text-xs text-slate-500 dark:bg-slate-900/40 dark:text-slate-400">
              Bu filtreye uyan belge yok.
            </div>
          )
          : (
            <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200/70 bg-white dark:divide-slate-700/60 dark:border-slate-700/70 dark:bg-slate-900/40">
              {filtered.map((belge) => {
                const isSigned = Boolean(belge.is_signed);
                const tarih = formatShortDate(
                  belge.belge_tarihi || belge.updated_at,
                );
                return (
                  <li
                    key={belge.id}
                    className={`flex items-center justify-between gap-2.5 px-3 py-2 transition-colors first:rounded-t-xl last:rounded-b-xl ${
                      isSigned
                        ? "bg-emerald-50/25 hover:bg-emerald-50/50 dark:bg-emerald-950/10 dark:hover:bg-emerald-950/20"
                        : "hover:bg-slate-50/80 dark:hover:bg-slate-800/50"
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className={`grid size-7 shrink-0 place-items-center rounded-lg ${
                          isSigned
                            ? "bg-emerald-100/80 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                            : "bg-amber-100/70 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300"
                        }`}
                      >
                        {isSigned
                          ? <CheckCircle2 className="h-3.5 w-3.5" />
                          : <Clock className="h-3.5 w-3.5" />}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold text-slate-800 dark:text-slate-100">
                          {belge.belge_adi}
                        </div>
                        {tarih && (
                          <div className="text-[10px] tabular-nums text-slate-400 dark:text-slate-500">
                            {tarih}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      {onOpenBelge && (
                        <button
                          type="button"
                          onClick={() => onOpenBelge(belge)}
                          className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-blue-600 cursor-pointer dark:hover:bg-slate-800 dark:hover:text-blue-400"
                          title="Belgeyi aç ve önizle"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        role="switch"
                        aria-checked={isSigned}
                        onClick={() => onToggleSign(belge.id, belge.is_signed)}
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset transition-all cursor-pointer ${
                          isSigned
                            ? "bg-emerald-50 text-emerald-700 ring-emerald-200 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:text-emerald-300 dark:ring-emerald-800/60"
                            : "bg-amber-50 text-amber-700 ring-amber-200 hover:bg-amber-100 dark:bg-amber-950/50 dark:text-amber-300 dark:ring-amber-800/60"
                        }`}
                        title={isSigned
                          ? "İmzayı geri al"
                          : "İmzalandı olarak işaretle"}
                      >
                        <span
                          className={`size-1.5 rounded-full ${
                            isSigned
                              ? "bg-emerald-500"
                              : "bg-amber-500"
                          }`}
                        />
                        <span>{isSigned ? "İmzalı" : "Bekliyor"}</span>
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
      </div>
    </section>
  );
}
