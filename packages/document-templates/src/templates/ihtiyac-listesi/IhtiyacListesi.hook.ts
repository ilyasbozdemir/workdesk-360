import { useMemo } from "react";
import {
  ColumnDef,
  getTemplateTableColumns,
} from "../../document/DocumentTable";
import {
  DEFAULT_LIMITS,
  LANDSCAPE_LIMITS,
  PageLimitConfig,
  paginateData,
  resolveSignatureAwareLimits,
  type SignatureAwareLimitOptions,
} from "../../document/DynamicPaginatedTable";
import { IhtiyacListesiType } from "./IhtiyacListesi.schema";
import { formatTurkishNumber } from "../../utils/textHelpers";
import { normalizeProcurementItems } from "../../normalizers/itemNormalizer";
import {
  computeDocumentPagination,
  prepareCommonDocumentFields,
} from "../../services/documentViewModelService";
export { formatTurkishNumber };

import { PROCUREMENT_METHODS, LAW_ARTICLES } from "@temin360/direct-procurement-core/contracts";

export interface ProcessedIhtiyacKalem {
  id?: number | string;
  siraNo: number;
  kodu: string;
  malzemeAdi: string;
  ozelligi: string;
  birimi: string;
  kdvOrani: string;
  miktar: string;
  miktarRaw: number;
  [key: string]: any;
}

export interface UseIhtiyacListesiParams {
  data?: Partial<IhtiyacListesiType> & Record<string, any>;
  columns?: ColumnDef[];
  pageSize?: "A4" | "A3";
  orientation?: "portrait" | "landscape";
  firstPageLimit?: number;
  middlePageLimit?: number;
  lastPageLimit?: number;
}

export interface UseIhtiyacListesiResult {
  tableColumns: ColumnDef[];
  limits: PageLimitConfig;
  items: ProcessedIhtiyacKalem[];
  pages: ProcessedIhtiyacKalem[][];
  tarih: string;
  dosyaKonusu: string;
  sunulacakMakam: string;
  onayTarihi: string;
  fLimit: number | null;
  getStartIndex: (pageIdx: number) => number;
  KANUN_DAYANAGI: string;
}

// formatTurkishNumber merkezi ../../utils/textHelpers üzerinden sağlanır.

/**
 * Farklı kaynaklardan gelen (ihtiyacKalemleri, kalemler, malzemeler, items) kalem verisini tekilleştirip standartlaştırır.
 */
export function normalizeIhtiyacKalemleri(
  data: Record<string, any> = {},
): ProcessedIhtiyacKalem[] {
  return normalizeProcurementItems(data, {
    kdvPrefixPercent: false,
    kdvFallback: "20",
  });
}

/**
 * Sayfa bölme sınırlarını yön (portrait/landscape), imza bloğu varlığı ve özel sınırlara göre hesaplar.
 */
export function resolveIhtiyacListesiLimits(
  orientation: "portrait" | "landscape" = "portrait",
  fLimit?: any,
  mLimit?: any,
  lLimit?: any,
  options?: Omit<
    SignatureAwareLimitOptions,
    "orientation" | "customFirstPage" | "customMiddlePage" | "customLastPage"
  >,
): PageLimitConfig {
  return resolveSignatureAwareLimits({
    orientation,
    customFirstPage: fLimit,
    customMiddlePage: mLimit,
    customLastPage: lLimit,
    hasOlur: options?.hasOlur,
    hasHazirlayan: options?.hasHazirlayan,
    commissionCount: options?.commissionCount,
  });
}

/**
 * İhtiyaç Listesi şablonu için tüm veri hazırlama, kolon çözme ve sayfalama işlemlerini yürüten ana hook.
 */
export function useIhtiyacListesi(
  params: UseIhtiyacListesiParams,
): UseIhtiyacListesiResult {
  const {
    data = {},
    columns,
    orientation = "portrait",
    firstPageLimit,
    middlePageLimit,
    lastPageLimit,
  } = params;

  return useMemo(() => {
    const ALIM_USULU = data.alimUsulu?.trim() || PROCUREMENT_METHODS.DOGRUDAN_TEMIN;

    const MADDE_NO = data.maddeNo?.trim() || LAW_ARTICLES.GENEL;

    //const KANUN_DAYANAGI = MADDE_NO === LAW_ARTICLES.GENEL ? "" : MADDE_NO;
    const KANUN_DAYANAGI = "ilgili"; // default oalrka bu olucak

    const ALIM_USULU_METNI = ALIM_USULU === PROCUREMENT_METHODS.DOGRUDAN_TEMIN
      ? PROCUREMENT_METHODS.DOGRUDAN_TEMIN
      : ALIM_USULU;

    const tableColumns = columns && columns.length > 0
      ? columns
      : getTemplateTableColumns("ihtiyac-listesi");

    const items = normalizeIhtiyacKalemleri(data);
    const { limits, pages, fLimit, getStartIndex } = computeDocumentPagination(
      items,
      {
        orientation,
        firstPageLimit: firstPageLimit ?? (data as any).firstPageLimit ?? null,
        middlePageLimit: middlePageLimit ?? (data as any).middlePageLimit ?? null,
        lastPageLimit: lastPageLimit ?? (data as any).lastPageLimit ?? null,
        signatureAware: {
          hasOlur: data.olurYazisi !== false,
          hasHazirlayan: Boolean(
            data.hazirlayanPersonelAdi || data.talepEdenPersonelAdi,
          ),
        },
      },
    );

    const { tarih, sunulacakMakam, onayTarihi } = prepareCommonDocumentFields(data);

    /**
     * Dosyanın başlığıdır.sabittir
     */
    const dosyaKonusu = "İhtiyaç Listesi";

    return {
      tableColumns,
      limits,
      items,
      pages,
      tarih,
      dosyaKonusu,
      sunulacakMakam,
      onayTarihi,
      fLimit: fLimit !== null ? Number(fLimit) : null,
      getStartIndex,
      KANUN_DAYANAGI,
    };
  }, [
    data,
    columns,
    orientation,
    firstPageLimit,
    middlePageLimit,
    lastPageLimit,
  ]);
}
