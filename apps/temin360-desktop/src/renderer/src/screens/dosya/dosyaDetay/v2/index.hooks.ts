import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { APP_ROUTES } from "../../../../constants/routeConstants";
import { analyzeClosingDossier } from "../../../dosya-kapatma-merkezi/index.utils";
import type { Doc } from "../merkez/types";
import { getVisibleV2Tabs, STAGE_LABELS } from "./index.constants";
import type {
  DocStats,
  DosyaDetayV2Props,
  HistoryItem,
  PiyasaSubTab,
  TimelineItem,
  V2Tab,
} from "./index.types";
import { formatDateTR, hasDocDraft, hasDocSigned } from "./index.utils";

export interface UseDosyaDetayV2Result {
  activeTab: V2Tab;
  setActiveTab: (tab: V2Tab) => void;
  piyasaSection: PiyasaSubTab;
  setPiyasaSection: (section: PiyasaSubTab) => void;
  handleOpenPiyasaSection: (section: PiyasaSubTab) => void;
  copiedField: string | null;
  handleCopy: (field: string, value?: string | null) => void;
  handleOpenFirmaDetay: () => void;
  handleGoDosyalar: () => void;
  isCompleted: boolean;
  alimBedeli: number;
  kdvDahilTutar: number;
  tasarruf: number;
  tasarrufOrani: number | null;
  kalemlerToplam: number;
  docStats: DocStats;
  missingCount: number;
  timelineItems: TimelineItem[];
  sozlesmeDocs: Doc[];
  tutanakDocs: Doc[];
  historyItems: HistoryItem[];
}

