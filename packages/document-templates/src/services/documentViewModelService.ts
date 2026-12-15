import {
  DEFAULT_LIMITS,
  LANDSCAPE_LIMITS,
  PageLimitConfig,
  paginateData,
  resolveSignatureAwareLimits,
  type SignatureAwareLimitOptions,
} from "../document/DynamicPaginatedTable";
import { resolveFormattedEvrakNo } from "../resolver/helpers/resolveEvrakSayisi";

export interface CommonDocumentViewModel {
  tarih: string;
  onayTarihi: string;
  sunulacakMakam: string;
  idareAdi: string;
  evrakNo: string;
  kurumumuzMetni: string;
}

/**
 * Tüm şablon hook'ları için kanonik temel belge alanlarını tek noktadan çözer.
 */
export function prepareCommonDocumentFields(
  data: Record<string, any> = {},
  options?: {
    defaultTarih?: string;
    defaultIdareAdi?: string;
    defaultKurumumuz?: string;
  },
): CommonDocumentViewModel {
  const defaultTarih = options?.defaultTarih ?? "";
  const tarih = String(
    data.dosyaTarihi || data.tarih || data.onayaSunulanTarih || defaultTarih,
  );
  const onayTarihi = String(
    data.onayTarihi || data.dosyaTarihi || data.tarih || defaultTarih,
  );
  const sunulacakMakam = String(
    data.sunulacakMakamAdi || data.sunulacakMakam || data.muhatap || "",
  );
  const idareAdi = String(
    data.idareAdi ||
      data.kurumAdi ||
      (Array.isArray(data.antetSatirlari) ? data.antetSatirlari[1] : "") ||
      options?.defaultIdareAdi ||
      "KURUM / BİRİM ADI",
  );
  const fallbackKurum = String(
    data.altKurumBizim ||
      data.kurumBizim ||
      options?.defaultKurumumuz ||
      "İdaremiz",
  );
  const kurumumuzMetni =
    data.kurumumuz &&
    data.kurumumuz !== "Belediyemiz / İdaremiz" &&
    data.kurumumuz !== "Belediyemiz"
      ? String(data.kurumumuz)
      : fallbackKurum;

  return {
    tarih,
    onayTarihi,
    sunulacakMakam,
    idareAdi,
    evrakNo: resolveFormattedEvrakNo(data),
    kurumumuzMetni,
  };
}

export interface ComputeDocumentPaginationOptions {
  orientation?: "portrait" | "landscape";
  firstPageLimit?: number | null;
  middlePageLimit?: number | null;
  lastPageLimit?: number | null;
  /** Sabit şablon limitleri verilmişse imza-duyarlı yerine bu limitleri temel alır */
  baseLimits?: PageLimitConfig;
  /** İmza bloğu varlığına göre dinamik limit hesabı */
  signatureAware?: Omit<
    SignatureAwareLimitOptions,
    "orientation" | "customFirstPage" | "customMiddlePage" | "customLastPage"
  >;
}

export interface DocumentPaginationResult<T> {
  limits: PageLimitConfig;
  pages: T[][];
  fLimit: number | null;
  getStartIndex: (pageIdx: number) => number;
}

/**
 * Tüm çok sayfalı şablonlar için merkezi sayfalama, limit çözümleme ve satır başlangıç indeksi hesabı.
 */
export function computeDocumentPagination<T>(
  items: T[],
  options: ComputeDocumentPaginationOptions = {},
): DocumentPaginationResult<T> {
  const orientation = options.orientation ?? "portrait";
  const fLimit =
    options.firstPageLimit !== undefined && options.firstPageLimit !== null
      ? Number(options.firstPageLimit)
      : null;
  const mLimit =
    options.middlePageLimit !== undefined && options.middlePageLimit !== null
      ? Number(options.middlePageLimit)
      : null;
  const lLimit =
    options.lastPageLimit !== undefined && options.lastPageLimit !== null
      ? Number(options.lastPageLimit)
      : null;

  let limits: PageLimitConfig;
  if (options.baseLimits) {
    limits = {
      firstPage: fLimit ?? options.baseLimits.firstPage,
      middle: mLimit ?? options.baseLimits.middle,
      lastPage: lLimit ?? options.baseLimits.lastPage,
    };
  } else if (options.signatureAware) {
    limits = resolveSignatureAwareLimits({
      orientation,
      customFirstPage: fLimit,
      customMiddlePage: mLimit,
      customLastPage: lLimit,
      hasOlur: options.signatureAware.hasOlur,
      hasHazirlayan: options.signatureAware.hasHazirlayan,
      commissionCount: options.signatureAware.commissionCount,
    });
  } else {
    const base = orientation === "landscape" ? LANDSCAPE_LIMITS : DEFAULT_LIMITS;
    limits = {
      firstPage: fLimit ?? base.firstPage,
      middle: mLimit ?? base.middle,
      lastPage: lLimit ?? base.lastPage,
    };
  }

  const pages = paginateData(items, limits);

  const getStartIndex = (pageIdx: number): number => {
    if (pageIdx === 0) return 0;
    return limits.firstPage + (pageIdx - 1) * limits.middle;
  };

  return {
    limits,
    pages,
    fLimit,
    getStartIndex,
  };
}
