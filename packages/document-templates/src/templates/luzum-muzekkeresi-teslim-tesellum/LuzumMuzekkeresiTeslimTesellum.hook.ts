import { useMemo } from "react";
import {
  ColumnDef,
  getTemplateTableColumns,
} from "../../document/DocumentTable";
import type { PageLimitConfig } from "../../document/DynamicPaginatedTable";
import { computeDocumentPagination } from "../../services/documentViewModelService";
import { toTrDate } from "../../document/ApprovalSignature";
import { LuzumMuzekkeresiTeslimTesellumType } from "./LuzumMuzekkeresiTeslimTesellum.schema";
import { formatTurkishNumber } from "../../utils/textHelpers";
import { normalizeProcurementItems } from "../../normalizers/itemNormalizer";
export { formatTurkishNumber };

export interface ProcessedTeslimKalem {
  id?: number | string;
  siraNo: number;
  kodu: string;
  tasinirKodu?: string;
  pozNo?: string;
  hizmetKodu?: string;
  malzemeAdi: string;
  kalemAdi?: string;
  imalatAdi?: string;
  hizmetAdi?: string;
  danismanlikKonusu?: string;
  ozelligi: string;
  teknikTarifi?: string;
  aciklama?: string;
  birimi: string;
  birim?: string;
  olcuBirimi?: string;
  kdvOrani: string;
  miktar: string;
  miktarRaw: number;
  [key: string]: any;
}

export interface UseLuzumTeslimTesellumParams {
  data?: Partial<LuzumMuzekkeresiTeslimTesellumType> & Record<string, any>;
  columns?: ColumnDef[];
  pageSize?: "A4" | "A3";
  orientation?: "portrait" | "landscape";
  firstPageLimit?: number;
  middlePageLimit?: number;
  lastPageLimit?: number;
}

export interface UseLuzumTeslimTesellumResult {
  tableColumns: ColumnDef[];
  limits: PageLimitConfig;
  items: ProcessedTeslimKalem[];
  pages: ProcessedTeslimKalem[][];
  tarih: string;
  defaultToday: string;
  dosyaKonusuMetni: string;
  fallbackKurum: string;
  kurumumuzMetni: string;
  isinAdiMetni: string;
  firmaUnvan: string;
  teslimEdenlerList: Array<{ adSoyad: string; unvan: string; [key: string]: any }>;
  teslimAlanlarList: Array<{ adSoyad: string; unvan: string; [key: string]: any }>;
  getStartIndex: (pageIdx: number) => number;
}

// formatTurkishNumber merkezi ../../utils/textHelpers üzerinden sağlanır.

export function normalizeTeslimKalemleri(
  data: Record<string, any> = {},
): ProcessedTeslimKalem[] {
  return normalizeProcurementItems(data, {
    kdvPrefixPercent: true,
    kdvFallback: "-",
    ozelligiPriority: "ozelligiFirst",
  });
}