export function useDosyaDetayV2(
  props: DosyaDetayV2Props,
): UseDosyaDetayV2Result {
  const {
    activeDosya,
    tur,
    durum,
    yaklasikMaliyet,
    kararTarihi,
    acilisTarihi,
    sonTeklifTarihi,
    teslimTarihi,
    currentStageNo,
    winnerFirma,
    docs,
    kalemler,
  } = props;

  const navigate = useNavigate();
  const searchParams = useSearch({ strict: false }) as { tab?: unknown };
  const visibleTabs = useMemo(() => getVisibleV2Tabs(tur), [tur]);
  const requestedTab = useMemo<V2Tab | null>(() => {
    const raw = typeof searchParams?.tab === "string" ? searchParams.tab : "";
    return visibleTabs.some((t) => t.id === raw) ? (raw as V2Tab) : null;
  }, [searchParams?.tab, visibleTabs]);

  const [activeTab, setActiveTab] = useState<V2Tab>(requestedTab ?? "ozet");
  useEffect(() => {
    if (requestedTab) {
      setActiveTab(requestedTab);
    }
  }, [requestedTab]);

  useEffect(() => {
    if (!visibleTabs.some((t) => t.id === activeTab)) {
      setActiveTab("ozet");
    }
  }, [visibleTabs, activeTab]);

  const missingCount = useMemo(() => {
    if (!activeDosya) return 0;
    const analysis = analyzeClosingDossier(
      activeDosya as Record<string, unknown>,
      new Date(),
    );
    return analysis ? analysis.missingItems.length : 0;
  }, [activeDosya]);

  const [piyasaSection, setPiyasaSection] = useState<PiyasaSubTab>("firms");
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const handleOpenPiyasaSection = (section: PiyasaSubTab): void => {
    setPiyasaSection(section);
    setActiveTab("piyasa");
  };

  const handleCopy = (field: string, value?: string | null): void => {
    if (!value) return;
    try {
      void navigator.clipboard.writeText(value);
      setCopiedField(field);
      window.setTimeout(() => {
        setCopiedField((prev) => (prev === field ? null : prev));
      }, 1500);
    } catch {
      // clipboard unavailable
    }
  };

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

  const handleGoDosyalar = (): void => {
    void navigate({ to: APP_ROUTES.DOSYALAR as never });
  };

  const isCompleted = durum === "tamamlandi";
  const alimBedeli = winnerFirma?.teklifToplami || 0;
  const kdvDahilTutar = alimBedeli > 0 ? alimBedeli * 1.2 : 0;
  const tasarruf =
    yaklasikMaliyet > 0 && alimBedeli > 0 ? yaklasikMaliyet - alimBedeli : 0;
  const tasarrufOrani =
    yaklasikMaliyet > 0 && alimBedeli > 0
      ? (tasarruf / yaklasikMaliyet) * 100
      : null;
  const kalemlerToplam = useMemo(
    () => kalemler.reduce((acc, k) => acc + (k.toplamTutar || 0), 0),
    [kalemler],
  );

  const docStats: DocStats = useMemo(() => {
    const total = docs.length || 1;
    const signed = docs.filter((d) => d.st === 3).length;
    const inProgress = docs.filter((d) => d.st === 1 || d.st === 2).length;
    const missing = docs.filter((d) => d.st === 0).length;
    const signedPct = Math.round((signed / total) * 100);

    const pieData = [
      { name: "İmzalı", value: signed, color: "#10b981" },
      { name: "Taslak / Bekleyen", value: inProgress, color: "#f59e0b" },
      { name: "Oluşturulmadı", value: missing, color: "#cbd5e1" },
    ].filter((d) => d.value > 0);

    const barData = STAGE_LABELS.map((st) => {
      const list = docs.filter((d) => d.s === st.s);
      const imzali = list.filter((d) => d.st === 3).length;
      const taslak = list.filter((d) => d.st === 1 || d.st === 2).length;
      const eksik = list.filter((d) => d.st === 0).length;
      return {
        s: st.s,
        name: st.short,
        fullLabel: st.label,
        imzali,
        taslak,
        eksik,
        total: list.length,
        pct: list.length > 0 ? Math.round((imzali / list.length) * 100) : 0,
      };
    });

    return {
      totalCount: docs.length,
      signed,
      inProgress,
      missing,
      signedPct,
      pieData:
        pieData.length > 0
          ? pieData
          : [{ name: "Belge Yok", value: 1, color: "#e2e8f0" }],
      barData,
    };
  }, [docs]);

  const timelineItems: TimelineItem[] = useMemo(
    () => [
      {
        id: "sonuc",
        title: "Alım Sonucu",
        desc: winnerFirma
          ? `${winnerFirma.unvan} firması seçildi.`
          : "Piyasa fiyat araştırması ve yüklenici seçimi.",
        date: formatDateTR(kararTarihi || sonTeklifTarihi),
        status: winnerFirma
          ? "done"
          : currentStageNo >= 2
            ? "pending"
            : "idle",
        badge: winnerFirma ? "Tamamlandı" : "Bekleniyor",
        stage: 2,
      },
      {
        id: "siparis",
        title: "Sipariş Formu Oluşturuldu",
        desc: hasDocDraft(docs, "Sipariş")
          ? "Sipariş formu oluşturuldu."
          : "Kabul edilen teklif ve sipariş belgesi.",
        date: formatDateTR(kararTarihi),
        status: hasDocSigned(docs, "Sipariş")
          ? "done"
          : hasDocDraft(docs, "Sipariş") || currentStageNo >= 3
            ? "active"
            : "idle",
        badge: hasDocSigned(docs, "Sipariş")
          ? "Tamamlandı"
          : hasDocDraft(docs, "Sipariş")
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
        status: isCompleted
          ? "done"
          : currentStageNo >= 3
            ? "pending"
            : "idle",
        badge: isCompleted ? "Tamamlandı" : "Bekleniyor",
        stage: 3,
      },
      {
        id: "muayene",
        title: "Muayene ve Kabul",
        desc: "Komisyon tarafından değerlendirilecek.",
        date: "",
        status: hasDocSigned(docs, "Muayene") || isCompleted ? "done" : "idle",
        badge:
          hasDocSigned(docs, "Muayene") || isCompleted
            ? "Tamamlandı"
            : "Bekleniyor",
        stage: 4,
      },
      {
        id: "fatura",
        title: "Fatura ve Ödeme",
        desc: "Fatura kesilecek ve ödeme yapılacak.",
        date: "",
        status: hasDocSigned(docs, "Ödeme") || isCompleted ? "done" : "idle",
        badge:
          hasDocSigned(docs, "Ödeme") || isCompleted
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

  const sozlesmeDocs = useMemo(
    () =>
      docs.filter((d) => {
        const lower = d.n.toLocaleLowerCase("tr-TR");
        return (
          lower.includes("sözleşme") ||
          lower.includes("sozlesme") ||
          lower.includes("sipariş") ||
          lower.includes("siparis") ||
          lower.includes("davet")
        );
      }),
    [docs],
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

  const historyItems: HistoryItem[] = useMemo(() => {
    const items: HistoryItem[] = [];
    if (teslimTarihi) {
      items.push({
        id: "teslim",
        date: formatDateTR(teslimTarihi),
        text: "Teslimat tarihi planlandı",
        tone: "blue",
      });
    }
    if (hasDocDraft(docs, "Sipariş")) {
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

  return {
    activeTab,
    setActiveTab,
    piyasaSection,
    setPiyasaSection,
    handleOpenPiyasaSection,
    copiedField,
    handleCopy,
    handleOpenFirmaDetay,
    handleGoDosyalar,
    isCompleted,
    alimBedeli,
    kdvDahilTutar,
    tasarruf,
    tasarrufOrani,
    kalemlerToplam,
    docStats,
    missingCount,
    timelineItems,
    sozlesmeDocs,
    tutanakDocs,
    historyItems,
  };
}
