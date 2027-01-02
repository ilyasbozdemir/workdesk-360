import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Lock,
  LockOpen,
  Save,
  ShieldCheck,
} from "lucide-react";
import { APP_ROUTES } from "../../../../../constants/routeConstants";
import { useTabStore } from "../../../../../store/tabStore";
import { getProcurementClient } from "../../../../../services/procurement/procurementClient";
import { formatTRY } from "../../../../../utils/formatters";
import { AktarimDurumBadge } from "../../../../dosyalar/components/Badges";
import {
  analyzeClosingDossier,
  getErrorMessage,
} from "../../../../dosya-kapatma-merkezi/index.utils";
import type { PiyasaSubTab, V2Tab } from "../index.types";

export interface EksiklerTabViewProps {
  dosyaId?: number | null;
  activeDosya?: Record<string, unknown> | null;
  yaklasikMaliyet: number;
  winnerFirmaName?: string | null;
  onSelectTab: (tab: V2Tab) => void;
  onOpenPiyasaSection: (section: PiyasaSubTab) => void;
}

interface ChecklistRow {
  id: string;
  label: string;
  description: string;
  ok: boolean;
  valueText: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EksiklerTabView({
  dosyaId,
  activeDosya,
  yaklasikMaliyet,
  winnerFirmaName,
  onSelectTab,
  onOpenPiyasaSection,
}: EksiklerTabViewProps): React.JSX.Element {
  const navigate = useNavigate();
  const addTab = useTabStore((s) => s.addTab);

  const handleOpenClosingCenter = (): void => {
    addTab(APP_ROUTES.DOSYA_KAPATMA_MERKEZI);
    void navigate({ to: APP_ROUTES.DOSYA_KAPATMA_MERKEZI });
  };

  const analysis = useMemo(() => {
    if (!activeDosya) return null;
    return analyzeClosingDossier(activeDosya, new Date());
  }, [activeDosya]);

  const [ekapNoInput, setEkapNoInput] = useState(analysis?.ekapNo ?? "");
  const [ekapSentInput, setEkapSentInput] = useState(
    analysis?.isEkapSent ?? false,
  );
  const [savingEkap, setSavingEkap] = useState(false);
  const [busyClosing, setBusyClosing] = useState(false);
  const [actionMsg, setActionMsg] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);
  const [ekapMsg, setEkapMsg] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const notifyDossierUpdated = (): void => {
    if (!dosyaId) return;
    window.dispatchEvent(
      new CustomEvent("dossier:updated", {
        detail: { dosyaId },
      }),
    );
    try {
      const notifApi = (window.api as any)?.notifications;
      if (notifApi?.scanNow) {
        void notifApi.scanNow();
      }
    } catch {
      // sessiz geç
    }
  };