export function useLuzumMuzekkeresiTeslimTesellum(
  params: UseLuzumTeslimTesellumParams = {},
): UseLuzumTeslimTesellumResult {
  const {
    data = {},
    columns: customColumns,
    firstPageLimit,
    middlePageLimit,
    lastPageLimit,
  } = params;

  const defaultToday = useMemo(
    () => toTrDate(new Date().toISOString().split("T")[0]),
    [],
  );

  const tarih = useMemo(() => {
    return (data as any).tarih || data.dosyaTarihi || (data as any).onayaSunulanTarih || defaultToday;
  }, [data, defaultToday]);

  const items = useMemo(() => normalizeTeslimKalemleri(data), [data]);

  const { limits, pages, getStartIndex } = useMemo(
    () =>
      computeDocumentPagination(items, {
        baseLimits: { firstPage: 10, middle: 15, lastPage: 8 },
        firstPageLimit,
        middlePageLimit,
        lastPageLimit,
      }),
    [items, firstPageLimit, middlePageLimit, lastPageLimit],
  );

  const tableColumns = useMemo(() => {
    if (customColumns && customColumns.length > 0) {
      return customColumns;
    }
    return [
      { key: "siraNo", label: "S.No", width: "6%", align: "center" as const },
      { key: "kodu", label: "Kodu", width: "12%", align: "left" as const },
      { key: "malzemeAdi", label: "Malzeme Adı", width: "30%", align: "left" as const },
      { key: "ozelligi", label: "Özelliği", width: "20%", align: "left" as const },
      { key: "birimi", label: "Birimi", width: "10%", align: "center" as const },
      { key: "kdvOrani", label: "KDV Oranı (%)", width: "12%", align: "center" as const },
      { key: "miktar", label: "Miktar", width: "10%", align: "center" as const },
    ];
  }, [customColumns]);

  const dosyaKonusuMetni = data.dosyaKonusu ?? data.isinAdi ?? "TESLİM TESELLÜM BELGESİ";
  const fallbackKurum = (data as any).altKurumBizim || (data as any).kurumBizim || "İdaremiz";
  const kurumumuzMetni = data.kurumumuz && data.kurumumuz !== "Belediyemiz" ? data.kurumumuz : fallbackKurum;
  const isinAdiMetni = data.isinAdi ?? "Doğrudan Temin";

  const firmaListesi: any[] = (data as any).firmaListesi || [];
  const winnerFirm = firmaListesi.find((f: any) => f.isWinner || f.kazandi_mi) || firmaListesi[0];
  const firmaUnvan = data.yukleniciFirma || (data as any).kazananFirma || (data as any).firmaAdi || winnerFirm?.unvan || "";

  const teslimEdenlerList = useMemo(() => {
    const raw = data.teslimEdenler && data.teslimEdenler.length > 0
      ? data.teslimEdenler
      : [
        {
          adSoyad: (data as any).teslimEden_0_adSoyad || (data as any).teslimEdenPersonelAdi || firmaUnvan || "",
          unvan: (data as any).teslimEden_0_unvan || (data as any).teslimEdenPersonelUnvan || (firmaUnvan ? "Yüklenici Firma / Yetkilisi" : ""),
        },
      ];

    return raw.map((item: any, idx: number) => {
      const overrideAd = (data as any)[`teslimEden_${idx}_adSoyad`];
      const overrideUnvan = (data as any)[`teslimEden_${idx}_unvan`];
      const ad =
        overrideAd !== undefined
          ? overrideAd
          : item.adSoyad || firmaUnvan || "";
      const unv =
        overrideUnvan !== undefined
          ? overrideUnvan
          : item.unvan || (ad ? "Yüklenici Firma / Yetkilisi" : "");
      return { ...item, adSoyad: ad, unvan: unv };
    });
  }, [data, firmaUnvan]);

  const teslimAlanlarList = useMemo(() => {
    const raw =
      data.teslimAlanlar && data.teslimAlanlar.length > 0
        ? data.teslimAlanlar
        : [
            {
              adSoyad:
                (data as any).teslimAlan_0_adSoyad !== undefined
                  ? (data as any).teslimAlan_0_adSoyad
                  : (data as any).teslimAlanPersonelAdi ||
                    (data as any).teslimAlanAd ||
                    "",
              unvan:
                (data as any).teslimAlan_0_unvan !== undefined
                  ? (data as any).teslimAlan_0_unvan
                  : (data as any).teslimAlanPersonelUnvan ||
                    (data as any).teslimAlanUnvan ||
                    "",
            },
          ];

    return raw.map((item: any, idx: number) => {
      const overrideAd = (data as any)[`teslimAlan_${idx}_adSoyad`];
      const overrideUnvan = (data as any)[`teslimAlan_${idx}_unvan`];
      const ad =
        overrideAd !== undefined
          ? overrideAd
          : item.adSoyad ||
            item.name ||
            item.ad_soyad ||
            "";
      const unv =
        overrideUnvan !== undefined
          ? overrideUnvan
          : item.unvan ||
            item.title ||
            item.gorev ||
            item.komisyonGorevi ||
            "";
      return {
        ...item,
        adSoyad: String(ad),
        unvan: String(unv),
      };
    });
  }, [data]);

  return {
    tableColumns,
    limits,
    items,
    pages,
    tarih,
    defaultToday,
    dosyaKonusuMetni,
    fallbackKurum,
    kurumumuzMetni,
    isinAdiMetni,
    firmaUnvan,
    teslimEdenlerList,
    teslimAlanlarList,
    getStartIndex,
  };
}
