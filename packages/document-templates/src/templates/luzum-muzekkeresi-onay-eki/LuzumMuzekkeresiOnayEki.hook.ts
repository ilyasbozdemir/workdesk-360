import { useMemo } from "react";
import { ColumnDef } from "../../document/DocumentTable";
import { toTrDate } from "../../document/ApprovalSignature";
import { computeDocumentPagination } from "../../services/documentViewModelService";
import { normalizeProcurementItems } from "../../normalizers/itemNormalizer";
import {
  LuzumMuzekkeresiOnayEkiType,
  LuzumOnayEkiKalemType,
} from "./LuzumMuzekkeresiOnayEki.schema";

export interface UseLuzumMuzekkeresiOnayEkiParams {
  data?: Partial<LuzumMuzekkeresiOnayEkiType>;
  pageSize?: "A4" | "A3";
  orientation?: "portrait" | "landscape";
  firstPageLimit?: number;
  middlePageLimit?: number;
  lastPageLimit?: number;
  columns?: ColumnDef[];
}

export const DEFAULT_ONAY_EKI_COLUMNS: ColumnDef[] = [
  { key: "siraNo", label: "S.No", width: "6%", align: "center" },
  { key: "kodu", label: "Kodu", width: "14%", align: "left" },
  { key: "malzemeAdi", label: "Malzeme / Hizmet Adı", width: "32%", align: "left" },
  { key: "ozelligi", label: "Özelliği", width: "24%", align: "left" },
  { key: "birimi", label: "Birimi", width: "10%", align: "center" },
  { key: "kdvOrani", label: "KDV (%)", width: "6%", align: "center" },
  { key: "miktar", label: "Miktar", width: "8%", align: "right" },
];

export function getKurumName(
  kurumAdi?: string | null,
  altKurumTipi?: string | null,
): string {
  if (!altKurumTipi || altKurumTipi === "diger") {
    return kurumAdi || "İdaremiz";
  }

  const map: Record<string, string> = {
    belediye: "Belediyemiz",
    mudurluk: "Müdürlüğümüz",
    bakanlik: "Bakanlığımız",
    valilik: "Valiliğimiz",
    kaymakamlik: "Kaymakamlığımız",
    universite: "Üniversitemiz",
    il_ozel: "İl Özel İdaremiz",
    koy: "Muhtarlığımız",
    sgk: "Müdürlüğümüz",
    kurul: "Kurulumuz",
  };

  return map[altKurumTipi] || kurumAdi || "İdaremiz";
}

export function normalizeOnayEkiKalemleri(items?: LuzumOnayEkiKalemType[]): any[] {
  if (!items || !Array.isArray(items)) return [];
  return normalizeProcurementItems(items, {
    defaultMiktar: 0,
    emptyTextFallback: "-",
    preserveSiraNo: false,
    keepRawMiktar: true,
    kdvPrefixPercent: false,
    kdvFallback: "20",
    ozelligiPriority: "ozelligiFirst",
  });
}

export function useLuzumMuzekkeresiOnayEki(params: UseLuzumMuzekkeresiOnayEkiParams) {
  const {
    data = {},
    firstPageLimit,
    middlePageLimit,
    lastPageLimit,
    columns = DEFAULT_ONAY_EKI_COLUMNS,
  } = params;

  const normalizedItems = useMemo(
    () => normalizeOnayEkiKalemleri(data.ihtiyacKalemleri),
    [data.ihtiyacKalemleri],
  );

  const { limits, pages, getStartIndex } = useMemo(
    () =>
      computeDocumentPagination(normalizedItems, {
        baseLimits: { firstPage: 15, middle: 18, lastPage: 12 },
        firstPageLimit,
        middlePageLimit,
        lastPageLimit,
      }),
    [normalizedItems, firstPageLimit, middlePageLimit, lastPageLimit],
  );

  const defaultToday = useMemo(
    () => toTrDate(new Date().toISOString().split("T")[0]),
    [],
  );

  const dosyaTarihiVal = data.dosyaTarihi || data.tarih || defaultToday;

  const kurumMetni = useMemo(() => {
    return (
      data.kurumMetni ??
      (data.kurumumuz ||
        (data as any).altKurumBizim ||
        getKurumName(data.kurumAdi, data.altKurumTipi))
    );
  }, [data.kurumMetni, data.kurumumuz, (data as any).altKurumBizim, data.kurumAdi, data.altKurumTipi]);

  const ekNo = data.ekNo || "1";

  const talepEdenAd =
    data.talepEdenPersonelAdi || data.hazirlayanPersonelAdi || "";
  const talepEdenUnvan =
    data.talepEdenPersonelUnvan || data.hazirlayanPersonelUnvan || "";

  return {
    tableColumns: columns,
    limits,
    pages,
    defaultToday,
    dosyaTarihiVal,
    kurumMetni,
    ekNo,
    talepEdenAd,
    talepEdenUnvan,
    getStartIndex,
  };
}
