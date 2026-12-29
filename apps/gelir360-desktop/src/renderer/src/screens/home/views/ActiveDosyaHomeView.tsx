import React from "react";
import {
  AlertTriangle,
  ArrowRight,
  Award,
  Building2,
  Calculator,
  CheckCircle2,
  ClipboardCheck,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Gavel,
  Landmark,
  Package,
  Printer,
  Receipt,
  Scale,
  ShieldCheck,
  Sparkles,
  Users,
  Workflow,
} from "lucide-react";
import { ActiveDosyaCard } from "../components/ActiveDosyaCard";
import { ActiveDosyaDenetimCard } from "../components/ActiveDosyaDenetimCard";
import { getDtFileColor, getDtFileText } from "../components/home.helpers";
import { useActiveDosyaSummary } from "../home.hooks/useActiveDosyaSummary";
import type { SmartAlert } from "../home.hooks/types";
import { APP_ROUTES } from "../../../constants/routeConstants";
import { cn } from "../../../utils/cn";

interface ActiveDosyaHomeViewProps {
  activeDosya: any;
  activeDosyaId: number | null;
  institutionName: string;
  kurumTuruLabel: string;
  harcamaBirimAdi: string;
  smartAlerts: SmartAlert[];
  kikLimit: number;
  resolveAsamaDetails: (asamaSira: number) => { name: string; color: string };
  formatCurrency: (value: number) => string;
  navigate: (opts: any) => void;
  onOpenAi: (dosya: any) => void;
  onCloseActiveDosya: () => void;
  onSwitchToGeneral: () => void;
}

const DT_STAGES = [
  {
    id: 1,
    step: "1",
    title: "İhtiyaç & Onay",
    desc: "Kalem listesi, yaklaşık maliyet ve harcama onayı",
    route: APP_ROUTES.HAZIRLIK_VE_IHTIYAC,
    icon: ClipboardCheck,
  },
  {
    id: 2,
    step: "2",
    title: "Piyasa Araştırması",
    desc: "Teklif toplama, mukayese cetveli ve firma seçimi",
    route: APP_ROUTES.PIYASA_FIYAT_ARASTIRMASI,
    icon: Scale,
  },
  {
    id: 3,
    step: "3",
    title: "Karar & Sözleşme",
    desc: "Sipariş mektubu, taahhütname ve sözleşme süreci",
    route: APP_ROUTES.SIPARIS_VE_SOZLESME,
    icon: FileText,
  },
  {
    id: 4,
    step: "4",
    title: "Muayene & Ödeme",
    desc: "Teslim / kabul tutanağı, fatura ve ödeme emri",
    route: APP_ROUTES.KABUL_VE_ODEME,
    icon: CheckCircle2,
  },
] as const;

const DT_QUICK_ACTIONS = [
  {
    title: "Dosya Süreç Merkezi",
    desc: "Tüm sekmeler, timeline ve belgeler",
    route: APP_ROUTES.DOSYA_DETAY,
    icon: FolderOpen,
    accent: "text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-500/15",
  },
  {
    title: "Çıktı Merkezi",
    desc: "Toplu PDF ve resmî belge çıktıları",
    route: APP_ROUTES.DOSYA_CIKTI_MERKEZI,
    icon: Printer,
    accent: "text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-500/15",
  },
  {
    title: "Belge Yönetimi",
    desc: "Dosya evrakları ve ek dökümanlar",
    route: APP_ROUTES.DOSYA_BELGE_YONETIMI,
    icon: FileCheck2,
    accent: "text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/15",
  },
  {
    title: "Evrak Akışı",
    desc: "İmza ve dolaşım sırasını takip et",
    route: APP_ROUTES.DOSYA_EVRAK_AKISI,
    icon: Workflow,
    accent: "text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-500/15",
  },
  {
    title: "Fatura & İrsaliye",
    desc: "Alım faturası ve teslim bilgileri",
    route: APP_ROUTES.FATURA_VE_IRSALIYE,
    icon: Receipt,
    accent: "text-cyan-600 dark:text-cyan-400 bg-cyan-50 dark:bg-cyan-500/15",
  },
  {
    title: "Denetim Masası",
    desc: "Sayıştay ve mevzuat kontrol listesi",
    route: APP_ROUTES.DENETIM_MASASI,
    icon: ShieldCheck,
    accent: "text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-500/15",
  },
] as const;

