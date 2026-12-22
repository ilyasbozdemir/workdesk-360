import React, { useMemo } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  BriefcaseBusiness,
  Building2,
  Check,
  CheckCircle2,
  CircleDollarSign,
  ClipboardCheck,
  ExternalLink,
  Eye,
  FileText,
  Pencil,
  Receipt,
} from "lucide-react";
import { APP_ROUTES } from "../../../../../constants/routeConstants";
import { cn } from "../../../../../utils/cn";
import { FirmaStats, IslemlerData } from "./components/types";

type ProcurementType = "mal" | "hizmet";

export interface AwardedProcurementItem {
  id: string;
  number: string;
  name: string;
  type: ProcurementType;
  company: string;
  taxNumber: string;
  date: string;
  amount: number;
  status: string;
}

export interface AwardedDocumentItem {
  id: string;
  title: string;
  description: string;
  category: string;
  status: "ready" | "pending";
  onOpen: () => void;
}

export interface AwardedProcurementsScreenProps {
  activeDosyaId: number | null;
  dosyaNo?: string;
  dosyaBaslik?: string;
  alimUsulu?: string;
  isMalAlimi: boolean;
  kazananFirmaId: number;
  kazananFirmaUnvan: string;
  firmaStats: FirmaStats;
  islemlerData: IslemlerData;
  snapshots?: string[];
  formatCurrency: (val: number | null) => string;
  onPrintAcceptanceLetter: () => void;
  onPrintOrderForm: () => void;
  onSwitchToKabulTab?: () => void;
}

function formatDateTR(raw?: string | null): string {
  if (!raw) return "—";
  const part = String(raw).slice(0, 10);
  const segs = part.split("-");
  if (segs.length === 3) return `${segs[2]}.${segs[1]}.${segs[0]}`;
  return raw;
}