  const handleCloseAndLock = async (): Promise<void> => {
    if (!dosyaId || !analysis) return;
    setBusyClosing(true);
    setActionMsg(null);
    try {
      const client = getProcurementClient();
      if (!analysis.isClosed) {
        const resClose = await client.closeClosingDossier({ id: dosyaId });
        if (resClose && resClose.success === false) {
          throw new Error(
            getErrorMessage(resClose.error, "Dosya kapatılamadı."),
          );
        }
      }
      if (!analysis.isLocked) {
        const resLock = await client.setClosingDossierLock({
          id: dosyaId,
          isLocked: 1,
          lockReason: "Aylık kapanış ve EKAP hazırlığı tamamlandı",
        });
        if (resLock && resLock.success === false) {
          throw new Error(
            getErrorMessage(resLock.error, "Dosya kilitlenemedi."),
          );
        }
      }
      setActionMsg({
        type: "ok",
        text: `${analysis.teminNo} dosyası kapatıldı ve kilitlendi.`,
      });
      notifyDossierUpdated();
    } catch (err) {
      setActionMsg({
        type: "err",
        text: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setBusyClosing(false);
    }
  };

  const handleToggleLock = async (): Promise<void> => {
    if (!dosyaId || !analysis) return;
    setBusyClosing(true);
    setActionMsg(null);
    try {
      const nextLocked = analysis.isLocked ? 0 : 1;
      const reason = nextLocked ? "Aylık kapanış ve EKAP hazırlığı" : null;
      const client = getProcurementClient();
      const res = await client.setClosingDossierLock({
        id: dosyaId,
        isLocked: nextLocked as 0 | 1,
        lockReason: reason,
      });
      if (res && res.success === false) {
        throw new Error(
          getErrorMessage(res.error, "Kilit durumu güncellenemedi."),
        );
      }
      setActionMsg({
        type: "ok",
        text: nextLocked
          ? `${analysis.teminNo} dosyası kilitlendi.`
          : `${analysis.teminNo} dosyasının kilidi açıldı.`,
      });
      notifyDossierUpdated();
    } catch (err) {
      setActionMsg({
        type: "err",
        text: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setBusyClosing(false);
    }
  };

  useEffect(() => {
    setEkapNoInput(analysis?.ekapNo ?? "");
    setEkapSentInput(analysis?.isEkapSent ?? false);
  }, [analysis?.id, analysis?.ekapNo, analysis?.isEkapSent]);

  const handleSaveEkap = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    if (!dosyaId || analysis?.isLocked) return;
    setSavingEkap(true);
    setEkapMsg(null);
    try {
      const client = getProcurementClient();
      const res = await client.updateClosingDossierEkap({
        id: dosyaId,
        ekapNo: ekapNoInput.trim() || null,
        isEkapSent: ekapSentInput ? 1 : 0,
      });
      if (res && res.success === false) {
        throw new Error(
          getErrorMessage(res.error, "EKAP bilgileri güncellenemedi."),
        );
      }
      setEkapMsg({ type: "ok", text: "EKAP bilgileri kaydedildi." });
      notifyDossierUpdated();
    } catch (err) {
      setEkapMsg({
        type: "err",
        text: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setSavingEkap(false);
    }
  };

  if (!analysis) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        Dosya bilgileri yüklenemedi.
      </div>
    );
  }

  const missingSet = new Set(analysis.missingItems);
  const effectiveEkapNo = ekapNoInput.trim();
  const effectiveEkapSent = ekapSentInput;

  const hasKonu = !missingSet.has("Konu eksik");
  const hasAmount = !missingSet.has("Yaklaşık maliyet eksik");
  const hasWinner = !missingSet.has("Yüklenici firma eksik");
  const hasEkapNo = analysis.isLegacyExempt || Boolean(effectiveEkapNo);
  const hasEkapSent = analysis.isLegacyExempt || effectiveEkapSent;

  const rows: ChecklistRow[] = [
    {
      id: "konu",
      label: "Dosya Konusu",
      description: "En az 3 karakterli açıklayıcı konu girilmelidir.",
      ok: hasKonu,
      valueText: analysis.subject,
      actionLabel: "Dosya Detayında Düzenle",
      onAction: () => onSelectTab("detay"),
    },
    {
      id: "amount",
      label: "Yaklaşık Maliyet",
      description: "Sıfırdan büyük yaklaşık maliyet tutarı tanımlanmalıdır.",
      ok: hasAmount,
      valueText:
        yaklasikMaliyet > 0
          ? formatTRY(yaklasikMaliyet)
          : analysis.amount > 0
            ? formatTRY(analysis.amount)
            : "Girilmedi",
      actionLabel: "Tutarı Gir",
      onAction: () => onSelectTab("detay"),
    },
    {
      id: "winner",
      label: "Yüklenici Firma",
      description: "Kazanan / yüklenici firma seçilmiş olmalıdır.",
      ok: hasWinner,
      valueText:
        winnerFirmaName ||
        String(analysis.raw.kazanan_firma_adi ?? "").trim() ||
        (analysis.isClosed ? "Dosya kapalı" : "Seçilmedi"),
      actionLabel: "Teklifler / Firmalara Git",
      onAction: () => onOpenPiyasaSection("firms"),
    },
    {
      id: "ekap-no",
      label: "EKAP DTN No",
      description: "Doğrudan temin kayıt numarası (DTN) girilmelidir.",
      ok: hasEkapNo,
      valueText: effectiveEkapNo || (analysis.isLegacyExempt ? "Muaf" : "Girilmedi"),
    },
    {
      id: "ekap-sent",
      label: "EKAP Bildirimi",
      description: "Kapanış öncesi EKAP bildirimi işaretlenmelidir.",
      ok: hasEkapSent,
      valueText: analysis.isLegacyExempt
        ? "Muaf (Aktarılan kayıt)"
        : effectiveEkapSent
          ? "Bildirildi"
          : "Bildirilmedi",
    },
  ];

  const remainingMissingCount = rows.filter((r) => !r.ok).length;

  return (
    <div className="flex flex-col gap-4">
      {/* Üst Özet Kartı */}
      <div
        className={`rounded-2xl border p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 ${
          analysis.isLocked
            ? "border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/20"
            : analysis.isLegacyExempt
              ? "border-amber-200 dark:border-amber-900/60 bg-amber-50/50 dark:bg-amber-950/20"
              : remainingMissingCount > 0
                ? "border-amber-300 dark:border-amber-800/70 bg-amber-50/60 dark:bg-amber-950/25"
                : "border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/20"
        }`}
      >
        <div className="flex items-start gap-3">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
              remainingMissingCount > 0 && !analysis.isLocked && !analysis.isLegacyExempt
                ? "bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300"
                : "bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300"
            }`}
          >
            {analysis.isLocked ? (
              <Lock className="w-5 h-5" />
            ) : remainingMissingCount > 0 && !analysis.isLegacyExempt ? (
              <AlertTriangle className="w-5 h-5" />
            ) : (
              <CheckCircle2 className="w-5 h-5" />
            )}
          </div>
          <div className="space-y-1">
            <div className="flex items-center flex-wrap gap-2">
              <h2 className="text-sm font-black text-slate-900 dark:text-white">
                {analysis.isLocked
                  ? "Dosya Kapatıldı ve Kilitlendi"
                  : analysis.isLegacyExempt
                    ? "Aktarılan Dosya — Eksik Kontrolünden Muaf"
                    : remainingMissingCount > 0
                      ? `${remainingMissingCount} Eksik Bilgi Tespit Edildi`
                      : "Tüm Kapanış Kontrolleri Tamamlandı"}
              </h2>
              <AktarimDurumBadge
                kayitKaynagi={
                  analysis.raw.kayit_kaynagi as string | null | undefined
                }
                kaynakKayitId={
                  analysis.raw.kaynak_kayit_id as number | string | null | undefined
                }
                isLocked={analysis.isLocked ? 1 : 0}
                lockReason={analysis.lockReason}
              />
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {analysis.isLocked
                ? analysis.lockReason ||
                  "Bu dosya kilitli olduğu için düzenleme yapılamaz."
                : analysis.isLegacyExempt
                  ? "Bu dosya önceki sistemden olduğu gibi aktarıldığı için kapanış ve EKAP zorunluluklarından muaftır."
                  : remainingMissingCount > 0
                    ? "Aşağıdaki kontrol listesinden tüm eksikleri tek yerden takip edip tamamlayabilirsiniz."
                    : "Dosya kapatma ve kilitleme için gerekli temel bilgiler ile EKAP bilgileri eksiksizdir."}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleOpenClosingCenter}
            title="Dosya Kapatma & EKAP Hazırlık Merkezini aç"
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-indigo-200 dark:border-indigo-800/70 bg-white hover:bg-indigo-50 dark:bg-slate-900 dark:hover:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 text-xs font-bold transition-colors cursor-pointer shrink-0"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Kapatma Merkezi</span>
          </button>

          {analysis.isLocked ? (
            <button
              type="button"
              disabled={busyClosing || !dosyaId}
              onClick={() => void handleToggleLock()}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 text-xs font-bold transition-colors cursor-pointer shrink-0 disabled:opacity-50"
            >
              {busyClosing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <LockOpen className="w-3.5 h-3.5" />
              )}
              <span>Kilidi Aç</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={busyClosing || !dosyaId}
              onClick={() => void handleCloseAndLock()}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 text-xs font-bold transition-colors cursor-pointer shrink-0 disabled:opacity-50"
            >
              {busyClosing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Lock className="w-3.5 h-3.5" />
              )}
              <span>Kapat &amp; Kilitle</span>
            </button>
          )}
        </div>
      </div>

      {actionMsg && (
        <div
          className={`rounded-xl px-3.5 py-2.5 text-xs font-semibold border ${
            actionMsg.type === "ok"
              ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800"
              : "bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800"
          }`}
        >
          {actionMsg.text}
        </div>
      )}

      {/* Ana İçerik: Sol Kontrol Listesi + Sağ Hızlı EKAP Yönetimi */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs">
          <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40">
            <h3 className="text-xs font-black uppercase tracking-wide text-slate-700 dark:text-slate-200">
              Kapanış &amp; EKAP Kontrol Listesi
            </h3>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {rows.map((row) => (
              <div
                key={row.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3.5"
              >
                <div className="flex items-start gap-3 min-w-0">
                  {row.ok ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 mt-0.5 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-amber-500 mt-0.5 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        {row.label}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold ${
                          row.ok
                            ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300"
                            : "bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300"
                        }`}
                      >
                        {row.ok ? "Tamam" : "Eksik"}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {row.description}
                    </p>
                    <p className="text-xs font-semibold text-slate-700 dark:text-slate-200 mt-1 truncate">
                      {row.valueText}
                    </p>
                  </div>
                </div>

                {!row.ok && row.onAction && !analysis.isLocked && (
                  <button
                    type="button"
                    onClick={row.onAction}
                    className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 text-[11px] font-bold transition-colors cursor-pointer shrink-0"
                  >
                    <span>{row.actionLabel}</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Hızlı EKAP Güncelleme Kartı */}
        <form
          onSubmit={(e) => void handleSaveEkap(e)}
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs flex flex-col justify-between"
        >
          <div>
            <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <h3 className="text-xs font-black uppercase tracking-wide text-slate-700 dark:text-slate-200">
                Hızlı EKAP Yönetimi
              </h3>
            </div>
            <div className="p-4 space-y-3">
              <div>
                <label
                  htmlFor="dosya-detay-ekap-no"
                  className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1"
                >
                  EKAP DTN Numarası
                </label>
                <input
                  id="dosya-detay-ekap-no"
                  type="text"
                  disabled={analysis.isLocked}
                  value={ekapNoInput}
                  onChange={(e) => setEkapNoInput(e.target.value)}
                  placeholder="Örn: 2026/123456"
                  className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono outline-none focus:ring-2 focus:ring-indigo-500/50 disabled:opacity-50"
                />
              </div>

              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer select-none">
                <input
                  type="checkbox"
                  disabled={analysis.isLocked}
                  checked={ekapSentInput}
                  onChange={(e) => setEkapSentInput(e.target.checked)}
                  className="rounded border-slate-300 dark:border-slate-600"
                />
                <span>EKAP bildirimi yapıldı</span>
              </label>

              {ekapMsg && (
                <div
                  className={`rounded-xl px-3 py-2 text-[11px] font-semibold ${
                    ekapMsg.type === "ok"
                      ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"
                      : "bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800"
                  }`}
                >
                  {ekapMsg.text}
                </div>
              )}
            </div>
          </div>

          <div className="px-4 py-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-950/20">
            <button
              type="submit"
              disabled={analysis.isLocked || savingEkap || !dosyaId}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
            >
              {savingEkap ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5" />
              )}
              <span>EKAP Bilgilerini Kaydet</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