const ACTIONS_2886 = [
  {
    title: "Belge & Şablon Stüdyosu",
    desc: "İhale şartname ve ilân metinleri",
    tab: "studyo",
    icon: FileText,
  },
  {
    title: "Kıymet Takdiri",
    desc: "Muhammen bedel ve komisyon hesabı",
    tab: "takdir",
    icon: Calculator,
  },
  {
    title: "Encümen Usulü",
    desc: "Md. 36 / 45 / 51 usul kararları",
    tab: "usul",
    icon: Gavel,
  },
  {
    title: "Süreç Evrakları",
    desc: "Tüm 2886 yazışma ve tutanaklar",
    tab: "evraklar",
    icon: FileSpreadsheet,
  },
  {
    title: "Açık Artırma & Teklifler",
    desc: "İhale günü teklif ve tutanak akışı",
    tab: "ihale_gunu",
    icon: Award,
  },
  {
    title: "Kira & Tahsilat",
    desc: "Sözleşme ve ödeme takibi",
    tab: "tahsilat",
    icon: Landmark,
  },
] as const;

export const ActiveDosyaHomeView: React.FC<ActiveDosyaHomeViewProps> = ({
  activeDosya,
  activeDosyaId,
  institutionName,
  kurumTuruLabel,
  harcamaBirimAdi,
  smartAlerts,
  kikLimit,
  resolveAsamaDetails,
  formatCurrency,
  navigate,
  onOpenAi,
  onCloseActiveDosya,
  onSwitchToGeneral,
}) => {
  const is2886 = Boolean(
    activeDosya?.ihaleKayitNo ||
      activeDosya?.islemTuru ||
      activeDosya?.tasinmaz,
  );

  const { summary, isLoading: summaryLoading } = useActiveDosyaSummary(
    is2886 ? null : activeDosyaId,
    institutionName,
    kurumTuruLabel,
  );

  const currentStageNo = Number(
    summary?.durumAsamaId || activeDosya?.durum_asama_id || 1,
  );
  const currentAsama = resolveAsamaDetails(currentStageNo);
  const yaklasikMaliyet = Number(
    summary?.yaklasikMaliyet ?? activeDosya?.yaklasik_maliyet ?? 0,
  );
  const kikRatio =
    kikLimit > 0 ? Math.min(100, Math.round((yaklasikMaliyet / kikLimit) * 100)) : 0;

  return (
    <div className="flex flex-col gap-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
      {/* 1. ORTAK AKTİF DOSYA HERO KARTI (DossierHeroCard tabanlı) */}
      <ActiveDosyaCard
        activeDosya={activeDosya}
        harcamaBirimAdi={harcamaBirimAdi}
        getAsamaDetails={resolveAsamaDetails}
        getDtFileColor={getDtFileColor}
        getDtFileText={getDtFileText}
        formatCurrency={formatCurrency}
        onOpenAi={onOpenAi}
        onClose={onCloseActiveDosya}
        hideQuickLinks={!is2886}
      />

      {is2886 ? (
        /* 2886 DEVLET İHALE ODAK PANELİ */
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                2886 İhale Hızlı Eylemleri
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Aktif 2886 dosyasının ilgili aşamasına doğrudan geçin.
              </p>
            </div>
            <button
              type="button"
              onClick={onSwitchToGeneral}
              className="text-xs font-semibold text-blue-600 hover:text-blue-700 dark:text-blue-400 cursor-pointer"
            >
              Genel Bakışa Geç →
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {ACTIONS_2886.map((action) => {
              const Icon = action.icon;
              return (
                <button
                  key={action.tab}
                  type="button"
                  onClick={() =>
                    navigate({
                      to: APP_ROUTES.DEVLET_IHALE_2886,
                      search: { tab: action.tab } as any,
                    })
                  }
                  className="group flex items-start gap-3 rounded-xl border border-slate-200/90 bg-slate-50/60 p-4 text-left transition-all hover:border-indigo-300 hover:bg-indigo-50/50 dark:border-slate-800 dark:bg-slate-800/40 dark:hover:border-indigo-500/40 dark:hover:bg-indigo-500/10 cursor-pointer"
                >
                  <div className="rounded-lg bg-indigo-100 p-2 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                        {action.title}
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-indigo-600 dark:group-hover:text-indigo-300" />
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
      ) : (
        /* 4734 DOĞRUDAN TEMİN ODAK PANELİ (Dosya Detayı Gösterge Panelinin Gelişmiş CTA Versiyonu) */
        <>
          {/* 2. DOSYAYA ÖZEL KPI ŞERİDİ */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Yaklaşık Maliyet
                </span>
                <Calculator className={cn("h-4 w-4", !summaryLoading && yaklasikMaliyet <= 0 ? "text-amber-500" : "text-blue-500")} />
              </div>
              {summaryLoading ? (
                <p className="mt-2 text-lg font-black text-slate-900 dark:text-slate-100 font-mono">
                  ...
                </p>
              ) : yaklasikMaliyet <= 0 ? (
                <>
                  <p className="mt-2 text-base font-black text-amber-700 dark:text-amber-400">
                    Belirlenmedi
                  </p>
                  <button
                    type="button"
                    onClick={() => navigate({ to: APP_ROUTES.PIYASA_FIYAT_ARASTIRMASI })}
                    className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-amber-700 hover:text-amber-800 dark:text-amber-400 dark:hover:text-amber-300 cursor-pointer"
                  >
                    Piyasa Araştırmasına Git <ArrowRight className="h-3 w-3" />
                  </button>
                </>
              ) : (
                <>
                  <p className="mt-2 text-lg font-black text-slate-900 dark:text-slate-100 font-mono">
                    {formatCurrency(yaklasikMaliyet)}
                  </p>
                  <div className="mt-2">
                    <div className="flex items-center justify-between text-[10px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                      <span>22/d Limit Payı</span>
                      <span
                        className={cn(
                          "font-bold",
                          kikRatio > 100
                            ? "text-rose-600 dark:text-rose-400"
                            : kikRatio > 80
                            ? "text-amber-600 dark:text-amber-400"
                            : "text-emerald-600 dark:text-emerald-400",
                        )}
                      >
                        %{kikRatio}
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className={cn(
                          "h-full rounded-full transition-all duration-500",
                          kikRatio > 100
                            ? "bg-rose-500"
                            : kikRatio > 80
                            ? "bg-amber-500"
                            : "bg-emerald-500",
                        )}
                        style={{ width: `${Math.min(100, kikRatio)}%` }}
                      />
                    </div>
                  </div>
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
                {summaryLoading ? "..." : `${summary?.malzemeSayisi ?? 0} Kalem`}
              </p>
              <button
                type="button"
                onClick={() => navigate({ to: APP_ROUTES.HAZIRLIK_VE_IHTIYAC })}
                className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 cursor-pointer"
              >
                İhtiyaç listesine git <ArrowRight className="h-3 w-3" />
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
                {summaryLoading
                  ? "..."
                  : `${summary?.katilanFirmaSayisi ?? 0} Firma`}
              </p>
              <p className="mt-2 truncate text-[11px] text-slate-500 dark:text-slate-400">
                Seçilen:{" "}
                <strong className="text-slate-700 dark:text-slate-200">
                  {summary?.secilenFirma || "Henüz Seçilmedi"}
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
                {currentAsama.name}
              </p>
              <button
                type="button"
                onClick={() => navigate({ to: APP_ROUTES.DOSYA_DETAY })}
                className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:text-blue-700 dark:text-blue-400 cursor-pointer"
              >
                Detay merkezini aç <ArrowRight className="h-3 w-3" />
              </button>
            </div>
          </div>

          {/* 3. İKİ SÜTUNLU CTA & SÜREÇ YÖNETİM PANELİ */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* SOL TARAF (8 Kolon): Süreç Aşamaları & Hızlı Eylemler */}
            <div className="lg:col-span-8 flex flex-col gap-6">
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
                  <span className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-[11px] font-bold text-blue-700 dark:border-blue-500/30 dark:bg-blue-500/15 dark:text-blue-300">
                    Adım {Math.min(Math.max(currentStageNo, 1), 4)} / 4
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {DT_STAGES.map((stage) => {
                    const Icon = stage.icon;
                    const isDone = currentStageNo > stage.id;
                    const isCurrent = currentStageNo === stage.id;
                    return (
                      <button
                        key={stage.id}
                        type="button"
                        onClick={() => navigate({ to: stage.route })}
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
              </div>

              {/* Hızlı Eylemler (CTA Grid) */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center justify-between gap-4 mb-4">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      Hızlı Dosya Eylemleri
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Tek tıkla belge, çıktı, fatura veya denetim ekranına geçin.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenAi(activeDosya)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-purple-200 bg-purple-50 px-3 py-1.5 text-[11px] font-bold text-purple-700 hover:bg-purple-100 dark:border-purple-500/30 dark:bg-purple-500/15 dark:text-purple-300 cursor-pointer transition-colors"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    AI Karar Desteği
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {DT_QUICK_ACTIONS.map((action) => {
                    const Icon = action.icon;
                    return (
                      <button
                        key={action.route}
                        type="button"
                        onClick={() => navigate({ to: action.route })}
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
              {activeDosyaId && (
                <ActiveDosyaDenetimCard
                  activeDosyaId={activeDosyaId}
                  activeDosya={activeDosya}
                  navigate={navigate}
                />
              )}
            </div>

            {/* SAĞ TARAF (4 Kolon): Akıllı Uyarılar & Dosya Künyesi */}
            <div className="lg:col-span-4 flex flex-col gap-6">
              {/* Akıllı Uyarılar */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-amber-500" />
                    Kontrol & Uyarılar
                  </h2>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {smartAlerts.length}
                  </span>
                </div>

                {smartAlerts.length === 0 ? (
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
                    {smartAlerts.slice(0, 4).map((alert) => (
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
                        {alert.actionLink && (
                          <button
                            type="button"
                            onClick={() =>
                              navigate({
                                to: alert.actionLink,
                                search: alert.actionSearch as any,
                              })
                            }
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
                    onClick={() => navigate({ to: APP_ROUTES.DOSYA_KUNYE })}
                    className="text-[11px] font-semibold text-blue-600 hover:text-blue-700 dark:text-blue-400 cursor-pointer"
                  >
                    Düzenle
                  </button>
                </div>

                <dl className="divide-y divide-slate-100 text-xs dark:divide-slate-800">
                  <div className="flex items-center justify-between gap-3 py-2">
                    <dt className="text-slate-500 dark:text-slate-400">Birim</dt>
                    <dd className="font-semibold text-slate-800 dark:text-slate-100 text-right truncate">
                      {summary?.birimAdi || harcamaBirimAdi || "-"}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3 py-2">
                    <dt className="text-slate-500 dark:text-slate-400">
                      Bütçe Kodu
                    </dt>
                    <dd className="font-mono font-semibold text-slate-800 dark:text-slate-100">
                      {summary?.butceKodu || "-"}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3 py-2">
                    <dt className="text-slate-500 dark:text-slate-400">
                      Alım Usulü
                    </dt>
                    <dd className="font-semibold text-slate-800 dark:text-slate-100 text-right">
                      {summary?.ihaleSekli || "-"}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3 py-2">
                    <dt className="text-slate-500 dark:text-slate-400">
                      Sözleşme Türü
                    </dt>
                    <dd className="font-semibold text-slate-800 dark:text-slate-100 text-right">
                      {summary?.teklifSozlesmeTuru || "-"}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3 py-2">
                    <dt className="text-slate-500 dark:text-slate-400">KDV</dt>
                    <dd className="font-semibold text-slate-800 dark:text-slate-100">
                      %{summary?.kdv || "20"}
                    </dd>
                  </div>
                </dl>

                <button
                  type="button"
                  onClick={onSwitchToGeneral}
                  className="mt-4 w-full rounded-xl border border-slate-200 bg-slate-50 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                >
                  Genel Kurum Bakışına Geç
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
