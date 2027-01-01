import React, { useMemo } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  Calculator,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  FileCheck2,
  FileText,
  FolderOpen,
  Package,
  Printer,
  Receipt,
  Scale,
  ShieldCheck,
  Users,
  Workflow,
} from "lucide-react";
import { ActiveDosyaDenetimCard } from "../../../../home/components/ActiveDosyaDenetimCard";
import { useActiveDosyaSummary } from "../../../../home/home.hooks/useActiveDosyaSummary";
import { DosyaStageStatusSelect } from "../components/DosyaStageStatusSelect";
import { DosyaProgressChecklistCard } from "../components/DosyaProgressChecklistCard";
import { parseSablonTercihleri } from "../../../../system/takip/components/dossierProgress";
import type { Doc } from "../../merkez/types";
import { APP_ROUTES } from "../../../../../constants/routeConstants";
import { useTabStore } from "../../../../../store/tabStore";
import { cn } from "../../../../../utils/cn";
import { formatTRY } from "../../../../../utils/formatters";
import type {
  DocStats,
  DosyaDetayV2Firma,
  DosyaDetayV2Kalem,
  V2Tab,
} from "../index.types";
import { formatDateTR } from "../index.utils";

export interface OzetDashboardViewProps {
  dosyaId?: number | null;
  activeDosya?: any;
  idareAdi: string;
  birimAdi: string;
  ihaleUsulu: string;
  tur: "Mal" | "Hizmet" | "Yapım";
  durum: "devam" | "tamamlandi";
  yaklasikMaliyet: number;
  acilisTarihi?: string | null;
  kararTarihi?: string | null;
  currentStageNo: number;
  winnerFirma: DosyaDetayV2Firma | null;
  firmalarCount: number;
  kalemler: DosyaDetayV2Kalem[];
  docs?: Doc[];
  docStats: DocStats;
  onSelectTab: (tab: V2Tab) => void;
  onOpenStage: (stageNo: number) => void;
  onEditDosya: () => void;
  onOpenCiktiMerkezi: () => void;
  onOpenEvrakAkisi: () => void;
  onOpenFatura: () => void;
  onOpenDenetim: () => void;
}

const DT_STAGES = [
  {
    id: 1,
    step: "1",
    title: "İhtiyaç & Onay",
    desc: "Kalem listesi, yaklaşık maliyet ve harcama onayı",
    icon: ClipboardCheck,
  },
  {
    id: 2,
    step: "2",
    title: "Piyasa Araştırması",
    desc: "Teklif toplama, mukayese cetveli ve firma seçimi",
    icon: Scale,
  },
  {
    id: 3,
    step: "3",
    title: "Karar & Sözleşme",
    desc: "Sipariş mektubu, taahhütname ve sözleşme süreci",
    icon: FileText,
  },
  {
    id: 4,
    step: "4",
    title: "Muayene & Ödeme",
    desc: "Teslim / kabul tutanağı, fatura ve ödeme emri",
    icon: CheckCircle2,
  },
] as const;

const STAGE_NAMES: Record<number, string> = {
  1: "İhtiyaç & Onay",
  2: "Piyasa Araştırması",
  3: "Karar & Sözleşme",
  4: "Muayene & Ödeme",
  5: "Tamamlandı",
};

interface QuickAlert {
  id: string;
  type: "error" | "warning" | "info";
  title: string;
  message: string;
  actionText?: string;
  onAction?: () => void;
}

