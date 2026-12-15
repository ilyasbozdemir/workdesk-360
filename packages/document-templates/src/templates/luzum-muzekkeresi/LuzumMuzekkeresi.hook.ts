import { useMemo } from "react";
import {
  ColumnDef,
  getTemplateTableColumns,
} from "../../document/DocumentTable";
import {
  PageLimitConfig,
} from "../../document/DynamicPaginatedTable";
import { computeDocumentPagination } from "../../services/documentViewModelService";
import { toTrDate } from "../../document/ApprovalSignature";
import { LuzumMuzekkeresiType } from "./LuzumMuzekkeresi.schema";
import { formatTurkishNumber } from "../../utils/textHelpers";
import { normalizeProcurementItems } from "../../normalizers/itemNormalizer";
export { formatTurkishNumber };

export interface ProcessedLuzumKalem {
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

export interface UseLuzumMuzekkeresiParams {
  data?: Partial<LuzumMuzekkeresiType> & Record<string, any>;
  columns?: ColumnDef[];
  pageSize?: "A4" | "A3";
  orientation?: "portrait" | "landscape";
  firstPageLimit?: number;
  middlePageLimit?: number;
  lastPageLimit?: number;
}

export interface UseLuzumMuzekkeresiResult {
  tableColumns: ColumnDef[];
  limits: PageLimitConfig;
  items: ProcessedLuzumKalem[];
  pages: ProcessedLuzumKalem[][];
  tarih: string;
  defaultToday: string;
  sunulacakMakam: string;
  onayTarihi: string;
  fLimit: number | null;
  KANUN_DAYANAGI: string;
  getStartIndex: (pageIdx: number) => number;
}

// formatTurkishNumber merkezi ../../utils/textHelpers üzerinden sağlanır.

export function normalizeLuzumKalemleri(
  data: Record<string, any> = {},
): ProcessedLuzumKalem[] {
  return normalizeProcurementItems(data, {
    kdvPrefixPercent: true,
    kdvFallback: "%20",
    ozelligiPriority: "ozelligiFirst",
  });
}

export function useLuzumMuzekkeresi(
  params: UseLuzumMuzekkeresiParams,
): UseLuzumMuzekkeresiResult {
  const {
    data = {},
    columns,
    orientation = "portrait",
    firstPageLimit,
    middlePageLimit,
    lastPageLimit,
  } = params;

  const defaultToday = useMemo(() => {
    return toTrDate(new Date().toISOString().split("T")[0]);
  }, []);

  const items = useMemo(() => normalizeLuzumKalemleri(data), [data]);

  const { limits, pages, fLimit, getStartIndex } = useMemo(
    () =>
      computeDocumentPagination(items, {
        orientation,
        firstPageLimit: firstPageLimit ?? (data as any).firstPageLimit ?? null,
        middlePageLimit: middlePageLimit ?? (data as any).middlePageLimit ?? null,
        lastPageLimit: lastPageLimit ?? (data as any).lastPageLimit ?? null,
      }),
    [items, orientation, firstPageLimit, middlePageLimit, lastPageLimit, data],
  );

  const defaultColumns: ColumnDef[] = useMemo(() => [
    { key: "siraNo", label: "Sıra No", width: "8%", align: "center" },
    { key: "kodu", label: "Kodu", width: "12%", align: "left" },
    { key: "malzemeAdi", label: "Malzeme Adı", width: "25%", align: "left" },
    { key: "ozelligi", label: "Özelliği", width: "20%", align: "left" },
    { key: "birimi", label: "Birimi", width: "10%", align: "center" },
    { key: "kdvOrani", label: "KDV  Oranı %", width: "8%", align: "center" },
    { key: "miktar", label: "Miktar", width: "12%", align: "right" },
  ], []);

  const tableColumns = useMemo(() => {
    if (columns && columns.length > 0) return columns;
    const fromTemplate = getTemplateTableColumns("luzum-muzekkeresi");
    return fromTemplate && fromTemplate.length > 0 ? fromTemplate : defaultColumns;
  }, [columns, defaultColumns]);

  const tarih = useMemo(() => {
    return data.tarih ||
      (data as any).dosya_acilis_tarihi ||
      data.dosyaAcilisTarihi ||
      data.dosyaTarihi ||
      defaultToday;
  }, [data, defaultToday]);

  const sunulacakMakam = useMemo(() => {
    return data.sunulacakMakamAdi ||
      (data as any).sunulacakMakam ||
      (data as any).sunulacak_makam ||
      (data as any).muhatap ||
      "";
  }, [data]);

  const onayTarihi = useMemo(() => {
    return data.onayTarihi || data.tarih || data.dosyaTarihi || defaultToday;
  }, [data, defaultToday]);

  const KANUN_DAYANAGI = "ilgili"; // default oalrka bu olucak

  return {
    tableColumns,
    limits,
    items,
    pages,
    tarih,
    defaultToday,
    sunulacakMakam,
    onayTarihi,
    fLimit: fLimit ? Number(fLimit) : null,
    KANUN_DAYANAGI,
    getStartIndex,
  };
}
