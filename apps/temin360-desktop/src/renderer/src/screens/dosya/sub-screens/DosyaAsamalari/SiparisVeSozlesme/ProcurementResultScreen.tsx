import React, { useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  Building2,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  Clock,
  ExternalLink,
  FileCheck,
  FileCheck2,
  FileText,
  Hash,
  History,
  Info,
  Package,
  Printer,
  Receipt,
  ReceiptText,
  ShieldCheck,
  Trophy,
  Truck,
} from "lucide-react";
import { APP_ROUTES } from "../../../../../constants/routeConstants";
import { cn } from "../../../../../utils/cn";
import { WinnerDocumentsMenu } from "../components/WinnerDocumentsMenu";
import { FirmaStats, IslemlerData } from "./components/types";

export interface ProcurementResultScreenProps {
  dosyaId?: number | null;
  dosyaBaslik?: string;
  dosyaNo?: string;
  dosyaAciklama?: string;
  alimUsulu?: string;
  kurumAdi?: string;
  birimAdi?: string;
  isMalAlimi?: boolean;
  kazananFirmaId: number;
  kazananFirmaUnvan: string;
  firmaStats: FirmaStats;
  islemlerData: IslemlerData;
  sonucOnayEkler: string[];
  savedFeedback: boolean;
  formatCurrency: (val: number | null) => string;
  handleUpdateTeslimGunu: (gun: number) => Promise<void>;
  handleUpdateTeslimTarihi: (dateStr: string) => Promise<void>;
  handleToggleSozlesme: () => Promise<void>;
  onPrintResultApproval: () => void;
  onPrintAcceptanceLetter: () => void;
  onPrintOrderForm: () => void;
  onPrintButceSorgusu: () => void;
  onPrintContractInvitation: () => void;
  onPrintContract: () => void;
  onPrintContractAlternative: () => void;
  onPrintContractLong: () => void;
  onSwitchToKabulTab?: () => void;
  kalemSayisi?: number;
  sonucOnayStatus?: "completed" | "progress" | "pending";
  siparisFormuStatus?: "completed" | "progress" | "pending";
}

type StepStatus = "completed" | "progress" | "pending";
type TabId = "overview" | "documents" | "history";

function formatDateTR(raw?: string | null): string {
  if (!raw) return "—";
  const datePart = String(raw).slice(0, 10);
  const parts = datePart.split("-");
  if (parts.length === 3) {
    return `${parts[2]}.${parts[1]}.${parts[0]}`;
  }
  return raw;
}

