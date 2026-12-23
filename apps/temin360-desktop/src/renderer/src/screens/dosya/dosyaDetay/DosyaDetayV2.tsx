import React, { useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  ArrowRight,
  Building2,
  Calculator,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Circle,
  Coins,
  CreditCard,
  Download,
  ExternalLink,
  Eye,
  FileCheck2,
  FileSignature,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Hammer,
  History,
  Layers,
  MessageSquare,
  Package,
  Pencil,
  Plus,
  Printer,
  ShieldCheck,
  SlidersHorizontal,
  Trophy,
  Truck,
  Users,
} from "lucide-react";
import { APP_ROUTES } from "../../../constants/routeConstants";
import { openGlobalModal } from "../../../store/globalModalStore";
import { cn } from "../../../utils/cn";
import { type Doc, fmt } from "./merkez/types";
import { DosyaDetayV2FormPanel } from "./DosyaDetayV2FormPanel";
import { DosyaHakedisPanel } from "./DosyaHakedisPanel";

export interface DosyaDetayV2Firma {
  id?: number | null;
  unvan: string;
  vergiNo?: string | null;
  yetkiliKisi?: string | null;
  eposta?: string | null;
  telefon?: string | null;
  faks?: string | null;
  adres?: string | null;
  teklifToplami: number;
  isWinner: boolean;
}

export interface DosyaDetayV2Kalem {
  id?: number;
  ad: string;
  miktar: number;
  birim: string;
  birimFiyat: number;
  toplamTutar: number;
}

export interface DosyaDetayV2Props {
  dosyaId?: number | null;
  baslik: string;
  dosyaNo: string;
  ihaleUsulu: string;
  idareAdi: string;
  birimAdi: string;
  tur: "Mal" | "Hizmet" | "Yapım";
  durum: "devam" | "tamamlandi";
  yaklasikMaliyet: number;
  kararTarihi?: string | null;
  acilisTarihi?: string | null;
  sonTeklifTarihi?: string | null;
  teslimTarihi?: string | null;
  currentStageNo: number;
  winnerFirma: DosyaDetayV2Firma | null;
  firmalar?: DosyaDetayV2Firma[];
  docs: Doc[];
  kalemler: DosyaDetayV2Kalem[];
  onOpenDoc: (doc: Doc) => void;
  onOpenStage: (stageNo: number) => void;
  onAddKalem?: () => void;
  onEditDosya: () => void;
  onOpenCiktiMerkezi: () => void;
  onOpenEvrakAkisi: () => void;
  onOpenMaliIslemler: () => void;
  onOpenFatura: () => void;
  onOpenDenetim: () => void;
  belgelerSlot?: React.ReactNode;
  notlarSlot?: React.ReactNode;
  viewSwitcher?: React.ReactNode;
}

type V2Tab =
  | "surec"
  | "malzeme"
  | "belgeler"
  | "tutanaklar"
  | "hakedis"
  | "fatura"
  | "notlar"
  | "detay";

function formatDateTR(raw?: string | null): string {
  if (!raw) return "—";
  const datePart = raw.slice(0, 10);
  const parts = datePart.split("-");
  if (parts.length === 3) {
    return `${parts[2]}.${parts[1]}.${parts[0]}`;
  }
  return raw;
}

function getInitials(name: string): string {
  const words = name
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return "FM";
  if (words.length === 1) return words[0].slice(0, 3).toUpperCase();
  return (words[0][0] + (words[1][0] || "") + (words[2]?.[0] || ""))
    .toUpperCase();
}