export default function AwardedProcurementsScreen({
  activeDosyaId,
  dosyaNo,
  dosyaBaslik,
  alimUsulu,
  isMalAlimi,
  kazananFirmaId,
  kazananFirmaUnvan,
  firmaStats,
  islemlerData,
  snapshots = [],
  formatCurrency,
  onPrintAcceptanceLetter,
  onPrintOrderForm,
  onSwitchToKabulTab,
}: AwardedProcurementsScreenProps): React.JSX.Element {
  const navigate = useNavigate();

  const hasSnapshot = (keywords: string[]): boolean =>
    snapshots.some((s) => {
      const low = String(s).toLowerCase();
      return keywords.some((k) => low.includes(k));
    });

  const currentItem: AwardedProcurementItem = useMemo(
    () => ({
      id: String(activeDosyaId ?? "active"),
      number: dosyaNo || (activeDosyaId ? `Dosya #${activeDosyaId}` : "Dosya"),
      name: dosyaBaslik || "Doğrudan Temin Alımı",
      type: isMalAlimi ? "mal" : "hizmet",
      company: kazananFirmaUnvan || "Seçili Firma",
      taxNumber: firmaStats.vergiNo || "—",
      date: formatDateTR(islemlerData.teslimTarihi),
      amount: firmaStats.teklifToplami ?? 0,
      status: "Sonuçlandırıldı",
    }),
    [
      activeDosyaId,
      dosyaNo,
      dosyaBaslik,
      isMalAlimi,
      kazananFirmaUnvan,
      firmaStats.vergiNo,
      firmaStats.teklifToplami,
      islemlerData.teslimTarihi,
    ],
  );

  const selected = currentItem;

  const openKabulOrRoute = (): void => {
    if (onSwitchToKabulTab) {
      onSwitchToKabulTab();
    } else {
      void navigate({ to: APP_ROUTES.KABUL_VE_ODEME });
    }
  };

  const currentDocuments: AwardedDocumentItem[] = useMemo(() => {
    const common: AwardedDocumentItem[] = [
      {
        id: "offer",
        title: "Kabul Edilen Teklif",
        description: "Tedarikçiden alınan ve uygun bulunan teklif",
        category: "Alım Belgeleri",
        status: hasSnapshot(["kabul-edilen-teklif"]) ? "ready" : "pending",
        onOpen: onPrintAcceptanceLetter,
      },
      {
        id: "order",
        title: "Sipariş Formu",
        description: `Tedarikçiye iletilecek ${islemlerData.teslimGunu || 7} gün süreli sipariş belgesi`,
        category: "Sipariş İşlemleri",
        status: hasSnapshot(["siparis", "kabul-edilen-teklif"])
          ? "ready"
          : "pending",
        onOpen: onPrintOrderForm,
      },
    ];

    const goods: AwardedDocumentItem[] = [
      {
        id: "goods-acceptance",
        title: "Mal Muayene ve Kabul Tutanağı",
        description: "Teslim edilen malların muayene ve kabul belgesi",
        category: "Muayene ve Kabul",
        status: hasSnapshot(["muayene-kabul"]) ? "ready" : "pending",
        onOpen: openKabulOrRoute,
      },
    ];

    const service: AwardedDocumentItem[] = [
      {
        id: "service-offer",
        title: "Hizmet İşleri Kabul Teklif Belgesi",
        description: "Hizmet kabul teklifinin hazırlanması",
        category: "Muayene ve Kabul",
        status: hasSnapshot(["hizmet-kabul-teklif"]) ? "ready" : "pending",
        onOpen: openKabulOrRoute,
      },
      {
        id: "service-acceptance",
        title: "Hizmet İşleri Kabul Tutanağı",
        description: "Hizmetin kabul edildiğini gösteren tutanak",
        category: "Muayene ve Kabul",
        status: hasSnapshot(["hizmet-kabul", "muayene-kabul"])
          ? "ready"
          : "pending",
        onOpen: openKabulOrRoute,
      },
    ];

    const payment: AwardedDocumentItem[] = [
      {
        id: "payment",
        title: "Ödeme Yazısı",
        description: "Ödeme sürecine ilişkin resmi yazı ve evraklar",
        category: "Ödeme İşlemleri",
        status: hasSnapshot(["odeme-emri", "odeme"]) ? "ready" : "pending",
        onOpen: openKabulOrRoute,
      },
    ];

    return [
      ...common,
      ...(selected.type === "mal" ? goods : service),
      ...payment,
    ];
  }, [
    selected.type,
    islemlerData.teslimGunu,
    snapshots,
    onPrintAcceptanceLetter,
    onPrintOrderForm,
  ]);

  const groups = [
    "Alım Belgeleri",
    "Sipariş İşlemleri",
    "Muayene ve Kabul",
    "Ödeme İşlemleri",
  ];

  const handleOpenFirmaDetay = (): void => {
    void navigate({
      to: APP_ROUTES.FIRMALAR,
      search: {
        firmaId: kazananFirmaId,
        firmaAdi: kazananFirmaUnvan || undefined,
      },
    });
  };

  return (
    <div className="space-y-5 text-slate-800 dark:text-slate-100 animate-in fade-in duration-300">
      {/* HEADER */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Kazanılan Doğrudan Teminler (V3)
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Sonuçlandırılan alımların sipariş, kabul ve ödeme belgelerini tek
            merkezden yönetin
          </p>
        </div>
        <div className="rounded-xl bg-blue-50 p-2.5 text-blue-700 dark:bg-blue-950/50 dark:text-blue-400">
          <BriefcaseBusiness size={20} />
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[310px_1fr]">
        {/* LEFT LIST */}
        <aside className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">Aktif Alım</h3>
              <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-bold text-blue-700 dark:bg-blue-950/50 dark:text-blue-300">
                {selected.type === "mal" ? "Mal Alımı" : "Hizmet Alımı"}
              </span>
            </div>

            <div className="mt-3 w-full rounded-xl border border-blue-400 bg-blue-50/70 p-3 text-left ring-1 ring-blue-100 dark:border-blue-700 dark:bg-blue-950/30 dark:ring-blue-900/40">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] font-bold text-blue-700 dark:text-blue-300">
                  {selected.number}
                </span>
                <CheckCircle2 size={15} className="text-blue-600 dark:text-blue-400" />
              </div>
              <p className="mt-1.5 text-xs font-bold text-slate-900 dark:text-white">
                {selected.name}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                {selected.company}
              </p>
              <div className="mt-2.5 flex items-center justify-between">
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  {selected.type === "mal" ? "Mal Alımı" : "Hizmet Alımı"}
                </span>
                <span className="text-xs font-black text-slate-900 dark:text-white">
                  {formatCurrency(selected.amount)}
                </span>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-blue-100 bg-blue-50 p-4 dark:border-blue-900/50 dark:bg-blue-950/20">
            <div className="flex items-center gap-2 text-blue-700 dark:text-blue-300">
              <CheckCircle2 size={16} />
              <span className="text-xs font-bold">
                Alım Türüne Göre Otomatik
              </span>
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed text-blue-700/80 dark:text-blue-300/80">
              Belgeler alım türüne göre değişir: Mal alımında Mal Muayene ve
              Kabul Tutanağı, Hizmet alımında Kabul Teklif Belgesi ve Hizmet
              Kabul Tutanağı listelenir.
            </p>
          </div>
        </aside>

        {/* RIGHT DETAIL */}
        <section className="min-w-0 space-y-5">
          {/* AWARD SUMMARY */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-5 dark:border-slate-800">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-blue-50 px-2.5 py-1 font-mono text-[11px] font-bold text-blue-700 dark:bg-blue-950/50 dark:text-blue-300">
                    {selected.number}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                    <Check size={12} /> Kazanıldı
                  </span>
                </div>
                <h3 className="mt-2.5 text-base font-bold text-slate-900 dark:text-white">
                  {selected.name}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {selected.type === "mal" ? "Mal Alımı" : "Hizmet Alımı"} ·{" "}
                  {alimUsulu || "Doğrudan Temin"}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[11px] text-slate-400">Alım Tutarı</p>
                <p className="mt-0.5 text-xl font-black text-slate-900 dark:text-white">
                  {formatCurrency(selected.amount)}
                </p>
              </div>
            </div>

            <div className="grid gap-4 p-5 sm:grid-cols-2">
              <div className="flex items-center gap-3">
                <div className="rounded-xl bg-blue-50 p-2.5 text-blue-600 dark:bg-blue-950/50 dark:text-blue-400">
                  <Building2 size={20} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] text-slate-400">
                    Kazanan Firma / Tedarikçi
                  </p>
                  <button
                    type="button"
                    onClick={handleOpenFirmaDetay}
                    className="mt-0.5 inline-flex items-center gap-1.5 truncate text-left text-xs font-bold text-slate-900 hover:text-blue-600 hover:underline dark:text-white dark:hover:text-blue-400 cursor-pointer"
                  >
                    <span className="truncate">{selected.company}</span>
                    <ExternalLink size={12} className="shrink-0" />
                  </button>
                  <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                    VKN: {selected.taxNumber}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="rounded-xl bg-emerald-50 p-2.5 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400">
                  <CircleDollarSign size={20} />
                </div>
                <div>
                  <p className="text-[11px] text-slate-400">Alım Türü</p>
                  <p className="mt-0.5 text-xs font-bold text-slate-900 dark:text-white">
                    {selected.type === "mal" ? "Mal Alımı" : "Hizmet Alımı"}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {alimUsulu || "4734 s. KİK Md. 22"}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* DOCUMENT MANAGEMENT */}
          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-5 dark:border-slate-800">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Alım İşlemleri ve Belgeler
                </h3>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Alım türüne göre oluşturulması gereken belgeler (gerçek
                  şablon önizleme ve düzenleme ekranını açar)
                </p>
              </div>
              <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {currentDocuments.length} Belge
              </span>
            </div>

            <div className="space-y-5 p-5">
              {groups.map((group) => {
                const groupItems = currentDocuments.filter(
                  (d) => d.category === group,
                );
                if (!groupItems.length) return null;

                return (
                  <div key={group}>
                    <div className="mb-2.5 flex items-center gap-2">
                      <span className="h-4 w-1 rounded-full bg-blue-600" />
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                        {group}
                      </h4>
                    </div>

                    <div className="space-y-2.5">
                      {groupItems.map((doc) => (
                        <div
                          key={doc.id}
                          className="flex flex-col gap-3 rounded-xl border border-slate-200 p-3.5 transition hover:border-blue-300 dark:border-slate-800 dark:hover:border-blue-700 sm:flex-row sm:items-center"
                        >
                          <div
                            className={cn(
                              "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
                              doc.status === "ready"
                                ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400"
                                : "bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-400",
                            )}
                          >
                            {doc.id === "payment" ? (
                              <Receipt size={19} />
                            ) : doc.id.includes("acceptance") ? (
                              <ClipboardCheck size={19} />
                            ) : (
                              <FileText size={19} />
                            )}
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h5 className="text-xs font-bold text-slate-900 dark:text-white">
                                {doc.title}
                              </h5>
                              <span
                                className={cn(
                                  "rounded-full px-2 py-0.5 text-[10px] font-semibold",
                                  doc.status === "ready"
                                    ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
                                    : "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300",
                                )}
                              >
                                {doc.status === "ready"
                                  ? "Hazır / Oluşturuldu"
                                  : "Henüz Oluşturulmadı"}
                              </span>
                            </div>
                            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                              {doc.description}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={doc.onOpen}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                            >
                              <Eye size={13} /> Ön İzle
                            </button>
                            <button
                              type="button"
                              onClick={doc.onOpen}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
                            >
                              <Pencil size={13} /> Düzenle
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* PAYMENT SUMMARY */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-emerald-50 p-2.5 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400">
                <Receipt size={20} />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Ödeme İşlemleri
                </h3>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Kabul ve fatura süreçlerinden sonra ödeme yazısı ve ödeme emri
                  işlemleri
                </p>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 p-4 dark:bg-slate-850/60">
              <div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Ödeme Durumu
                </p>
                <p className="mt-0.5 text-xs font-bold text-slate-800 dark:text-slate-100">
                  {hasSnapshot(["odeme-emri", "odeme"])
                    ? "Ödeme belgesi oluşturuldu"
                    : "Ödeme işlemi bekleniyor"}
                </p>
              </div>
              <button
                type="button"
                onClick={openKabulOrRoute}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 cursor-pointer"
              >
                <Receipt size={15} /> Ödeme İşlemlerini Aç
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