export function OzetDashboardView({
  dosyaId,
  activeDosya,
  idareAdi,
  birimAdi,
  ihaleUsulu,
  tur,
  durum,
  yaklasikMaliyet,
  acilisTarihi,
  kararTarihi,
  currentStageNo,
  winnerFirma,
  firmalarCount,
  kalemler,
  docs = [],
  docStats,
  onSelectTab,
  onOpenStage,
  onEditDosya,
  onOpenCiktiMerkezi,
  onOpenEvrakAkisi,
  onOpenFatura,
  onOpenDenetim,
}: OzetDashboardViewProps): React.JSX.Element {
  const navigate = useNavigate();
  const addTab = useTabStore((s) => s.addTab);
  const { summary, isLoading: summaryLoading } = useActiveDosyaSummary(
    dosyaId ?? null,
    idareAdi,
    "",
  );

  const effectiveStage = Number(
    summary?.durumAsamaId || currentStageNo || activeDosya?.durum_asama_id || 1,
  );
  const currentStageLabel =
    durum === "tamamlandi" || effectiveStage >= 5
      ? "Tamamlandı"
      : STAGE_NAMES[effectiveStage] || `Aşama ${effectiveStage}`;

  const effectiveMaliyet = Number(
    yaklasikMaliyet || summary?.yaklasikMaliyet || 0,
  );
  const kalemCount =
    kalemler.length > 0 ? kalemler.length : (summary?.malzemeSayisi ?? 0);
  const firmaCount =
    firmalarCount > 0 ? firmalarCount : (summary?.katilanFirmaSayisi ?? 0);
  const secilenFirmaAdi =
    winnerFirma?.unvan || summary?.secilenFirma || "Henüz Seçilmedi";

  const progressEvaluationInput = useMemo(() => {
    const prefs = parseSablonTercihleri(activeDosya?.sablon_tercihleri);
    const hasDocMatch = (keywords: string[]): boolean =>
      docs.some((d) => {
        if ((d.st ?? 0) <= 0) return false;
        const name = String(d.n || "").toLowerCase();
        return keywords.some((kw) => name.includes(kw));
      });

    const kabulList = Array.isArray(prefs.kabulTutanaklari)
      ? prefs.kabulTutanaklari
      : [];
    const faturaList = Array.isArray(prefs.faturalar) ? prefs.faturalar : [];

    return {
      kalemCount,
      hasBirim: Boolean(activeDosya?.birim_id || birimAdi),
      firmaCount,
      hasBidsOrCost: effectiveMaliyet > 0 || firmaCount > 0,
      hasWinner: Boolean(winnerFirma?.unvan || activeDosya?.firma_id),
      hasOrderOrContract: hasDocMatch([
        "sipariş",
        "siparis",
        "sözleşme",
        "sozlesme",
        "kabul edilen teklif",
      ]),
      hasAcceptanceRecord:
        kabulList.length > 0 ||
        hasDocMatch(["muayene", "kabul tutana", "teslim tesellüm"]),
      hasInvoiceOrPayment:
        faturaList.length > 0 ||
        hasDocMatch(["ödeme emri", "odeme emri", "ödeme yazısı", "fatura"]),
    };
  }, [
    activeDosya?.birim_id,
    activeDosya?.firma_id,
    activeDosya?.sablon_tercihleri,
    birimAdi,
    docs,
    effectiveMaliyet,
    firmaCount,
    kalemCount,
    winnerFirma?.unvan,
  ]);

  const alerts = useMemo<QuickAlert[]>(() => {
    const list: QuickAlert[] = [];

    if (effectiveMaliyet <= 0) {
      list.push({
        id: "missing-cost",
        type: "warning",
        title: "Yaklaşık Maliyet Belirlenmedi",
        message:
          "Onay ve limit kontrolleri için yaklaşık maliyet tutarını piyasa araştırmasıyla netleştirin.",
        actionText: "Piyasa Araştırmasına Git",
        onAction: () => onOpenStage(2),
      });
    }

    if (kalemCount === 0) {
      list.push({
        id: "missing-items",
        type: "warning",
        title: "Malzeme / Hizmet Kalemi Yok",
        message: "Dosyaya henüz ihtiyaç listesi kalemi eklenmemiş.",
        actionText: "Malzeme Listesini Aç",
        onAction: () => onSelectTab("malzeme"),
      });
    }

    if (!winnerFirma && effectiveStage >= 2) {
      list.push({
        id: "missing-winner",
        type: "info",
        title: "Yüklenici Firma Seçilmedi",
        message:
          "Teklifleri değerlendirerek sipariş/sözleşme için kazanan firmayı belirleyin.",
        actionText: "Teklifleri İncele",
        onAction: () => onSelectTab("piyasa"),
      });
    }

    if (docStats.missing > 0) {
      list.push({
        id: "missing-docs",
        type: "info",
        title: `${docStats.missing} Belge Henüz Oluşturulmadı`,
        message: `Toplam ${docStats.totalCount} belgeden ${docStats.signed} adedi imzalı, ${docStats.inProgress} adedi taslak.`,
        actionText: "Belgeleri Aç",
        onAction: () => onSelectTab("belgeler"),
      });
    }

    return list;
  }, [
    effectiveMaliyet,
    kalemCount,
    winnerFirma,
    effectiveStage,
    docStats,
    onOpenStage,
    onSelectTab,
  ]);

  const scrollToSurecAnaliz = (): void => {
    document
      .getElementById("dosya-surec-analiz")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const quickActions = [
    {
      title: "Süreç & Grafikler",
      desc: "Zaman çizelgesi, belgeler ve kazanım analizi",
      onClick: scrollToSurecAnaliz,
      icon: FolderOpen,
      accent: "text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-500/15",
    },
    {
      title: "Çıktı Merkezi",
      desc: "Toplu PDF ve resmî belge çıktıları",
      onClick: onOpenCiktiMerkezi,
      icon: Printer,
      accent:
        "text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-500/15",
    },
    {
      title: "Belge Yönetimi",
      desc: "Dosya evrakları ve ek dökümanlar",
      onClick: () => navigate({ to: APP_ROUTES.DOSYA_BELGE_YONETIMI }),
      icon: FileCheck2,
      accent:
        "text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/15",
    },
    {
      title: "Evrak Akışı",
      desc: "İmza ve dolaşım sırasını takip et",
      onClick: onOpenEvrakAkisi,
      icon: Workflow,
      accent:
        "text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-500/15",
    },
    {
      title: "Fatura & İrsaliye",
      desc: "Alım faturası ve teslim bilgileri",
      onClick: onOpenFatura,
      icon: Receipt,
      accent: "text-cyan-600 dark:text-cyan-400 bg-cyan-50 dark:bg-cyan-500/15",
    },
    {
      title: "Denetim Masası",
      desc: "Sayıştay ve mevzuat kontrol listesi",
      onClick: onOpenDenetim,
      icon: ShieldCheck,
      accent: "text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-500/15",
    },
  ] as const;

  return (
    <div className="flex flex-col gap-5 animate-in fade-in duration-200">
      {/* 1. DOSYAYA ÖZEL KPI ŞERİDİ */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Yaklaşık Maliyet
            </span>
            <Calculator
              className={cn(
                "h-4 w-4",
                !summaryLoading && effectiveMaliyet <= 0
                  ? "text-amber-500"
                  : "text-blue-500",
              )}
            />
          </div>
          {summaryLoading && effectiveMaliyet <= 0 ? (
            <p className="mt-2 text-lg font-black text-slate-900 dark:text-slate-100 font-mono">
              ...
            </p>
          ) : effectiveMaliyet <= 0 ? (
            <>
              <p className="mt-2 text-base font-black text-amber-700 dark:text-amber-400">
                Belirlenmedi
              </p>
              <button
                type="button"
                onClick={() => onOpenStage(2)}
                className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-amber-700 hover:text-amber-800 dark:text-amber-400 dark:hover:text-amber-300 cursor-pointer"
              >
                Piyasa Araştırmasına Git <ArrowRight className="h-3 w-3" />
              </button>
            </>
          ) : (
            <>
              <p className="mt-2 text-lg font-black text-slate-900 dark:text-slate-100 font-mono">
                {formatTRY(effectiveMaliyet)}
              </p>
              <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                İmzalı belge:{" "}
                <strong className="text-slate-700 dark:text-slate-200">
                  {docStats.signed} / {docStats.totalCount} (%{docStats.signedPct})
                </strong>
              </p>
            </>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Kalem / Malzeme
            </span>
            <Package className="h-4 w-4 text-indigo-500" />
          </div>
          <p className="mt-2 text-lg font-black text-slate-900 dark:text-slate-100">
            {summaryLoading && kalemCount === 0 ? "..." : `${kalemCount} Kalem`}
          </p>
          <button
            type="button"
            onClick={() => onSelectTab("malzeme")}
            className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 cursor-pointer"
          >
            Malzeme listesine git <ArrowRight className="h-3 w-3" />
          </button>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Teklif / Firma
            </span>
            <Users className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="mt-2 text-lg font-black text-slate-900 dark:text-slate-100">
            {summaryLoading && firmaCount === 0 ? "..." : `${firmaCount} Firma`}
          </p>
          <p className="mt-1.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
            Seçilen:{" "}
            <strong className="text-slate-700 dark:text-slate-200">
              {secilenFirmaAdi}
            </strong>
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Mevcut Aşama
            </span>
            <Workflow className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-2 text-base font-black text-slate-900 dark:text-slate-100 truncate">
            {currentStageLabel}
          </p>
          <button
            type="button"
            onClick={scrollToSurecAnaliz}
            className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:text-blue-700 dark:text-blue-400 cursor-pointer"
          >
            Süreç grafiğini aç <ArrowRight className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* 2. İKİ SÜTUNLU CTA & SÜREÇ YÖNETİM PANELİ */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* SOL TARAF (8 Kolon) */}
        <div className="lg:col-span-8 flex flex-col gap-5">
          {/* 4 Aşamalı Süreç Yol Haritası */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between gap-4 mb-4">
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Süreç Aşamaları & Doğrudan Geçiş
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Aktif dosyanın aşamalarını buradan hızlıca yönetin.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <DosyaStageStatusSelect
                  dosyaId={dosyaId}
                  teminNo={activeDosya?.temin_no}
                  currentStageNo={effectiveStage}
                  isCompleted={durum === "tamamlandi"}
                  disabled={Number(activeDosya?.is_locked) === 1}
                  size="md"
                  align="right"
                />
                <span className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-[11px] font-bold text-blue-700 dark:border-blue-500/30 dark:bg-blue-500/15 dark:text-blue-300">
                  Adım {Math.min(Math.max(effectiveStage, 1), 4)} / 4
                </span>
                <button
                  type="button"
                  onClick={() => {
                    addTab(APP_ROUTES.DOSYA_KAPATMA_MERKEZI);
                    void navigate({ to: APP_ROUTES.DOSYA_KAPATMA_MERKEZI });
                  }}
                  title="Dosya Kapatma & EKAP Hazırlık Merkezini aç"
                  className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50/80 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300 dark:hover:bg-indigo-500/25 cursor-pointer transition-colors"
                >
                  <ExternalLink className="h-3 w-3" />
                  <span>Kapatma Merkezi</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {DT_STAGES.map((stage) => {
                const Icon = stage.icon;
                const isDone = effectiveStage > stage.id || durum === "tamamlandi";
                const isCurrent =
                  effectiveStage === stage.id && durum !== "tamamlandi";
                return (
                  <button
                    key={stage.id}
                    type="button"
                    onClick={() => onOpenStage(stage.id)}
                    className={cn(
                      "group flex items-start gap-3 rounded-xl border p-3.5 text-left transition-all cursor-pointer",
                      isCurrent
                        ? "border-blue-400 bg-blue-50/70 shadow-2xs dark:border-blue-500/50 dark:bg-blue-500/10"
                        : isDone
                          ? "border-emerald-200 bg-emerald-50/40 dark:border-emerald-500/30 dark:bg-emerald-500/5"
                          : "border-slate-200 bg-slate-50/50 hover:border-blue-300 hover:bg-blue-50/30 dark:border-slate-800 dark:bg-slate-800/30 dark:hover:border-blue-500/40",
                    )}
                  >
                    <div
                      className={cn(
                        "rounded-lg p-2 shrink-0",
                        isCurrent
                          ? "bg-blue-600 text-white"
                          : isDone
                            ? "bg-emerald-600 text-white"
                            : "bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300",
                      )}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                          {stage.step}. {stage.title}
                        </span>
                        {isDone ? (
                          <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                            Tamam
                          </span>
                        ) : isCurrent ? (
                          <span className="text-[10px] font-bold text-blue-600 dark:text-blue-400">
                            Aktif
                          </span>
                        ) : (
                          <ArrowRight className="h-3.5 w-3.5 text-slate-400 group-hover:translate-x-0.5 group-hover:text-blue-600 transition-transform" />
                        )}
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {stage.desc}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            <DosyaProgressChecklistCard
              dosyaId={dosyaId}
              teminNo={activeDosya?.temin_no}
              rawSablonTercihleri={activeDosya?.sablon_tercihleri}
              evaluationInput={progressEvaluationInput}
              disabled={Number(activeDosya?.is_locked) === 1}
            />
          </div>

          {/* Hızlı Eylemler */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-4">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Hızlı Dosya Eylemleri
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Tek tıkla belge, çıktı, fatura veya denetim ekranına geçin.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {quickActions.map((action) => {
                const Icon = action.icon;
                return (
                  <button
                    key={action.title}
                    type="button"
                    onClick={action.onClick}
                    className="group flex flex-col gap-2 rounded-xl border border-slate-200/90 bg-slate-50/50 p-3.5 text-left transition-all hover:border-blue-300 hover:bg-white hover:shadow-xs dark:border-slate-800 dark:bg-slate-800/30 dark:hover:border-blue-500/40 dark:hover:bg-slate-800/70 cursor-pointer"
                  >
                    <div className="flex items-center justify-between">
                      <div className={cn("rounded-lg p-2", action.accent)}>
                        <Icon className="h-4 w-4" />
                      </div>
                      <ArrowRight className="h-3.5 w-3.5 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-blue-600 dark:group-hover:text-blue-400" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                        {action.title}
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {action.desc}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Denetim Masası Özeti & Yazdırma Durumu */}
          {dosyaId && (
            <ActiveDosyaDenetimCard
              activeDosyaId={dosyaId}
              activeDosya={activeDosya || { id: dosyaId, durum_asama_id: effectiveStage, status: durum }}
              navigate={navigate}
            />
          )}
        </div>

        {/* SAĞ TARAF (4 Kolon) */}
        <div className="lg:col-span-4 flex flex-col gap-5">
          {/* Kontrol & Uyarılar */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-500" />
                Kontrol & Uyarılar
              </h2>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {alerts.length}
              </span>
            </div>

            {alerts.length === 0 ? (
              <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/50 p-4 text-center dark:border-emerald-500/20 dark:bg-emerald-500/5">
                <CheckCircle2 className="mx-auto h-5 w-5 text-emerald-500 mb-1" />
                <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  Kritik bir eksik görünmüyor.
                </p>
                <p className="mt-0.5 text-[11px] text-emerald-600/80 dark:text-emerald-400/80">
                  Dosya süreci normal akışında ilerleyebilir.
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-2.5">
                {alerts.map((alert) => (
                  <div
                    key={alert.id}
                    className={cn(
                      "rounded-xl border p-3 text-xs",
                      alert.type === "error"
                        ? "border-rose-200 bg-rose-50/70 dark:border-rose-500/30 dark:bg-rose-500/10"
                        : alert.type === "warning"
                          ? "border-amber-200 bg-amber-50/70 dark:border-amber-500/30 dark:bg-amber-500/10"
                          : "border-blue-200 bg-blue-50/70 dark:border-blue-500/30 dark:bg-blue-500/10",
                    )}
                  >
                    <div className="font-bold text-slate-800 dark:text-slate-100">
                      {alert.title}
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-300">
                      {alert.message}
                    </p>
                    {alert.onAction && (
                      <button
                        type="button"
                        onClick={alert.onAction}
                        className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-blue-700 hover:underline dark:text-blue-300 cursor-pointer"
                      >
                        {alert.actionText || "İncele"}{" "}
                        <ArrowRight className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Dosya Künyesi */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Building2 className="h-4 w-4 text-blue-500" />
                Dosya Künyesi
              </h2>
              <button
                type="button"
                onClick={onEditDosya}
                className="text-[11px] font-semibold text-blue-600 hover:text-blue-700 dark:text-blue-400 cursor-pointer"
              >
                Düzenle
              </button>
            </div>

            <dl className="divide-y divide-slate-100 text-xs dark:divide-slate-800">
              <div className="flex items-center justify-between gap-3 py-2">
                <dt className="text-slate-500 dark:text-slate-400">Birim</dt>
                <dd className="font-semibold text-slate-800 dark:text-slate-100 text-right truncate">
                  {birimAdi || summary?.birimAdi || "-"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-2">
                <dt className="text-slate-500 dark:text-slate-400">Alım Türü</dt>
                <dd className="font-semibold text-slate-800 dark:text-slate-100 text-right">
                  {tur}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-2">
                <dt className="text-slate-500 dark:text-slate-400">Alım Usulü</dt>
                <dd className="font-semibold text-slate-800 dark:text-slate-100 text-right">
                  {ihaleUsulu || summary?.ihaleSekli || "-"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-2">
                <dt className="text-slate-500 dark:text-slate-400">Bütçe Kodu</dt>
                <dd className="font-mono font-semibold text-slate-800 dark:text-slate-100">
                  {summary?.butceKodu || "-"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-2">
                <dt className="text-slate-500 dark:text-slate-400">Açılış Tarihi</dt>
                <dd className="font-semibold text-slate-800 dark:text-slate-100">
                  {formatDateTR(acilisTarihi) || "-"}
                </dd>
              </div>
              {kararTarihi && (
                <div className="flex items-center justify-between gap-3 py-2">
                  <dt className="text-slate-500 dark:text-slate-400">
                    Karar Tarihi
                  </dt>
                  <dd className="font-semibold text-slate-800 dark:text-slate-100">
                    {formatDateTR(kararTarihi) || "-"}
                  </dd>
                </div>
              )}
              <div className="flex items-center justify-between gap-3 py-2">
                <dt className="text-slate-500 dark:text-slate-400">KDV</dt>
                <dd className="font-semibold text-slate-800 dark:text-slate-100">
                  %{summary?.kdv || "20"}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </div>
    </div>
  );
}