export function DosyaDetayV2({
  dosyaId,
  baslik,
  dosyaNo,
  ihaleUsulu,
  idareAdi,
  birimAdi,
  tur,
  durum,
  yaklasikMaliyet,
  kararTarihi,
  acilisTarihi,
  sonTeklifTarihi,
  teslimTarihi,
  currentStageNo,
  winnerFirma,
  firmalar = [],
  docs,
  kalemler,
  onOpenDoc,
  onOpenStage,
  onAddKalem,
  onEditDosya,
  onOpenCiktiMerkezi,
  onOpenEvrakAkisi,
  onOpenMaliIslemler,
  onOpenFatura,
  onOpenDenetim,
  belgelerSlot,
  notlarSlot,
  viewSwitcher,
}: DosyaDetayV2Props): React.JSX.Element {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<V2Tab>("surec");

  const handleOpenIstekliFirmalar = (): void => {
    openGlobalModal("istekli-firmalar", {
      dosyaId: dosyaId ?? null,
      firmalar,
      docs,
      onOpenDoc,
      onOpenStage,
      onOpenCiktiMerkezi,
    });
  };

  const isCompleted = durum === "tamamlandi";
  const alimBedeli = winnerFirma?.teklifToplami || 0;
  const kdvDahilTutar = alimBedeli > 0 ? alimBedeli * 1.2 : 0;
  const tasarruf = yaklasikMaliyet > 0 && alimBedeli > 0
    ? yaklasikMaliyet - alimBedeli
    : 0;
  const tasarrufOrani = yaklasikMaliyet > 0 && alimBedeli > 0
    ? (tasarruf / yaklasikMaliyet) * 100
    : null;
  const kalemlerToplam = kalemler.reduce(
    (acc, k) => acc + (k.toplamTutar || 0),
    0,
  );

  const hasDocSigned = (keyword: string): boolean => {
    const k = keyword.toLocaleLowerCase("tr-TR");
    return docs.some((d) =>
      d.n.toLocaleLowerCase("tr-TR").includes(k) && d.st === 3
    );
  };

  const hasDocDraft = (keyword: string): boolean => {
    const k = keyword.toLocaleLowerCase("tr-TR");
    return docs.some((d) =>
      d.n.toLocaleLowerCase("tr-TR").includes(k) && d.st >= 1
    );
  };

  const timelineItems = useMemo(
    () => [
      {
        id: "sonuc",
        title: "Alım Sonucu",
        desc: winnerFirma
          ? `${winnerFirma.unvan} firması seçildi.`
          : "Piyasa fiyat araştırması ve yüklenici seçimi.",
        date: formatDateTR(kararTarihi || sonTeklifTarihi),
        status: winnerFirma ? "done" : currentStageNo >= 2 ? "pending" : "idle",
        badge: winnerFirma ? "Tamamlandı" : "Bekleniyor",
        stage: 2,
      },
      {
        id: "siparis",
        title: "Sipariş Formu Oluşturuldu",
        desc: hasDocDraft("Sipariş")
          ? "Sipariş formu oluşturuldu."
          : "Kabul edilen teklif ve sipariş belgesi.",
        date: formatDateTR(kararTarihi),
        status: hasDocSigned("Sipariş")
          ? "done"
          : hasDocDraft("Sipariş") || currentStageNo >= 3
          ? "active"
          : "idle",
        badge: hasDocSigned("Sipariş")
          ? "Tamamlandı"
          : hasDocDraft("Sipariş")
          ? "Taslak"
          : "Bekleniyor",
        stage: 3,
      },
      {
        id: "teslimat",
        title: "Teslimat Kaydı Yapıldı",
        desc: `${
          tur === "Mal" ? "Mal" : tur === "Hizmet" ? "Hizmet" : "İş"
        } teslim alınacak.`,
        date: formatDateTR(teslimTarihi),
        status: isCompleted ? "done" : currentStageNo >= 3 ? "pending" : "idle",
        badge: isCompleted ? "Tamamlandı" : "Bekleniyor",
        stage: 3,
      },
      {
        id: "muayene",
        title: "Muayene ve Kabul",
        desc: "Komisyon tarafından değerlendirilecek.",
        date: "",
        status: hasDocSigned("Muayene") || isCompleted ? "done" : "idle",
        badge: hasDocSigned("Muayene") || isCompleted
          ? "Tamamlandı"
          : "Bekleniyor",
        stage: 4,
      },
      {
        id: "fatura",
        title: "Fatura ve Ödeme",
        desc: "Fatura kesilecek ve ödeme yapılacak.",
        date: "",
        status: hasDocSigned("Ödeme") || isCompleted ? "done" : "idle",
        badge: hasDocSigned("Ödeme") || isCompleted
          ? "Tamamlandı"
          : "Başlanmadı",
        stage: 4,
      },
    ],
    [
      winnerFirma,
      kararTarihi,
      sonTeklifTarihi,
      teslimTarihi,
      currentStageNo,
      isCompleted,
      tur,
      docs,
    ],
  );

  const tutanakDocs = useMemo(
    () =>
      docs.filter((d) => {
        const lower = d.n.toLocaleLowerCase("tr-TR");
        return (
          lower.includes("tutanak") ||
          lower.includes("onay") ||
          lower.includes("müzekkere") ||
          lower.includes("muayene") ||
          lower.includes("sipariş") ||
          lower.includes("tıf") ||
          lower.includes("tif")
        );
      }),
    [docs],
  );

  const historyItems = useMemo(() => {
    const items: Array<
      {
        id: string;
        date: string;
        text: string;
        tone: "blue" | "emerald" | "slate";
      }
    > = [];
    if (teslimTarihi) {
      items.push({
        id: "teslim",
        date: formatDateTR(teslimTarihi),
        text: "Teslimat tarihi planlandı",
        tone: "blue",
      });
    }
    if (hasDocDraft("Sipariş")) {
      items.push({
        id: "siparis",
        date: formatDateTR(kararTarihi),
        text: "Sipariş formu oluşturuldu",
        tone: "emerald",
      });
    }
    if (winnerFirma) {
      items.push({
        id: "sonuc",
        date: formatDateTR(kararTarihi || sonTeklifTarihi),
        text: `Alım sonucu kaydedildi (${winnerFirma.unvan})`,
        tone: "blue",
      });
    }
    if (acilisTarihi) {
      items.push({
        id: "acilis",
        date: formatDateTR(acilisTarihi),
        text: "Dosya oluşturuldu",
        tone: "slate",
      });
    }
    return items.slice(0, 4);
  }, [
    teslimTarihi,
    kararTarihi,
    sonTeklifTarihi,
    acilisTarihi,
    winnerFirma,
    docs,
  ]);

  const handleOpenFirmaDetay = (): void => {
    if (!winnerFirma?.id) return;
    void navigate({
      to: APP_ROUTES.FIRMALAR,
      search: {
        firmaId: winnerFirma.id,
        firmaAdi: winnerFirma.unvan,
      },
    });
  };

  const tabs: Array<
    {
      id: V2Tab;
      label: string;
      icon: React.ComponentType<{ className?: string }>;
    }
  > = [
    { id: "surec", label: "İşlem Süreci", icon: Layers },
    { id: "malzeme", label: "Malzeme Listesi", icon: Package },
    { id: "belgeler", label: "Belgeler", icon: FileText },
    { id: "tutanaklar", label: "Tutanaklar", icon: FileCheck2 },
    { id: "hakedis", label: "Hakediş", icon: Hammer },
    { id: "fatura", label: "Fatura ve Ödeme", icon: CreditCard },
    { id: "notlar", label: "Notlar", icon: MessageSquare },
    { id: "detay", label: "Dosya Detayı", icon: SlidersHorizontal },
  ];

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-slate-50/90 px-3 pb-8 pt-3 text-sm text-slate-800 antialiased dark:bg-slate-950 dark:text-slate-100 md:px-5">
      <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-3.5">
        {/* ═══ Breadcrumb & V1/V2 Switcher ═══ */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <nav
            aria-label="Konum"
            className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400"
          >
            <button
              type="button"
              onClick={() =>
                void navigate({ to: APP_ROUTES.DOSYALAR as never })}
              className="hover:text-blue-600 dark:hover:text-blue-400 cursor-pointer"
            >
              Dosyalar
            </button>
            <ChevronRight className="h-3.5 w-3.5" />
            <span className="font-semibold text-slate-800 dark:text-slate-100">
              Dosya Detayı
            </span>
          </nav>

          {viewSwitcher}
        </div>

        {/* ═══ Üst Başlık Kartı ═══ */}
        <header className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 border border-blue-200/80 dark:bg-blue-950/50 dark:text-blue-400 dark:border-blue-800/60">
                <FolderOpen className="h-6 w-6" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 mb-0.5">
                  <span className="inline-flex items-center rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60">
                    {ihaleUsulu}
                  </span>
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold border",
                      isCompleted
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60"
                        : "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/60",
                    )}
                  >
                    <CheckCircle2 className="h-3 w-3" />
                    {isCompleted ? "Alım Tamamlandı" : "Devam Ediyor"}
                  </span>
                </div>
                <h1 className="truncate text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
                  {baslik}
                </h1>
                <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">
                    {dosyaNo}
                  </span>
                  <span>•</span>
                  <span>{idareAdi || birimAdi}</span>
                  <span>•</span>
                  <span>{formatDateTR(acilisTarihi)}</span>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => (dosyaId
                  ? setActiveTab("detay")
                  : onEditDosya())}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold cursor-pointer transition-colors",
                  activeTab === "detay"
                    ? "border-blue-300 bg-blue-50 text-blue-700 dark:border-blue-700 dark:bg-blue-950/60 dark:text-blue-300"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200",
                )}
              >
                <Pencil className="h-3.5 w-3.5" />
                Düzenle
              </button>
              <button
                type="button"
                onClick={onOpenCiktiMerkezi}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer transition-colors"
              >
                <Printer className="h-3.5 w-3.5" />
                Yazdır
              </button>
              <button
                type="button"
                onClick={onOpenEvrakAkisi}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer transition-colors"
              >
                <Download className="h-3.5 w-3.5" />
                Dışa Aktar
              </button>
              <button
                type="button"
                onClick={onOpenDenetim}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer transition-colors"
              >
                <History className="h-3.5 w-3.5" />
                İşlem Geçmişi
              </button>
            </div>
          </div>
        </header>

        {/* ═══ 4'lü KPI Özet Şeridi ═══ */}
        <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400">
                  <Trophy className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Kazanan Firma
                  </span>
                  <span className="block truncate text-sm font-extrabold text-slate-900 dark:text-white">
                    {winnerFirma?.unvan || "Henüz belirlenmedi"}
                  </span>
                  <span className="block text-[10px] font-mono text-slate-400">
                    {winnerFirma?.vergiNo
                      ? `Vergi No: ${winnerFirma.vergiNo}`
                      : "Teklif bekleniyor"}
                  </span>
                </div>
              </div>
              {winnerFirma && (
                <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60">
                  ✓ Seçildi
                </span>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-400">
                <Coins className="h-5 w-5" />
              </div>
              <div>
                <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Alım Bedeli
                </span>
                <span className="block text-base font-black text-slate-900 dark:text-white">
                  {alimBedeli > 0 ? fmt(alimBedeli) : "—"}
                </span>
                <span className="block text-[10px] text-slate-400">
                  KDV Hariç
                </span>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-400">
                <Calculator className="h-5 w-5" />
              </div>
              <div>
                <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  KDV Dahil Tutar
                </span>
                <span className="block text-base font-black text-slate-900 dark:text-white">
                  {kdvDahilTutar > 0 ? fmt(kdvDahilTutar) : "—"}
                </span>
                <span className="block text-[10px] text-slate-400">
                  Tahmini (%20 KDV bazlı)
                </span>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-950/50 dark:text-sky-400">
                <Calendar className="h-5 w-5" />
              </div>
              <div>
                <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Karar Tarihi
                </span>
                <span className="block text-base font-black text-slate-900 dark:text-white">
                  {formatDateTR(kararTarihi || acilisTarihi)}
                </span>
                <span className="block text-[10px] text-slate-400">
                  Dosya No: {dosyaNo}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* ═══ Sekme Çubuğu ═══ */}
        <nav className="flex items-center gap-1 overflow-x-auto border-b border-slate-200 dark:border-slate-800">
          {tabs.map((tab) => {
            const TabIcon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "inline-flex shrink-0 items-center gap-2 border-b-2 px-3.5 py-2.5 text-xs font-bold transition-colors cursor-pointer",
                  isActive
                    ? "border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400"
                    : "border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200",
                )}
              >
                <TabIcon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* ═══ 1. İşlem Süreci (3x2 Operasyon Gridi) ═══ */}
        {activeTab === "surec" && (
          <div className="flex flex-col gap-4">
            {/* Üst Sıra: İşlem Süreci | Kazanan Firma Detayı | Belge İşlemleri */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-stretch">
              {/* İşlem Süreci Timeline */}
              <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900 lg:col-span-5 flex flex-col">
                <div className="mb-4 flex items-center justify-between gap-2">
                  <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                    <History className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                    İşlem Süreci
                  </h2>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenStage(Math.min(4, Math.max(1, currentStageNo)))}
                    className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Tüm Adımlar
                  </button>
                </div>

                <ol className="relative flex-1 space-y-3.5 border-l-2 border-slate-100 pl-5 dark:border-slate-800 ml-2.5">
                  {timelineItems.map((item) => {
                    const isDone = item.status === "done";
                    const isActive = item.status === "active" ||
                      item.status === "pending";
                    return (
                      <li key={item.id} className="relative">
                        <span
                          className={cn(
                            "absolute -left-[29px] top-0.5 flex h-5 w-5 items-center justify-center rounded-full border-2 bg-white dark:bg-slate-900",
                            isDone
                              ? "border-emerald-500 bg-emerald-500 text-white"
                              : isActive
                              ? "border-blue-500 text-blue-500"
                              : "border-slate-300 text-slate-300 dark:border-slate-700",
                          )}
                        >
                          {isDone
                            ? <CheckCircle2 className="h-3.5 w-3.5" />
                            : <Circle className="h-2.5 w-2.5 fill-current" />}
                        </span>

                        <button
                          type="button"
                          onClick={() => onOpenStage(item.stage)}
                          className="flex w-full items-start justify-between gap-2 rounded-xl p-1.5 -m-1.5 text-left hover:bg-slate-50 dark:hover:bg-slate-850 cursor-pointer transition-colors"
                        >
                          <div className="min-w-0">
                            <span className="block text-xs font-extrabold text-slate-900 dark:text-white">
                              {item.title}
                            </span>
                            {item.date && item.date !== "—" && (
                              <span className="block text-[10px] text-slate-400">
                                {item.date}
                              </span>
                            )}
                            <span className="mt-0.5 block text-[11px] text-slate-500 dark:text-slate-400">
                              {item.desc}
                            </span>
                          </div>
                          <span
                            className={cn(
                              "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold border",
                              isDone
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60"
                                : item.badge === "Başlanmadı"
                                ? "bg-slate-50 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700"
                                : "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800/60",
                            )}
                          >
                            {item.badge}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ol>
              </section>

              {/* Kazanan Firma Detayı */}
              <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900 lg:col-span-4 flex flex-col">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                    <Building2 className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                    Kazanan Firma Detayı
                  </h2>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleOpenIstekliFirmalar}
                      className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-700 hover:bg-blue-100 dark:border-blue-800/70 dark:bg-blue-950/50 dark:text-blue-300 cursor-pointer transition-colors"
                    >
                      <Users className="h-3 w-3" />
                      <span>
                        İstekli Firmalar
                        {firmalar.length > 0 ? ` (${firmalar.length})` : ""}
                      </span>
                    </button>
                    {winnerFirma?.id && (
                      <button
                        type="button"
                        onClick={() => setActiveTab("hakedis")}
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-800/70 dark:bg-emerald-950/50 dark:text-emerald-300 cursor-pointer transition-colors"
                      >
                        <Hammer className="h-3 w-3" />
                        <span>Hakediş</span>
                      </button>
                    )}
                    {winnerFirma?.id && (
                      <button
                        type="button"
                        onClick={handleOpenFirmaDetay}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-blue-50 hover:text-blue-700 hover:border-blue-200 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer transition-colors"
                      >
                        <span>Firma Detayı</span>
                        <ArrowRight className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                </div>

                {winnerFirma
                  ? (
                    <div className="flex items-start gap-3 flex-1">
                      <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-sm font-black text-blue-700 border border-slate-200 dark:bg-slate-800 dark:text-blue-300 dark:border-slate-700">
                        {getInitials(winnerFirma.unvan)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="text-xs font-extrabold text-slate-900 dark:text-white break-words">
                            {winnerFirma.unvan}
                          </p>
                          <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[9.5px] font-bold text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60">
                            Aktif
                          </span>
                        </div>

                        <dl className="mt-2 space-y-1.5 text-[11px]">
                          <div className="grid grid-cols-12 gap-1">
                            <dt className="col-span-4 text-slate-500">
                              Vergi No
                            </dt>
                            <dd className="col-span-8 font-mono font-semibold text-slate-700 dark:text-slate-200">
                              : {winnerFirma.vergiNo || "—"}
                            </dd>
                          </div>
                          <div className="grid grid-cols-12 gap-1">
                            <dt className="col-span-4 text-slate-500">
                              Yetkili
                            </dt>
                            <dd className="col-span-8 font-semibold text-slate-700 dark:text-slate-200 truncate">
                              : {winnerFirma.yetkiliKisi || "—"}
                            </dd>
                          </div>
                          <div className="grid grid-cols-12 gap-1">
                            <dt className="col-span-4 text-slate-500">
                              İletişim
                            </dt>
                            <dd className="col-span-8 font-semibold text-slate-700 dark:text-slate-200 truncate">
                              : {winnerFirma.eposta || "—"}
                            </dd>
                          </div>
                          <div className="grid grid-cols-12 gap-1">
                            <dt className="col-span-4 text-slate-500">
                              Telefon
                            </dt>
                            <dd className="col-span-8 font-semibold text-slate-700 dark:text-slate-200">
                              : {winnerFirma.telefon || "—"}
                            </dd>
                          </div>
                          {winnerFirma.faks && (
                            <div className="grid grid-cols-12 gap-1">
                              <dt className="col-span-4 text-slate-500">Faks</dt>
                              <dd className="col-span-8 font-semibold text-slate-700 dark:text-slate-200">
                                : {winnerFirma.faks}
                              </dd>
                            </div>
                          )}
                          <div className="grid grid-cols-12 gap-1">
                            <dt className="col-span-4 text-slate-500">Adres</dt>
                            <dd className="col-span-8 font-medium text-slate-600 dark:text-slate-300 leading-snug">
                              : {winnerFirma.adres || "—"}
                            </dd>
                          </div>
                        </dl>
                      </div>
                    </div>
                  )
                  : (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Kazanan yüklenici henüz seçilmedi. 2. adımda piyasa
                      araştırmasını tamamlayabilirsiniz.
                    </p>
                  )}
              </section>

              {/* Belge İşlemleri */}
              <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900 lg:col-span-3 flex flex-col">
                <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                  <FileSpreadsheet className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                  Belge İşlemleri
                </h2>

                <div className="flex flex-col gap-2">
                  {[
                    {
                      label: firmalar.length > 0
                        ? `İstekli Firmalar (${firmalar.length})`
                        : "İstekli Firmalar",
                      sub: "Araştırma formu yazdır, fiyat gir",
                      icon: Users,
                      color: "bg-amber-500 text-white",
                      onClick: handleOpenIstekliFirmalar,
                    },
                    {
                      label: "Sipariş Formu Oluştur",
                      sub: "Sipariş belgesi üretin",
                      icon: FileCheck2,
                      color: "bg-blue-600 text-white",
                      onClick: () => onOpenStage(3),
                    },
                    {
                      label: "Teslimat Kaydı Ekle",
                      sub: "Teslimat bilgilerini girin",
                      icon: Truck,
                      color: "bg-sky-500 text-white",
                      onClick: () => onOpenStage(3),
                    },
                    {
                      label: "Muayene ve Kabul Tutanağı",
                      sub: "Komisyon tutanağı oluşturun",
                      icon: ShieldCheck,
                      color: "bg-indigo-600 text-white",
                      onClick: () => onOpenStage(4),
                    },
                    {
                      label: "Hakediş Ekle",
                      sub: "Kazanan firmaya hakediş (2024)",
                      icon: Hammer,
                      color: "bg-teal-600 text-white",
                      onClick: () => setActiveTab("hakedis"),
                    },
                    {
                      label: "Fatura Ekle",
                      sub: "Fatura bilgilerini kaydedin",
                      icon: CreditCard,
                      color: "bg-emerald-600 text-white",
                      onClick: onOpenFatura,
                    },
                    {
                      label: "Sözleşme (Varsa)",
                      sub: "Gerekli ise sözleşme ekleyin",
                      icon: FileSignature,
                      color: "bg-violet-600 text-white",
                      onClick: () => onOpenStage(3),
                    },
                  ].map((action) => {
                    const ActionIcon = action.icon;
                    return (
                      <button
                        key={action.label}
                        type="button"
                        onClick={action.onClick}
                        className="group flex items-center justify-between gap-2.5 rounded-xl border border-slate-200/80 bg-slate-50/60 p-2.5 text-left hover:border-blue-300 hover:bg-blue-50/40 dark:border-slate-800 dark:bg-slate-850/60 dark:hover:border-blue-700 cursor-pointer transition-all"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={cn(
                              "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg shadow-2xs",
                              action.color,
                            )}
                          >
                            <ActionIcon className="h-4 w-4" />
                          </span>
                          <div className="min-w-0">
                            <span className="block truncate text-xs font-bold text-slate-800 dark:text-slate-100">
                              {action.label}
                            </span>
                            <span className="block truncate text-[10px] text-slate-500 dark:text-slate-400">
                              {action.sub}
                            </span>
                          </div>
                        </div>
                        <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400 group-hover:text-blue-600" />
                      </button>
                    );
                  })}
                </div>
              </section>
            </div>

            {/* Alt Sıra: Malzeme Listesi | Notlar | İşlem Geçmişi */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-stretch">
              {/* Malzeme Listesi */}
              <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900 lg:col-span-5 flex flex-col">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                    <Package className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                    Malzeme Listesi
                  </h2>
                  <button
                    type="button"
                    onClick={() => (onAddKalem ? onAddKalem() : onOpenStage(1))}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Plus className="h-3 w-3" />
                    Yeni Kalem Ekle
                  </button>
                </div>

                {kalemler.length > 0
                  ? (
                    <div className="overflow-x-auto flex-1">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 text-[10.5px] font-bold text-slate-500 dark:border-slate-800 dark:text-slate-400">
                            <th className="py-1.5 pr-2">#</th>
                            <th className="py-1.5 pr-2">Malzeme / Hizmet</th>
                            <th className="py-1.5 pr-2 whitespace-nowrap">
                              Miktar
                            </th>
                            <th className="py-1.5 pr-2 text-right whitespace-nowrap">
                              Birim Fiyat
                            </th>
                            <th className="py-1.5 text-right whitespace-nowrap">
                              Toplam
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                          {kalemler.slice(0, 6).map((k, idx) => (
                            <tr key={k.id ?? idx}>
                              <td className="py-2 pr-2 text-slate-400">
                                {idx + 1}
                              </td>
                              <td className="py-2 pr-2 font-semibold text-slate-800 dark:text-slate-100">
                                {k.ad}
                              </td>
                              <td className="py-2 pr-2 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                                {k.miktar} {k.birim}
                              </td>
                              <td className="py-2 pr-2 text-right text-slate-600 dark:text-slate-300 whitespace-nowrap">
                                {k.birimFiyat > 0 ? fmt(k.birimFiyat) : "—"}
                              </td>
                              <td className="py-2 text-right font-bold text-slate-800 dark:text-slate-100 whitespace-nowrap">
                                {k.toplamTutar > 0 ? fmt(k.toplamTutar) : "—"}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot>
                          <tr className="border-t border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-850/60">
                            <td
                              colSpan={4}
                              className="py-2 pl-2 font-extrabold text-slate-700 dark:text-slate-200"
                            >
                              Toplam Tutar ({kalemler.length} kalem)
                            </td>
                            <td className="py-2 pr-2 text-right font-black text-slate-900 dark:text-white whitespace-nowrap">
                              {kalemlerToplam > 0
                                ? fmt(kalemlerToplam)
                                : yaklasikMaliyet > 0
                                ? fmt(yaklasikMaliyet)
                                : "—"}
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  )
                  : (
                    <p className="rounded-xl bg-slate-50 p-4 text-xs text-slate-500 dark:bg-slate-850 dark:text-slate-400">
                      Henüz kalem eklenmemiş. 1. adımdan ihtiyaç kalemi
                      ekleyebilirsiniz.
                    </p>
                  )}
              </section>

              {/* Notlar */}
              <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900 lg:col-span-4 flex flex-col">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                    <MessageSquare className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                    Notlar
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab("notlar")}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Plus className="h-3 w-3" />
                    Not Ekle
                  </button>
                </div>
                <div className="flex-1 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-4 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-850/50 dark:text-slate-400">
                  Bu alım için notları görüntülemek veya yeni not eklemek için
                  Notlar sekmesini açın.
                </div>
              </section>

              {/* İşlem Geçmişi */}
              <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900 lg:col-span-3 flex flex-col">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                    <History className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                    İşlem Geçmişi
                  </h2>
                  <button
                    type="button"
                    onClick={onOpenDenetim}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[10.5px] font-bold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <span>Tümü</span>
                    <ArrowRight className="h-3 w-3" />
                  </button>
                </div>

                <ul className="space-y-3">
                  {historyItems.map((h) => (
                    <li key={h.id} className="flex items-start gap-2.5 text-xs">
                      <span
                        className={cn(
                          "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full",
                          h.tone === "emerald"
                            ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                            : h.tone === "blue"
                            ? "bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300"
                            : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400",
                        )}
                      >
                        <CheckCircle2 className="h-3 w-3" />
                      </span>
                      <div className="min-w-0">
                        <span className="block text-[10px] text-slate-400">
                          {h.date}
                        </span>
                        <span className="block font-semibold text-slate-800 dark:text-slate-100 leading-snug">
                          {h.text}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          </div>
        )}

        {/* ═══ 2. Malzeme Listesi Sekmesi ═══ */}
        {activeTab === "malzeme" && (
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                Malzeme / Hizmet Kalemleri ({kalemler.length})
              </h2>
              <button
                type="button"
                onClick={() => onOpenStage(1)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2 text-xs font-bold text-white hover:bg-blue-700 cursor-pointer"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                1. Adımda Düzenle
              </button>
            </div>
            {kalemler.length > 0
              ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-[11px] font-bold text-slate-500 dark:border-slate-800">
                        <th className="py-2 pr-3">#</th>
                        <th className="py-2 pr-3">Malzeme / Hizmet</th>
                        <th className="py-2 pr-3">Miktar</th>
                        <th className="py-2 pr-3 text-right">Birim Fiyat</th>
                        <th className="py-2 text-right">Toplam Tutar</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {kalemler.map((k, idx) => (
                        <tr key={k.id ?? idx}>
                          <td className="py-2.5 pr-3 text-slate-400">
                            {idx + 1}
                          </td>
                          <td className="py-2.5 pr-3 font-semibold text-slate-800 dark:text-slate-100">
                            {k.ad}
                          </td>
                          <td className="py-2.5 pr-3 text-slate-600 dark:text-slate-300">
                            {k.miktar} {k.birim}
                          </td>
                          <td className="py-2.5 pr-3 text-right text-slate-600 dark:text-slate-300">
                            {k.birimFiyat > 0 ? fmt(k.birimFiyat) : "—"}
                          </td>
                          <td className="py-2.5 text-right font-bold text-slate-900 dark:text-white">
                            {k.toplamTutar > 0 ? fmt(k.toplamTutar) : "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
              : (
                <p className="text-xs text-slate-500">
                  Kalem kaydı bulunmuyor.
                </p>
              )}
          </div>
        )}

        {/* ═══ 3. Belgeler Sekmesi ═══ */}
        {activeTab === "belgeler" && (
          <div className="rounded-2xl border border-slate-200 bg-white p-2 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            {belgelerSlot}
          </div>
        )}

        {/* ═══ 4. Tutanaklar Sekmesi ═══ */}
        {activeTab === "tutanaklar" && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {tutanakDocs.map((doc) => (
              <button
                key={doc.id}
                type="button"
                onClick={() => onOpenDoc(doc)}
                className="flex items-center justify-between gap-2.5 rounded-2xl border border-slate-200 bg-white p-3.5 text-left shadow-xs hover:border-blue-400 dark:border-slate-800 dark:bg-slate-900 cursor-pointer transition-all"
              >
                <div className="min-w-0">
                  <span className="block truncate text-xs font-extrabold text-slate-800 dark:text-slate-100">
                    {doc.n}
                  </span>
                  <span className="block text-[10.5px] text-slate-400">
                    {doc.st === 3 ? "İmzalı" : doc.st >= 1 ? "Taslak" : "Hazır"}
                  </span>
                </div>
                <Eye className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
              </button>
            ))}
          </div>
        )}

        {/* ═══ 4b. Hakediş Sekmesi (2024 Mevzuat Uyumlu) ═══ */}
        {activeTab === "hakedis" && (
          <DosyaHakedisPanel
            dosyaId={dosyaId}
            dosyaNo={dosyaNo}
            tur={tur}
            winnerFirma={winnerFirma}
            firmalar={firmalar}
            kalemler={kalemler}
          />
        )}

        {/* ═══ 5. Fatura ve Ödeme Sekmesi ═══ */}
        {activeTab === "fatura" && (
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                <span className="text-xs font-bold text-slate-500">
                  Yaklaşık Maliyet
                </span>
                <p className="mt-1 text-xl font-black text-slate-900 dark:text-white">
                  {yaklasikMaliyet > 0 ? fmt(yaklasikMaliyet) : "—"}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                <span className="text-xs font-bold text-slate-500">
                  Kazanan Teklif (KDV Hariç)
                </span>
                <p className="mt-1 text-xl font-black text-emerald-700 dark:text-emerald-300">
                  {alimBedeli > 0 ? fmt(alimBedeli) : "—"}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                <span className="text-xs font-bold text-slate-500">
                  Tasarruf
                </span>
                <p className="mt-1 text-xl font-black text-blue-700 dark:text-blue-300">
                  {tasarrufOrani !== null
                    ? `${fmt(tasarruf)} (%${tasarrufOrani.toFixed(1)})`
                    : "—"}
                </p>
              </div>
              <div className="md:col-span-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={onOpenMaliIslemler}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 cursor-pointer"
                >
                  <Coins className="h-4 w-4" />
                  Mali İşlemler &amp; Ödeme
                </button>
                <button
                  type="button"
                  onClick={onOpenFatura}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                >
                  <CreditCard className="h-4 w-4" />
                  Fatura &amp; İrsaliye
                </button>
              </div>
            </div>
            {dosyaId && (
              <DosyaDetayV2FormPanel dosyaId={dosyaId} mode="finans" />
            )}
          </div>
        )}

        {/* ═══ 6. Notlar Sekmesi ═══ */}
        {activeTab === "notlar" && (
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            {notlarSlot || (
              <p className="text-xs text-slate-500">
                Notlar bileşeni yüklenemedi.
              </p>
            )}
          </div>
        )}

        {/* ═══ 7. Dosya Detayı (Genel Ayarlar & Güncelleme) Sekmesi ═══ */}
        {activeTab === "detay" && (
          <div>
            {dosyaId ? (
              <DosyaDetayV2FormPanel dosyaId={dosyaId} mode="all" />
            ) : (
              <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-xs text-slate-500 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                Dosya bilgileri yüklenemedi.
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