export default function ProcurementResultScreen({
  dosyaBaslik,
  dosyaNo,
  dosyaAciklama,
  alimUsulu,
  kurumAdi,
  birimAdi,
  isMalAlimi,
  kazananFirmaId,
  kazananFirmaUnvan,
  firmaStats,
  islemlerData,
  sonucOnayEkler,
  savedFeedback,
  formatCurrency,
  handleUpdateTeslimGunu,
  handleUpdateTeslimTarihi,
  handleToggleSozlesme,
  onPrintResultApproval,
  onPrintAcceptanceLetter,
  onPrintOrderForm,
  onPrintButceSorgusu,
  onPrintContractInvitation,
  onPrintContract,
  onPrintContractAlternative,
  onPrintContractLong,
  onSwitchToKabulTab,
  kalemSayisi,
  sonucOnayStatus = "pending",
  siparisFormuStatus = "progress",
}: ProcurementResultScreenProps): React.JSX.Element {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<TabId>("overview");

  const hasSozlesme = Boolean(
    islemlerData.sozlesmeYapilacakMi || firmaStats.sozlesmeYapilacakMi,
  );
  const teslimGunu = islemlerData.teslimGunu || 7;
  const teklifToplami = firmaStats.teklifToplami ?? 0;
  const tahminiKdv = teklifToplami > 0 ? teklifToplami * 0.2 : 0;
  const kdvDahil = teklifToplami > 0 ? teklifToplami + tahminiKdv : 0;
  const tasarrufOrani =
    firmaStats.yaklasikMaliyet && firmaStats.teklifToplami
      ? ((firmaStats.yaklasikMaliyet - firmaStats.teklifToplami) /
          firmaStats.yaklasikMaliyet) *
        100
      : null;

  const handleOpenFirmaDetay = (): void => {
    void navigate({
      to: APP_ROUTES.FIRMALAR,
      search: {
        firmaId: kazananFirmaId,
        firmaAdi: kazananFirmaUnvan || undefined,
      },
    });
  };

  const steps = useMemo(
    () => [
      {
        id: "order",
        title: "Sipariş Formu & Kabul Edilen Teklif",
        description:
          siparisFormuStatus === "completed"
            ? `${teslimGunu} takvim günü teslim süreli sipariş belgesi oluşturuldu`
            : `${teslimGunu} takvim günü teslim süreli tebligat ve sipariş belgesi`,
        date: islemlerData.teslimTarihi
          ? formatDateTR(islemlerData.teslimTarihi)
          : "",
        status: siparisFormuStatus as StepStatus,
        actionLabel:
          siparisFormuStatus === "completed"
            ? "Sipariş Formunu Gör"
            : "Sipariş Formunu Aç",
        onAction: onPrintOrderForm,
      },
      {
        id: "inspection",
        title: "Muayene ve Kabul",
        description: isMalAlimi
          ? "Mal teslimi ve muayene kabul tutanağı işlemleri"
          : "Hizmet/yapım kabul tutanağı işlemleri",
        date: "",
        status: "pending" as StepStatus,
        actionLabel: isMalAlimi ? "Kabul Sekmesine Git" : "Kabul Adımına Git",
        onAction: () => {
          if (onSwitchToKabulTab) {
            onSwitchToKabulTab();
          } else {
            void navigate({ to: APP_ROUTES.KABUL_VE_ODEME });
          }
        },
      },
      {
        id: "invoice",
        title: "Fatura ve Ödeme",
        description: "Fatura kaydı ve ödeme emri işlemleri",
        date: "",
        status: "pending" as StepStatus,
        actionLabel: isMalAlimi ? "Ödeme Sekmesine Git" : "Fatura Ekranına Git",
        onAction: () => {
          if (onSwitchToKabulTab) {
            onSwitchToKabulTab();
          } else {
            void navigate({ to: APP_ROUTES.KABUL_VE_ODEME });
          }
        },
      },
    ],
    [
      siparisFormuStatus,
      teslimGunu,
      islemlerData.teslimTarihi,
      isMalAlimi,
      onPrintOrderForm,
      onSwitchToKabulTab,
      navigate,
    ],
  );

  const completed = steps.filter((s) => s.status === "completed").length;
  const progress = Math.round((completed / steps.length) * 100);
  const nextStep = steps.find((s) => s.status !== "completed");

  const documentRows = [
    {
      id: "order",
      name: "Sipariş Formu / Kabul Edilen Teklif",
      desc: `${teslimGunu} gün teslim süreli sipariş belgesi`,
      action: onPrintOrderForm,
    },
    {
      id: "acceptance",
      name: "Kabul Edilen Teklif Mektubu",
      desc: "Kazanan istekliye tebliğ edilecek kabul yazısı",
      action: onPrintAcceptanceLetter,
    },
    {
      id: "butce",
      name: "Bütçe Sorgusu / Ödenek Uygunluk Belgesi",
      desc: "1. adım bütçe ve ödenek teyit çıktısı",
      action: onPrintButceSorgusu,
    },
  ];

  return (
    <div className="space-y-5 text-slate-800 dark:text-slate-100 animate-in fade-in duration-300">
      {/* ═══ Üst Özet & V1'den Güzelleştirilmiş Yüklenici Firma Kartı ═══ */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        {/* Dosya Başlık Şeridi */}
        <div className="flex flex-col justify-between gap-4 border-b border-slate-100 p-5 dark:border-slate-800 lg:flex-row lg:items-center">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-blue-50 px-2.5 py-1 text-[11px] font-bold uppercase text-blue-700 dark:bg-blue-950/50 dark:text-blue-300">
                {alimUsulu || "Doğrudan Temin"}
              </span>
              {dosyaNo && (
                <span className="rounded-md bg-slate-100 px-2.5 py-1 font-mono text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  {dosyaNo}
                </span>
              )}
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                <CheckCircle2 size={13} />
                Firma Belirlendi
              </span>
            </div>
            <h2 className="mt-2.5 truncate text-lg font-bold text-slate-900 dark:text-white">
              {dosyaBaslik || "Alım Sonuçlandırma"}
            </h2>
            {dosyaAciklama && (
              <p className="mt-0.5 line-clamp-1 text-xs text-slate-500 dark:text-slate-400">
                {dosyaAciklama}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onPrintOrderForm}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs transition-all hover:bg-blue-700 cursor-pointer active:scale-95"
            >
              <FileCheck2 size={15} />
              Sipariş Formu
            </button>
            <WinnerDocumentsMenu
              sozlesmeYapilacakMi={hasSozlesme}
              onPrintResultApproval={onPrintResultApproval}
              onPrintAcceptanceLetter={onPrintAcceptanceLetter}
              onPrintOrderForm={onPrintOrderForm}
              onPrintButceSorgusu={onPrintButceSorgusu}
              onPrintContractInvitation={onPrintContractInvitation}
              onPrintContract={onPrintContract}
              onPrintContractAlternative={onPrintContractAlternative}
              onPrintContractLong={onPrintContractLong}
              onEkapBlacklistQuery={() => {
                window.electron?.ipcRenderer.send("window:open-external", {
                  url: "https://ekapv2.kik.gov.tr/sorgulamalar/yasak-sorgulama",
                  title: "EKAP Kamu İhale Yasaklı Sorgulama",
                });
              }}
              onEdevletBlacklistQuery={() => {
                window.electron?.ipcRenderer.send("window:open-external", {
                  url: "https://www.turkiye.gov.tr/kik-yasakli-sorgula",
                  title: "e-Devlet KİK Yasaklılık Sorgulama",
                });
              }}
            />
          </div>
        </div>

        {/* Yüklenici Firma Kartı (V1 Özellikleri + V2 Görsel Dili) + Tutar Kutusu */}
        <div className="grid gap-5 p-5 lg:grid-cols-[1fr_320px]">
          <div className="flex flex-col justify-between gap-4">
            <div>
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <Trophy size={16} className="text-emerald-600 dark:text-emerald-400" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                  Kazanan / Yüklenici Firma
                </h3>
                {firmaStats.isResenWinner && (
                  <span
                    className="inline-flex items-center gap-1 rounded border border-blue-200 bg-blue-50 px-1.5 py-0.5 text-[10px] font-bold text-blue-700 dark:border-blue-800 dark:bg-blue-950/50 dark:text-blue-300"
                    title="Kazanan firma teklifler veya belge kayıtlarına göre otomatik belirlendi."
                  >
                    ⚡ Re&apos;sen{" "}
                    {firmaStats.resenReason === "LOWEST_BID"
                      ? "(En Düşük Teklif)"
                      : firmaStats.resenReason === "SINGLE_FIRM"
                        ? "(Tek İstekli)"
                        : "(Belge Korumalı)"}
                  </span>
                )}
                {firmaStats.yasaklilikDurumu && (
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-bold",
                      firmaStats.yasaklilikDurumu === "Temiz" &&
                        "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300",
                      firmaStats.yasaklilikDurumu === "Yasaklı" &&
                        "border-red-200 bg-red-50 text-red-700 dark:border-red-800/60 dark:bg-red-950/40 dark:text-red-300",
                      firmaStats.yasaklilikDurumu === "Sorgulanmadı" &&
                        "border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400",
                    )}
                  >
                    <ShieldCheck size={11} />
                    {firmaStats.yasaklilikDurumu}
                  </span>
                )}
              </div>

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="flex h-13 w-13 shrink-0 items-center justify-center rounded-xl border border-emerald-200/70 bg-emerald-50 text-emerald-600 dark:border-emerald-800/50 dark:bg-emerald-950/40 dark:text-emerald-400">
                  <Building2 size={24} />
                </div>
                <div className="min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={handleOpenFirmaDetay}
                    className="truncate text-left text-base font-extrabold text-slate-900 hover:text-blue-600 hover:underline dark:text-white dark:hover:text-blue-400 cursor-pointer"
                  >
                    {kazananFirmaUnvan || "Seçili Firma"}
                  </button>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-mono">
                      VKN: {firmaStats.vergiNo || "—"}
                    </span>
                    {firmaStats.istekliFirmaSayisi > 0 && (
                      <span>{firmaStats.istekliFirmaSayisi} istekli firma</span>
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleOpenFirmaDetay}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-blue-700 cursor-pointer"
                >
                  Firma Detayı
                  <ExternalLink size={13} />
                </button>
              </div>
            </div>

            {/* V1'deki Kompakt Metrikler → V2 Izgara */}
            <div className="grid grid-cols-2 gap-2.5 border-t border-slate-100 pt-4 sm:grid-cols-4 dark:border-slate-800">
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2 dark:border-slate-800 dark:bg-slate-850/60">
                <span className="block text-[10px] font-bold uppercase text-slate-400">
                  Yaklaşık Maliyet
                </span>
                <span className="mt-0.5 block text-xs font-black text-slate-800 dark:text-slate-100">
                  {formatCurrency(firmaStats.yaklasikMaliyet)}
                </span>
              </div>
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2 dark:border-slate-800 dark:bg-slate-850/60">
                <span className="block text-[10px] font-bold uppercase text-slate-400">
                  Tasarruf
                </span>
                <span
                  className={cn(
                    "mt-0.5 block text-xs font-black",
                    tasarrufOrani !== null && tasarrufOrani >= 0
                      ? "text-emerald-600 dark:text-emerald-400"
                      : tasarrufOrani !== null
                        ? "text-red-600 dark:text-red-400"
                        : "text-slate-500",
                  )}
                >
                  {tasarrufOrani !== null ? `%${tasarrufOrani.toFixed(1)}` : "—"}
                </span>
              </div>
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2 dark:border-slate-800 dark:bg-slate-850/60">
                <span className="block text-[10px] font-bold uppercase text-slate-400">
                  Teslim Süresi
                </span>
                <span className="mt-0.5 block text-xs font-black text-amber-600 dark:text-amber-400">
                  {teslimGunu} Gün
                </span>
              </div>
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2 dark:border-slate-800 dark:bg-slate-850/60">
                <span className="block text-[10px] font-bold uppercase text-slate-400">
                  Kalem Sayısı
                </span>
                <span className="mt-0.5 block text-xs font-black text-slate-800 dark:text-slate-100">
                  {kalemSayisi !== undefined ? `${kalemSayisi} Kalem` : "—"}
                </span>
              </div>
            </div>
          </div>

          {/* Sağ: Alım Tutarı Kutusu */}
          <div className="flex flex-col justify-between rounded-xl border border-emerald-200/80 bg-emerald-50/60 p-4 dark:border-emerald-900/60 dark:bg-emerald-950/20">
            <div>
              <p className="text-[10.5px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                Alım Tutarı (Teklif)
              </p>
              <p className="mt-1.5 text-2xl font-black tracking-tight text-slate-900 dark:text-white">
                {formatCurrency(firmaStats.teklifToplami)}
              </p>
              <p className="text-[10.5px] text-slate-500 dark:text-slate-400">
                KDV Hariç Kazanan Teklif
              </p>
            </div>
            <div className="mt-4 space-y-1.5 border-t border-emerald-200/70 pt-3 text-xs dark:border-emerald-900/50">
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">
                  Tahmini KDV (%20)
                </span>
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  {teklifToplami > 0 ? formatCurrency(tahminiKdv) : "—"}
                </span>
              </div>
              <div className="flex justify-between border-t border-emerald-200/70 pt-1.5 dark:border-emerald-900/50">
                <span className="font-bold text-slate-800 dark:text-slate-100">
                  Genel Toplam
                </span>
                <span className="font-black text-emerald-700 dark:text-emerald-300">
                  {teklifToplami > 0 ? formatCurrency(kdvDahil) : "—"}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ═══ Sekmeler ═══ */}
      <div className="flex gap-1 overflow-x-auto border-b border-slate-200 dark:border-slate-800">
        {(
          [
            ["overview", "Genel Bakış"],
            ["documents", "Belgeler"],
            ["history", "Bilgi & Özet"],
          ] as Array<[TabId, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveTab(id)}
            className={cn(
              "whitespace-nowrap border-b-2 px-3.5 py-2.5 text-xs font-bold transition-colors cursor-pointer",
              activeTab === id
                ? "border-blue-600 text-blue-700 dark:border-blue-400 dark:text-blue-400"
                : "border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {activeTab === "overview" && (
        <div className="grid items-start gap-5 lg:grid-cols-[1fr_340px]">
          {/* Sol: İşlem Süreci + Teslimat + Sözleşme */}
          <div className="space-y-5">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Alım İşlem Süreci
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Doğrudan temin sonrasındaki işlem ve belge adımları
                  </p>
                </div>
                <span className="rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-700 dark:bg-blue-950/50 dark:text-blue-300">
                  %{progress} Hazır
                </span>
              </div>

              <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className="h-full rounded-full bg-blue-600 transition-all"
                  style={{ width: `${progress}%` }}
                />
              </div>

              <div className="mt-6 space-y-0">
                {steps.map((step, index) => {
                  const done = step.status === "completed";
                  const active = step.status === "progress";
                  const icons: Record<string, React.ReactNode> = {
                    "sonuc-onay": <FileCheck size={18} />,
                    order: <FileText size={18} />,
                    inspection: <ClipboardCheck size={18} />,
                    invoice: <Receipt size={18} />,
                  };

                  return (
                    <div key={step.id} className="flex gap-3.5">
                      <div className="flex flex-col items-center">
                        <div
                          className={cn(
                            "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
                            done
                              ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400"
                              : active
                                ? "bg-blue-100 text-blue-700 dark:bg-blue-950/50 dark:text-blue-400"
                                : "bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500",
                          )}
                        >
                          {done ? <CheckCircle2 size={19} /> : icons[step.id]}
                        </div>
                        {index !== steps.length - 1 && (
                          <div
                            className={cn(
                              "my-1 min-h-10 w-px flex-1",
                              done
                                ? "bg-emerald-200 dark:bg-emerald-900"
                                : "bg-slate-200 dark:bg-slate-800",
                            )}
                          />
                        )}
                      </div>

                      <div className="flex-1 pb-5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                              {step.title}
                            </h4>
                            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                              {step.description}
                            </p>
                          </div>
                          <span
                            className={cn(
                              "rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                              done
                                ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
                                : active
                                  ? "bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300"
                                  : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400",
                            )}
                          >
                            {done
                              ? "Onaylandı / Hazır"
                              : active
                                ? "Sıradaki Adım"
                                : "Bekliyor"}
                          </span>
                        </div>

                        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                          {step.date ? (
                            <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                              <CalendarDays size={12} />
                              {step.date}
                            </span>
                          ) : (
                            <span />
                          )}
                          <button
                            type="button"
                            onClick={step.onAction}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 dark:border-slate-700 dark:text-slate-200 dark:hover:border-blue-700 dark:hover:bg-blue-950/40 cursor-pointer"
                          >
                            {step.actionLabel}
                            <ChevronRight size={13} />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Teslimat Süresi & Tarihi (Gerçek DB Bağlantılı) */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Clock size={17} className="text-blue-600 dark:text-blue-400" />
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Teslimat Süresi &amp; Tarihi
                  </h3>
                </div>
                {savedFeedback && (
                  <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
                    <CheckCircle2 size={12} />
                    Kaydedildi
                  </span>
                )}
              </div>

              <div className="mt-3 flex flex-wrap gap-1.5">
                {[3, 7, 10, 15, 30, 60].map((gun) => (
                  <button
                    key={gun}
                    type="button"
                    onClick={() => void handleUpdateTeslimGunu(gun)}
                    className={cn(
                      "rounded-lg border px-3 py-1.5 text-xs font-bold transition-all cursor-pointer",
                      teslimGunu === gun
                        ? "border-blue-600 bg-blue-600 text-white shadow-2xs"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:border-blue-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300",
                    )}
                  >
                    {gun} Gün
                  </button>
                ))}
              </div>

              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] font-bold text-slate-500">
                    Özel Gün Sayısı
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={365}
                    value={islemlerData.teslimGunu || ""}
                    onChange={(e) => {
                      const val = parseInt(e.target.value, 10);
                      if (!isNaN(val) && val > 0) {
                        void handleUpdateTeslimGunu(val);
                      }
                    }}
                    className="h-9 rounded-lg border border-slate-200 bg-slate-50/50 px-3 text-xs font-bold text-slate-800 outline-none focus:ring-1 focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-950/50 dark:text-slate-100"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] font-bold text-slate-500">
                    Tahmini Teslim Tarihi
                  </span>
                  <input
                    type="date"
                    value={islemlerData.teslimTarihi || ""}
                    onChange={(e) =>
                      void handleUpdateTeslimTarihi(e.target.value)
                    }
                    className="h-9 rounded-lg border border-slate-200 bg-slate-50/50 px-3 text-xs font-medium text-slate-800 outline-none focus:ring-1 focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-950/50 dark:text-slate-100"
                  />
                </label>
              </div>
            </section>

            {/* İsteğe Bağlı Sözleşme İşlemleri (Gerçek DB Bağlantılı) */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-start justify-between gap-4">
                <div className="flex gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-600 dark:bg-violet-950/50 dark:text-violet-400">
                    <FileCheck size={20} />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Sözleşme İşlemleri
                    </h3>
                    <p className="mt-1 max-w-lg text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                      Doğrudan teminde sözleşme imzalanması kural olarak zorunlu
                      değildir. İhtiyaç görülmesi halinde ayrıca düzenlenebilir.
                    </p>
                  </div>
                </div>
                <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-[10.5px] font-semibold text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                  İsteğe Bağlı
                </span>
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
                <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={hasSozlesme}
                    onChange={() => void handleToggleSozlesme()}
                    className="h-4 w-4 rounded accent-violet-600"
                  />
                  Bu alım için sözleşme düzenlenecek
                </label>
              </div>
              {hasSozlesme && (
                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={onPrintContractInvitation}
                    className="rounded-xl bg-violet-600 px-3 py-2 text-xs font-bold text-white hover:bg-violet-700 cursor-pointer"
                  >
                    Sözleşmeye Davet Mektubu
                  </button>
                  <button
                    type="button"
                    onClick={onPrintContract}
                    className="rounded-xl border border-violet-300 bg-white px-3 py-2 text-xs font-bold text-violet-700 hover:bg-violet-50 dark:border-violet-800 dark:bg-slate-800 dark:text-violet-300 cursor-pointer"
                  >
                    Doğrudan Temin Sözleşmesi
                  </button>
                  <button
                    type="button"
                    onClick={onPrintContractAlternative}
                    className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                  >
                    Alternatif Sözleşme
                  </button>
                  <button
                    type="button"
                    onClick={onPrintContractLong}
                    className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                  >
                    Uzun Form Sözleşme
                  </button>
                </div>
              )}
            </section>
          </div>

          {/* Sağ Sidebar */}
          <aside className="space-y-4">
            <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Sonraki İşlem
              </h3>
              {nextStep ? (
                <>
                  <div className="mt-3 flex items-center gap-3 rounded-xl bg-blue-50 p-3 dark:bg-blue-950/30">
                    <div className="rounded-lg bg-white p-2 text-blue-600 dark:bg-slate-800 dark:text-blue-400">
                      {nextStep.id === "order" ? (
                        <FileText size={19} />
                      ) : nextStep.id === "inspection" ? (
                        <ClipboardCheck size={19} />
                      ) : (
                        <Receipt size={19} />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-[11px] text-blue-600 dark:text-blue-400">
                        Sıradaki aşama
                      </p>
                      <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                        {nextStep.title}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={nextStep.onAction}
                    className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-blue-700 cursor-pointer"
                  >
                    {nextStep.actionLabel}
                    <ChevronRight size={15} />
                  </button>
                </>
              ) : (
                <p className="mt-3 rounded-xl bg-emerald-50 p-3 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300">
                  Tüm işlem aşamaları hazır.
                </p>
              )}
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Hızlı Belgeler
              </h3>
              <div className="mt-3 space-y-2">
                {[
                  {
                    icon: <FileText size={16} />,
                    label: "Sipariş Formu",
                    onClick: onPrintOrderForm,
                  },
                  {
                    icon: <FileCheck2 size={16} />,
                    label: "Kabul Edilen Teklif Mektubu",
                    onClick: onPrintAcceptanceLetter,
                  },
                  {
                    icon: <ReceiptText size={16} />,
                    label: "Bütçe Sorgusu Belgesi",
                    onClick: onPrintButceSorgusu,
                  },
                ].map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={item.onClick}
                    className="flex w-full items-center gap-2.5 rounded-xl border border-slate-100 p-2.5 text-left text-xs font-semibold text-slate-700 transition-colors hover:border-blue-200 hover:bg-blue-50 dark:border-slate-800 dark:text-slate-200 dark:hover:border-blue-800 dark:hover:bg-blue-950/30 cursor-pointer"
                  >
                    <span className="text-slate-500 dark:text-slate-400">
                      {item.icon}
                    </span>
                    <span className="flex-1">{item.label}</span>
                    <ChevronRight size={14} className="text-slate-400" />
                  </button>
                ))}
              </div>
            </section>

            <section className="rounded-2xl border border-amber-200/80 bg-amber-50/60 p-4 dark:border-amber-800/50 dark:bg-amber-950/20">
              <div className="flex items-start gap-2">
                <Info
                  size={16}
                  className="mt-0.5 shrink-0 text-amber-600 dark:text-amber-400"
                />
                <div className="text-[11px] leading-snug text-amber-900 dark:text-amber-200">
                  <strong className="block">Bütçe &amp; Onay 1. Adımda</strong>
                  4734 gereği bütçe ve ödenek tertibi 1. aşamadan yönetilir.
                </div>
              </div>
              <button
                type="button"
                onClick={() => void navigate({ to: APP_ROUTES.HAZIRLIK_VE_IHTIYAC })}
                className="mt-2.5 inline-flex w-full items-center justify-center gap-1 rounded-lg border border-amber-300 bg-white py-1.5 text-xs font-bold text-amber-800 hover:bg-amber-100/70 dark:border-amber-700 dark:bg-slate-900 dark:text-amber-300 cursor-pointer"
              >
                1. Adıma Git
                <ChevronRight size={13} />
              </button>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Dosya Bilgileri
              </h3>
              <div className="mt-3 space-y-3">
                <InfoRow
                  icon={<Building2 size={14} />}
                  label="Kurum / Birim"
                  value={kurumAdi || birimAdi || "—"}
                />
                <InfoRow
                  icon={<Hash size={14} />}
                  label="Dosya No"
                  value={dosyaNo || "—"}
                />
                <InfoRow
                  icon={<Package size={14} />}
                  label="Kalem Sayısı"
                  value={kalemSayisi !== undefined ? `${kalemSayisi} Kalem` : "—"}
                />
              </div>
            </section>
          </aside>
        </div>
      )}

      {activeTab === "documents" && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Dosya Belgeleri
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Bu aşamada oluşturabileceğin tüm belgeler
              </p>
            </div>
            <button
              type="button"
              onClick={onPrintOrderForm}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <Printer size={14} />
              Sipariş Formunu Yazdır
            </button>
          </div>
          <div className="mt-4 space-y-2.5">
            {documentRows.map((doc) => (
              <div
                key={doc.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 p-3.5 dark:border-slate-800"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <FileText size={18} className="shrink-0 text-blue-600 dark:text-blue-400" />
                  <div className="min-w-0">
                    <span className="block text-xs font-bold text-slate-800 dark:text-slate-100">
                      {doc.name}
                    </span>
                    <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                      {doc.desc}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={doc.action}
                  className="text-xs font-bold text-blue-600 hover:underline dark:text-blue-400 cursor-pointer"
                >
                  Görüntüle / Yazdır
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {activeTab === "history" && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <History size={16} className="text-blue-600 dark:text-blue-400" />
            Özet Bilgiler
          </h3>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <InfoRow
              icon={<Building2 size={14} />}
              label="Yüklenici Firma"
              value={kazananFirmaUnvan || "—"}
            />
            <InfoRow
              icon={<Hash size={14} />}
              label="VKN"
              value={firmaStats.vergiNo || "—"}
            />
            <InfoRow
              icon={<Truck size={14} />}
              label="Teslim Süresi"
              value={`${teslimGunu} Takvim Günü`}
            />
            <InfoRow
              icon={<CalendarDays size={14} />}
              label="Tahmini Teslim Tarihi"
              value={formatDateTR(islemlerData.teslimTarihi)}
            />
            <InfoRow
              icon={<FileCheck size={14} />}
              label="Sözleşme Durumu"
              value={hasSozlesme ? "Sözleşme Düzenlenecek" : "Sözleşmesiz (Sipariş Formu)"}
            />
            <InfoRow
              icon={<ShieldCheck size={14} />}
              label="Yasaklılık Durumu"
              value={firmaStats.yasaklilikDurumu || "Sorgulanmadı"}
            />
          </div>
        </section>
      )}
    </div>
  );
}

function InfoRow({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}): React.JSX.Element {
  return (
    <div className="flex items-start gap-2">
      <span className="mt-0.5 text-slate-400">{icon}</span>
      <div className="min-w-0">
        <p className="text-[11px] text-slate-400">{label}</p>
        <p className="mt-0.5 break-words text-xs font-semibold text-slate-700 dark:text-slate-200">
          {value}
        </p>
      </div>
    </div>
  );
}
