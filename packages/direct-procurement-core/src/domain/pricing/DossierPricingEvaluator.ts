/**
 * Piyasa Fiyat Araştırması & Yaklaşık Maliyet Kanonik Domain Değerlendirme Motoru (P2.3).
 *
 * UI (React) ve veritabanı (Electron IPC / SQLite) katmanlarından tamamen bağımsızdır.
 * Tüm finansal aritmetik `Decimal.js` (precision: 50, ROUND_HALF_UP) ve `Money` (kuruş)
 * hassasiyetiyle yürütülür; IEEE-754 binary floating-point yuvarlama hataları engellenir.
 *
 * Hem backend Application servisleri (`DocumentContextService`), hem masaüstü UI hook'ları
 * hem de resmi belge şablonları (`quoteMatrixCalculator`, `resolveTableArray`) tarafından
 * tek gerçeklik kaynağı olarak tüketilir.
 */
import Decimal from "decimal.js";
import { Money } from "../money";

const PricingDecimal = Decimal.clone({
  precision: 50,
  rounding: Decimal.ROUND_HALF_UP,
});

export const PRICING_BASIS_AVERAGE = "Ortalama fiyat esasına göre" as const;
export const PRICING_BASIS_LOWEST = "En Düşük fiyat esasına göre" as const;
export const PRICING_BASIS_MEDIAN = "Medyan fiyat esasına göre" as const;

export type CanonicalPricingBasis =
  | typeof PRICING_BASIS_AVERAGE
  | typeof PRICING_BASIS_LOWEST
  | typeof PRICING_BASIS_MEDIAN;

export type PricingBasisCode = "ortalama" | "en_dusuk" | "medyan";

/**
 * Yuvarlama politikası:
 * - `line_total` (varsayılan, önerilen): Ara birim fiyat (ortalama / medyan / kur çevrimi) yüksek
 *   hassasiyette (`Decimal` 50 basamak) korunur; yalnızca satır toplamı 2 ondalığa (`ROUND_HALF_UP`)
 *   yuvarlanır.
 * - `unit_price` (eski uyumluluk): Ortalama / medyan birim fiyat önce 2 ondalığa yuvarlanır, sonra
 *   miktarla çarpılır.
 */
export type RoundingPolicy = "line_total" | "unit_price";

export type QuantityValidationStatus =
  | "valid"
  | "null"
  | "empty"
  | "zero"
  | "negative"
  | "invalid";

export interface ValidatedQuantityResult {
  status: QuantityValidationStatus;
  value: number;
  raw: unknown;
  isValid: boolean;
}

export type PricingValidationIssueCode =
  | "INVALID_QUANTITY_NULL"
  | "INVALID_QUANTITY_EMPTY"
  | "INVALID_QUANTITY_ZERO"
  | "INVALID_QUANTITY_NEGATIVE"
  | "INVALID_QUANTITY_FORMAT"
  | "INVALID_EXCHANGE_RATE";

export interface PricingValidationIssue {
  code: PricingValidationIssueCode;
  severity: "warning" | "error";
  entityType: "item" | "firm" | "bid";
  entityId: number;
  message: string;
  rawValue?: unknown;
}

export interface PricingMatrixItemLike {
  id: number;
  miktar?: number | string | null;
}

export interface PricingMatrixFirmLike {
  id: number;
  firma_id?: number | null;
  master_firma_id?: number | null;
  temin_firma_id?: number | null;
  unvan?: string | null;
  vergi_no?: string | null;
  teklif_toplami?: number | null;
  teklif_toplami_kurus?: number | null;
  teklif_toplami_try_kurus?: number | null;
  para_birimi?: string | null;
  kur?: number | string | null;
  kazandi_mi?: boolean | number | null;
  teklif_durumu?: string | null;
  kalem_sayisi?: number | null;
  kalem_teklif_sayisi?: number | null;
}

export interface MatrixLowestBidInfo {
  price: number;
  firmaId: number | null;
}

export interface LowestTotalFirmResult<T extends PricingMatrixFirmLike = PricingMatrixFirmLike> {
  firm: T | null;
  firmaId: number | null;
  total: number | null;
}

export interface DossierPricingInput {
  items: readonly PricingMatrixItemLike[];
  firms: readonly PricingMatrixFirmLike[];
  /** `kalemId_firmaId` (veya `kalemId_masterFirmaId`) -> birim fiyat (TL) */
  bids: Record<string, number>;
  /** `Ortalama fiyat esasına göre` (varsayılan) | `En Düşük fiyat esasına göre` | `Medyan fiyat esasına göre` */
  hesaplamaEsasi?: unknown;
  /** Yuvarlama politikası (varsayılan: `line_total` — ara hassasiyeti korur) */
  roundingPolicy?: RoundingPolicy;
  /** Dosyada halihazırda kayıtlı yaklaşık maliyet (TL) */
  storedApproximateCost?: number | null;
  /** true ise ve storedApproximateCost > 0 ise effectiveTotal olarak kayıtlı tutarı korur */
  preferStoredApproximateCost?: boolean;
  /** Açıkça seçilmiş kazanan firma ID (temin_firma_id veya master firma_id) */
  manualWinnerFirmaId?: number | null;
  /** Geçersiz/0 miktar geldiğinde kullanılacak varsayılan miktar (varsayılan: 0 — sessizce 1 yapmaz) */
  invalidQuantityFallback?: number;
  /** Dışarıdan sağlanmış en düşük firma toplamı (varsa en_dusuk esas kısa devresi için) */
  lowestBidFirmTotalOverride?: number | null;
}

export interface EvaluatedPricingItem {
  kalemId: number;
  miktar: number;
  quantityStatus: QuantityValidationStatus;
  validBidCount: number;
  lowestUnitPrice: number | null;
  lowestUnitPriceKurus: number | null;
  lowestFirmaId: number | null;
  lowestFirmaAdi: string;
  lowestTiedFirmaIds: number[];
  averageUnitPrice: number | null;
  averageUnitPriceKurus: number | null;
  /** Yuvarlanmamış yüksek hassasiyetli ortalama birim fiyat (string, Decimal) */
  exactAverageUnitPrice: string | null;
  medianUnitPrice: number | null;
  medianUnitPriceKurus: number | null;
  /** Yuvarlanmamış yüksek hassasiyetli medyan birim fiyat (string, Decimal) */
  exactMedianUnitPrice: string | null;
  selectedUnitPrice: number | null;
  selectedUnitPriceKurus: number | null;
  /** Yuvarlanmamış yüksek hassasiyetli seçili birim fiyat (string, Decimal) */
  exactSelectedUnitPrice: string | null;
  lowestLineTotal: number;
  lowestLineTotalKurus: number;
  averageLineTotal: number;
  averageLineTotalKurus: number;
  medianLineTotal: number;
  medianLineTotalKurus: number;
  selectedLineTotal: number;
  selectedLineTotalKurus: number;
}

export interface EvaluatedPricingFirm {
  firmaId: number;
  masterFirmaId: number | null;
  unvan: string;
  vergiNo: string;
  currency: string;
  exchangeRate: number;
  hasValidExchangeRate: boolean;
  kazandiMi: boolean;
  calculatedTotal: number;
  calculatedTotalKurus: number;
  calculatedTotalTry: number;
  calculatedTotalTryKurus: number;
  storedTotal: number;
  storedTotalKurus: number;
  effectiveTotal: number;
  effectiveTotalKurus: number;
  effectiveTotalTry: number;
  effectiveTotalTryKurus: number;
  quotedItemCount: number;
  isComplete: boolean;
}

export interface EvaluatedLowestFirm {
  firmaId: number;
  masterFirmaId: number | null;
  unvan: string;
  vergiNo: string;
  total: number;
  totalKurus: number;
  tiedFirmaIds: number[];
}

export interface EvaluatedWinnerResult {
  firmaId: number | null;
  masterFirmaId: number | null;
  unvan: string;
  vergiNo: string;
  total: number;
  totalKurus: number;
  source: "explicit" | "lowest_bid" | "none";
  tiedFirmaIds: number[];
}

export interface DossierPricingEvaluation {
  pricingBasis: PricingBasisCode;
  canonicalBasisLabel: CanonicalPricingBasis;
  roundingPolicy: RoundingPolicy;
  items: EvaluatedPricingItem[];
  firms: EvaluatedPricingFirm[];
  approximateCost: {
    itemLowestSum: number;
    itemLowestSumKurus: number;
    itemAverageSum: number;
    itemAverageSumKurus: number;
    itemMedianSum: number;
    itemMedianSumKurus: number;
    computedTotal: number;
    computedTotalKurus: number;
    effectiveTotal: number;
    effectiveTotalKurus: number;
  };
  lowestFirm: EvaluatedLowestFirm | null;
  winner: EvaluatedWinnerResult;
  quotingFirmCount: number;
  validationIssues: PricingValidationIssue[];
}

/**
 * Verilen parasal değeri izole `Decimal` (ROUND_HALF_UP) ile 2 ondalığa (kuruş hassasiyetine) yuvarlar.
 * Geçersiz / NaN / Infinity girdilerde 0 döner.
 */
export function roundCurrency(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return new PricingDecimal(value).toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toNumber();
}

/**
 * TL değerini `Money` / `Decimal` (ROUND_HALF_UP) ile kuruş tamsayısına çevirir.
 */
export function tlToCentsExact(value: number | string | null | undefined): number {
  if (value === null || value === undefined || value === "") return 0;
  const num = typeof value === "number" ? value : Number(String(value).trim());
  if (!Number.isFinite(num)) return 0;
  try {
    return Money.fromDecimal(num, "yariYukari").toCentsNumber();
  } catch {
    return new PricingDecimal(num).mul(100).toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toNumber();
  }
}

/**
 * Kuruş tamsayısını kesin ondalık bölmesiyle TL sayısına çevirir.
 */
export function centsToTlExact(kurus: number | bigint | null | undefined): number {
  if (kurus === null || kurus === undefined) return 0;
  if (typeof kurus === "bigint") {
    return new PricingDecimal(kurus.toString()).div(100).toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toNumber();
  }
  if (!Number.isFinite(kurus)) return 0;
  return new PricingDecimal(Math.round(kurus)).div(100).toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toNumber();
}

/**
 * Miktar değerini doğrular; `null`, boş metin, `0`, negatif ve geçersiz biçimleri birbirinden ayırır.
 */
export function validatePricingQuantity(
  rawQty: number | string | null | undefined,
  invalidFallback = 0,
): ValidatedQuantityResult {
  if (rawQty === null || rawQty === undefined) {
    return { status: "null", value: invalidFallback, raw: rawQty, isValid: false };
  }
  if (typeof rawQty === "string" && rawQty.trim() === "") {
    return { status: "empty", value: invalidFallback, raw: rawQty, isValid: false };
  }
  const num =
    typeof rawQty === "number"
      ? rawQty
      : Number(String(rawQty).trim().replace(",", "."));
  if (!Number.isFinite(num)) {
    return { status: "invalid", value: invalidFallback, raw: rawQty, isValid: false };
  }
  if (num === 0) {
    return { status: "zero", value: invalidFallback, raw: rawQty, isValid: false };
  }
  if (num < 0) {
    return { status: "negative", value: invalidFallback, raw: rawQty, isValid: false };
  }
  return {
    status: "valid",
    value: new PricingDecimal(num).toDecimalPlaces(4, Decimal.ROUND_HALF_UP).toNumber(),
    raw: rawQty,
    isValid: true,
  };
}

/**
 * Miktar değerini NUMERIC(18,4) hassasiyetinde güvenli biçimde çözer.
 */
export function resolvePricingQuantity(
  rawQty: number | string | null | undefined,
  invalidFallback = 1,
): number {
  return validatePricingQuantity(rawQty, invalidFallback).value;
}

function normalizeFirmCurrency(rawCurrency: unknown): string {
  const s = String(rawCurrency ?? "").trim().toUpperCase();
  if (!s || s === "TL" || s === "₺" || s === "TRY") return "TRY";
  return s;
}

function resolveFirmExchangeRate(
  currency: string,
  rawRate: number | string | null | undefined,
): { rate: number; rateDec: Decimal | null; isValid: boolean } {
  if (currency === "TRY") {
    return { rate: 1, rateDec: new PricingDecimal(1), isValid: true };
  }
  if (rawRate === null || rawRate === undefined || String(rawRate).trim() === "") {
    return { rate: 0, rateDec: null, isValid: false };
  }
  const num =
    typeof rawRate === "number"
      ? rawRate
      : Number(String(rawRate).trim().replace(",", "."));
  if (!Number.isFinite(num) || num <= 0) {
    return { rate: 0, rateDec: null, isValid: false };
  }
  return { rate: num, rateDec: new PricingDecimal(num), isValid: true };
}

function toSafePositiveDecimal(value: unknown): Decimal | null {
  if (value === null || value === undefined || value === "") return null;
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num) || num <= 0) return null;
  return new PricingDecimal(num);
}

/**
 * Verilen hesaplama esası değerini kanonik Doğrudan Temin formatına normalize eder.
 * Boş/tanımsız durumda kanonik varsayılan `Ortalama fiyat esasına göre`'dir.
 */
export function normalizePricingBasis(val: unknown): CanonicalPricingBasis {
  if (!val) return PRICING_BASIS_AVERAGE;
  const str = String(val).trim().toLowerCase();
  if (str.includes("düşük") || str.includes("dusuk")) {
    return PRICING_BASIS_LOWEST;
  }
  if (str.includes("medyan") || str.includes("ortanca")) {
    return PRICING_BASIS_MEDIAN;
  }
  return PRICING_BASIS_AVERAGE;
}

/**
 * Verilen hesaplama esasının "En Düşük Fiyat Esası" olup olmadığını kontrol eder.
 */
export function isLowestPriceBasis(val: unknown): boolean {
  return normalizePricingBasis(val) === PRICING_BASIS_LOWEST;
}

/**
 * Teklif haritasından (`kalemId_firmaId`) bir firmanın ilgili kaleme verdiği birim fiyatı çözer.
 */
export function resolveMatrixBidPrice(
  bids: Record<string, number>,
  kalemId: number,
  firm: Pick<PricingMatrixFirmLike, "id" | "firma_id" | "temin_firma_id">,
): number {
  const candidates = [
    bids[`${kalemId}_${firm.id}`],
    firm.temin_firma_id ? bids[`${kalemId}_${firm.temin_firma_id}`] : undefined,
    firm.firma_id ? bids[`${kalemId}_${firm.firma_id}`] : undefined,
  ];
  for (const raw of candidates) {
    if (raw === undefined || raw === null) continue;
    const num = Number(raw);
    if (Number.isFinite(num) && num > 0) return num;
  }
  return 0;
}

/**
 * Teklif verilen kalem için geçerli (> 0) en düşük birim fiyatı ve firma kimliğini döner.
 * Eşit teklifte ilk firma seçilir.
 */
export function getLowestMatrixBidInfo(
  firms: readonly PricingMatrixFirmLike[],
  bids: Record<string, number>,
  kalemId: number,
): MatrixLowestBidInfo {
  let minDec: Decimal | null = null;
  let minFirmaId: number | null = null;

  for (const firm of firms) {
    const priceDec = toSafePositiveDecimal(resolveMatrixBidPrice(bids, kalemId, firm));
    if (priceDec && (!minDec || priceDec.lt(minDec))) {
      minDec = priceDec;
      minFirmaId = firm.id;
    }
  }

  return {
    price: minDec ? minDec.toNumber() : 0,
    firmaId: minFirmaId,
  };
}

/**
 * Teklif verilen kalem için geçerli (> 0) birim fiyatların aritmetik ortalamasını
 * Decimal (ROUND_HALF_UP, 2 ondalık) ile döner.
 */
export function getAverageMatrixBid(
  firms: readonly PricingMatrixFirmLike[],
  bids: Record<string, number>,
  kalemId: number,
): number {
  let sum = new PricingDecimal(0);
  let count = 0;

  for (const firm of firms) {
    const priceDec = toSafePositiveDecimal(resolveMatrixBidPrice(bids, kalemId, firm));
    if (priceDec) {
      sum = sum.plus(priceDec);
      count++;
    }
  }

  if (count === 0) return 0;
  return sum.div(count).toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toNumber();
}

function resolveStoredFirmTotalDec(firm: PricingMatrixFirmLike): Decimal {
  const kurusRaw = firm.teklif_toplami_kurus;
  if (kurusRaw !== null && kurusRaw !== undefined && Number.isFinite(Number(kurusRaw)) && Number(kurusRaw) > 0) {
    return new PricingDecimal(Math.round(Number(kurusRaw))).div(100);
  }
  const tlRaw = Number(firm.teklif_toplami);
  if (Number.isFinite(tlRaw) && tlRaw > 0) {
    return new PricingDecimal(tlRaw).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  }
  return new PricingDecimal(0);
}

/**
 * Geçerli teklif toplamı (> 0) bulunan firmalar arasında en düşük toplam teklifi veren firmayı bulur.
 */
export function findLowestTotalMatrixFirm<T extends PricingMatrixFirmLike>(
  firms: readonly T[],
): LowestTotalFirmResult<T> {
  let minTotalDec: Decimal | null = null;
  let bestFirm: T | null = null;

  for (const firm of firms) {
    const totalDec = resolveStoredFirmTotalDec(firm);
    if (totalDec.gt(0) && (!minTotalDec || totalDec.lt(minTotalDec))) {
      minTotalDec = totalDec;
      bestFirm = firm;
    }
  }

  return {
    firm: bestFirm,
    firmaId: bestFirm ? bestFirm.id : null,
    total: minTotalDec ? minTotalDec.toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toNumber() : null,
  };
}

/**
 * Davetli firmalardan en az biri için teklif veya kalem fiyatı girilip girilmediğini kontrol eder.
 */
export function hasSubmittedFirmPrices(
  firms: readonly PricingMatrixFirmLike[] | null | undefined,
): boolean {
  if (!firms || firms.length === 0) return false;
  return firms.some(
    (f) =>
      resolveStoredFirmTotalDec(f).gt(0) ||
      (Number(f.kalem_sayisi) || 0) > 0 ||
      (Number(f.kalem_teklif_sayisi) || 0) > 0,
  );
}

/**
 * Merkezi Kanonik Dosya Fiyatlandırma Motoru (P2.3).
 *
 * Tek çağrıda kalem bazlı en düşük/ortalama fiyatlar, satır toplamları, firma teklif toplamları,
 * yaklaşık maliyet toplamı (seçili esasa göre), en düşük firma, eşitlik listesi ve kazanan
 * değerlendirmesini `Decimal` / `Money` (kuruş) hassasiyetiyle üretir.
 */
export function evaluateDossierPricing(input: DossierPricingInput): DossierPricingEvaluation {
  const {
    items,
    firms,
    bids,
    hesaplamaEsasi,
    roundingPolicy = "line_total",
    storedApproximateCost,
    preferStoredApproximateCost = false,
    manualWinnerFirmaId = null,
    invalidQuantityFallback = 0,
    lowestBidFirmTotalOverride = null,
  } = input;

  const canonicalBasisLabel = normalizePricingBasis(hesaplamaEsasi);
  const isLowest = canonicalBasisLabel === PRICING_BASIS_LOWEST;
  const isMedian = canonicalBasisLabel === PRICING_BASIS_MEDIAN;
  const pricingBasis: PricingBasisCode = isLowest
    ? "en_dusuk"
    : isMedian
      ? "medyan"
      : "ortalama";

  const validationIssues: PricingValidationIssue[] = [];

  // 1. Firma bazlı para birimi, kur doğrulaması ve toplam biriktiricileri hazırla
  const firmAccumulators = firms.map((firm) => {
    const currency = normalizeFirmCurrency(firm.para_birimi);
    const rateInfo = resolveFirmExchangeRate(currency, firm.kur);
    if (!rateInfo.isValid) {
      validationIssues.push({
        code: "INVALID_EXCHANGE_RATE",
        severity: "error",
        entityType: "firm",
        entityId: firm.id,
        message: `${String(firm.unvan ?? `Firma #${firm.id}`).trim()} (${currency}) için geçerli döviz kuru bulunamadı.`,
        rawValue: firm.kur,
      });
    }
    return {
      firm,
      currency,
      exchangeRate: rateInfo.rate,
      exchangeRateDec: rateInfo.rateDec,
      hasValidExchangeRate: rateInfo.isValid,
      calcSumOrig: new PricingDecimal(0),
      calcSumTry: new PricingDecimal(0),
      quotedItemCount: 0,
    };
  });

  // 2. Kalem bazlı minimum, ortalama, medyan ve satır toplamlarını TRY bazında yüksek hassasiyetle hesapla
  const evaluatedItems: EvaluatedPricingItem[] = [];
  let itemLowestSumDec = new PricingDecimal(0);
  let itemAverageSumDec = new PricingDecimal(0);
  let itemMedianSumDec = new PricingDecimal(0);

  for (const item of items) {
    const qtyValidation = validatePricingQuantity(item.miktar, invalidQuantityFallback);
    if (!qtyValidation.isValid) {
      const codeMap: Record<Exclude<QuantityValidationStatus, "valid">, PricingValidationIssueCode> = {
        null: "INVALID_QUANTITY_NULL",
        empty: "INVALID_QUANTITY_EMPTY",
        zero: "INVALID_QUANTITY_ZERO",
        negative: "INVALID_QUANTITY_NEGATIVE",
        invalid: "INVALID_QUANTITY_FORMAT",
      };
      const labelMap: Record<Exclude<QuantityValidationStatus, "valid">, string> = {
        null: "null/tanımsız",
        empty: "boş metin",
        zero: "sıfır (0)",
        negative: "negatif",
        invalid: "geçersiz sayı biçimi",
      };
      validationIssues.push({
        code: codeMap[qtyValidation.status as Exclude<QuantityValidationStatus, "valid">],
        severity: qtyValidation.status === "negative" || qtyValidation.status === "invalid" ? "error" : "warning",
        entityType: "item",
        entityId: item.id,
        message: `Kalem #${item.id} miktarı ${labelMap[qtyValidation.status as Exclude<QuantityValidationStatus, "valid">]}.`,
        rawValue: item.miktar,
      });
    }
    const miktar = qtyValidation.value;
    const miktarDec = new PricingDecimal(miktar);

    let minDec: Decimal | null = null;
    let minFirmaId: number | null = null;
    let minFirmaAdi = "";
    let sumDec = new PricingDecimal(0);
    let validBidCount = 0;
    const validEntries: Array<{ firmaId: number; priceDec: Decimal }> = [];

    for (const acc of firmAccumulators) {
      const origPriceDec = toSafePositiveDecimal(resolveMatrixBidPrice(bids, item.id, acc.firm));
      if (!origPriceDec) continue;

      acc.calcSumOrig = acc.calcSumOrig.plus(origPriceDec.mul(miktarDec));
      acc.quotedItemCount += 1;

      // Geçersiz/eksik kura sahip dövizli teklifler TRY karşılaştırmasına DAHİL EDİLMEZ
      if (!acc.hasValidExchangeRate || !acc.exchangeRateDec) continue;

      const tryPriceDec = origPriceDec.mul(acc.exchangeRateDec);
      validBidCount += 1;
      sumDec = sumDec.plus(tryPriceDec);
      validEntries.push({ firmaId: acc.firm.id, priceDec: tryPriceDec });
      acc.calcSumTry = acc.calcSumTry.plus(tryPriceDec.mul(miktarDec));

      if (!minDec || tryPriceDec.lt(minDec)) {
        minDec = tryPriceDec;
        minFirmaId = acc.firm.id;
        minFirmaAdi = String(acc.firm.unvan ?? "").trim();
      }
    }

    const minRoundedDec = minDec ? minDec.toDecimalPlaces(2, Decimal.ROUND_HALF_UP) : null;
    const lowestTiedFirmaIds =
      minDec && minFirmaId !== null
        ? validEntries
            .filter(
              (e) =>
                e.firmaId !== minFirmaId &&
                (roundingPolicy === "line_total"
                  ? e.priceDec.toDecimalPlaces(2, Decimal.ROUND_HALF_UP).eq(minRoundedDec!)
                  : e.priceDec.eq(minDec!)),
            )
            .map((e) => e.firmaId)
        : [];

    const avgExactDec = validBidCount > 0 ? sumDec.div(validBidCount) : null;
    const avgRoundedDec = avgExactDec
      ? avgExactDec.toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
      : null;

    let medianExactDec: Decimal | null = null;
    if (validEntries.length > 0) {
      const sortedPrices = validEntries.map((e) => e.priceDec).sort((a, b) => a.cmp(b));
      const mid = Math.floor(sortedPrices.length / 2);
      medianExactDec =
        sortedPrices.length % 2 === 1
          ? sortedPrices[mid]!
          : sortedPrices[mid - 1]!.plus(sortedPrices[mid]!).div(2);
    }
    const medianRoundedDec = medianExactDec
      ? medianExactDec.toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
      : null;

    const avgUnitForLine = roundingPolicy === "unit_price" ? avgRoundedDec : avgExactDec;
    const medianUnitForLine = roundingPolicy === "unit_price" ? medianRoundedDec : medianExactDec;

    const lowestLineDec = minDec
      ? minDec.mul(miktarDec).toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
      : new PricingDecimal(0);
    const avgLineDec = avgUnitForLine
      ? avgUnitForLine.mul(miktarDec).toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
      : new PricingDecimal(0);
    const medianLineDec = medianUnitForLine
      ? medianUnitForLine.mul(miktarDec).toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
      : new PricingDecimal(0);

    const selectedUnitRoundedDec = isLowest
      ? minRoundedDec
      : isMedian
        ? medianRoundedDec
        : avgRoundedDec;
    const selectedUnitExactDec = isLowest
      ? minDec
      : isMedian
        ? medianExactDec
        : avgExactDec;
    const selectedLineDec = isLowest
      ? lowestLineDec
      : isMedian
        ? medianLineDec
        : avgLineDec;

    itemLowestSumDec = itemLowestSumDec.plus(lowestLineDec);
    itemAverageSumDec = itemAverageSumDec.plus(avgLineDec);
    itemMedianSumDec = itemMedianSumDec.plus(medianLineDec);

    evaluatedItems.push({
      kalemId: item.id,
      miktar,
      quantityStatus: qtyValidation.status,
      validBidCount,
      lowestUnitPrice: minRoundedDec ? minRoundedDec.toNumber() : null,
      lowestUnitPriceKurus: minRoundedDec ? tlToCentsExact(minRoundedDec.toNumber()) : null,
      lowestFirmaId: minFirmaId,
      lowestFirmaAdi: minFirmaAdi,
      lowestTiedFirmaIds,
      averageUnitPrice: avgRoundedDec ? avgRoundedDec.toNumber() : null,
      averageUnitPriceKurus: avgRoundedDec ? tlToCentsExact(avgRoundedDec.toNumber()) : null,
      exactAverageUnitPrice: avgExactDec ? avgExactDec.toString() : null,
      medianUnitPrice: medianRoundedDec ? medianRoundedDec.toNumber() : null,
      medianUnitPriceKurus: medianRoundedDec ? tlToCentsExact(medianRoundedDec.toNumber()) : null,
      exactMedianUnitPrice: medianExactDec ? medianExactDec.toString() : null,
      selectedUnitPrice: selectedUnitRoundedDec ? selectedUnitRoundedDec.toNumber() : null,
      selectedUnitPriceKurus: selectedUnitRoundedDec ? tlToCentsExact(selectedUnitRoundedDec.toNumber()) : null,
      exactSelectedUnitPrice: selectedUnitExactDec ? selectedUnitExactDec.toString() : null,
      lowestLineTotal: lowestLineDec.toNumber(),
      lowestLineTotalKurus: tlToCentsExact(lowestLineDec.toNumber()),
      averageLineTotal: avgLineDec.toNumber(),
      averageLineTotalKurus: tlToCentsExact(avgLineDec.toNumber()),
      medianLineTotal: medianLineDec.toNumber(),
      medianLineTotalKurus: tlToCentsExact(medianLineDec.toNumber()),
      selectedLineTotal: selectedLineDec.toNumber(),
      selectedLineTotalKurus: tlToCentsExact(selectedLineDec.toNumber()),
    });
  }

  // 3. Firma özetlerini derle (hem orijinal para birimi hem TRY kuruş)
  const totalItemCount = items.length;
  const evaluatedFirms: EvaluatedPricingFirm[] = firmAccumulators.map(
    ({ firm, currency, exchangeRate, exchangeRateDec, hasValidExchangeRate, calcSumOrig, calcSumTry, quotedItemCount }) => {
      const calculatedOrigDec = calcSumOrig.toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
      const calculatedTryDec = hasValidExchangeRate
        ? calcSumTry.toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
        : new PricingDecimal(0);
      const storedOrigDec = resolveStoredFirmTotalDec(firm);
      const storedTryKurusRaw = firm.teklif_toplami_try_kurus;
      const storedTryDec =
        storedTryKurusRaw !== null &&
        storedTryKurusRaw !== undefined &&
        Number.isFinite(Number(storedTryKurusRaw)) &&
        Number(storedTryKurusRaw) > 0
          ? new PricingDecimal(Math.round(Number(storedTryKurusRaw))).div(100)
          : hasValidExchangeRate && exchangeRateDec
            ? storedOrigDec.mul(exchangeRateDec).toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
            : new PricingDecimal(0);

      const effectiveOrigDec = calculatedOrigDec.gt(0) ? calculatedOrigDec : storedOrigDec;
      const effectiveTryDec = calculatedTryDec.gt(0) ? calculatedTryDec : storedTryDec;
      const isExplicitKazandi =
        firm.teklif_durumu === "Kazandı" ||
        firm.kazandi_mi === true ||
        firm.kazandi_mi === 1;

      return {
        firmaId: firm.id,
        masterFirmaId: firm.firma_id ?? firm.master_firma_id ?? null,
        unvan: String(firm.unvan ?? "").trim(),
        vergiNo: String(firm.vergi_no ?? "").trim(),
        currency,
        exchangeRate,
        hasValidExchangeRate,
        kazandiMi: isExplicitKazandi,
        calculatedTotal: calculatedOrigDec.toNumber(),
        calculatedTotalKurus: tlToCentsExact(calculatedOrigDec.toNumber()),
        calculatedTotalTry: calculatedTryDec.toNumber(),
        calculatedTotalTryKurus: tlToCentsExact(calculatedTryDec.toNumber()),
        storedTotal: storedOrigDec.toNumber(),
        storedTotalKurus: tlToCentsExact(storedOrigDec.toNumber()),
        effectiveTotal: effectiveOrigDec.toNumber(),
        effectiveTotalKurus: tlToCentsExact(effectiveOrigDec.toNumber()),
        effectiveTotalTry: effectiveTryDec.toNumber(),
        effectiveTotalTryKurus: tlToCentsExact(effectiveTryDec.toNumber()),
        quotedItemCount,
        isComplete: totalItemCount > 0 && quotedItemCount === totalItemCount,
      };
    },
  );

  // 4. En düşük teklif veren firma (geçerli kur + TRY kuruş bazında; strict < -> ilk firma kazanır; eşitlikler tiedFirmaIds'de)
  const quotingFirms = evaluatedFirms.filter(
    (f) => f.hasValidExchangeRate && f.effectiveTotalTryKurus > 0,
  );
  let lowestFirmObj: EvaluatedPricingFirm | null = null;
  for (const f of quotingFirms) {
    if (!lowestFirmObj || f.effectiveTotalTryKurus < lowestFirmObj.effectiveTotalTryKurus) {
      lowestFirmObj = f;
    }
  }

  const lowestTiedFirmaIds = lowestFirmObj
    ? quotingFirms
        .filter(
          (f) =>
            f.firmaId !== lowestFirmObj!.firmaId &&
            f.effectiveTotalTryKurus === lowestFirmObj!.effectiveTotalTryKurus,
        )
        .map((f) => f.firmaId)
    : [];

  const lowestFirm: EvaluatedLowestFirm | null = lowestFirmObj
    ? {
        firmaId: lowestFirmObj.firmaId,
        masterFirmaId: lowestFirmObj.masterFirmaId,
        unvan: lowestFirmObj.unvan,
        vergiNo: lowestFirmObj.vergiNo,
        total: lowestFirmObj.effectiveTotalTry,
        totalKurus: lowestFirmObj.effectiveTotalTryKurus,
        tiedFirmaIds: lowestTiedFirmaIds,
      }
    : null;

  // 5. Kazanan belirleme (öncelik: manualWinnerFirmaId -> explicit kazandiMi -> lowestFirm)
  const manualFirm =
    manualWinnerFirmaId !== null && manualWinnerFirmaId !== undefined
      ? evaluatedFirms.find(
          (f) =>
            f.firmaId === manualWinnerFirmaId ||
            f.masterFirmaId === manualWinnerFirmaId,
        ) ?? null
      : null;
  const explicitFlagFirm = evaluatedFirms.find((f) => f.kazandiMi) ?? null;
  const explicitWinner = manualFirm ?? explicitFlagFirm;

  const winner: EvaluatedWinnerResult = explicitWinner
    ? {
        firmaId: explicitWinner.firmaId,
        masterFirmaId: explicitWinner.masterFirmaId,
        unvan: explicitWinner.unvan,
        vergiNo: explicitWinner.vergiNo,
        total: explicitWinner.effectiveTotalTry,
        totalKurus: explicitWinner.effectiveTotalTryKurus,
        source: "explicit",
        tiedFirmaIds: [],
      }
    : lowestFirm
      ? {
          firmaId: lowestFirm.firmaId,
          masterFirmaId: lowestFirm.masterFirmaId,
          unvan: lowestFirm.unvan,
          vergiNo: lowestFirm.vergiNo,
          total: lowestFirm.total,
          totalKurus: lowestFirm.totalKurus,
          source: "lowest_bid",
          tiedFirmaIds: lowestFirm.tiedFirmaIds,
        }
      : {
          firmaId: null,
          masterFirmaId: null,
          unvan: "",
          vergiNo: "",
          total: 0,
          totalKurus: 0,
          source: "none",
          tiedFirmaIds: [],
        };

  // 6. Yaklaşık maliyet toplamı (TRY bazında)
  const itemLowestSumRounded = itemLowestSumDec.toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  const itemAverageSumRounded = itemAverageSumDec.toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  const itemMedianSumRounded = itemMedianSumDec.toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

  const overrideLowestDec = toSafePositiveDecimal(lowestBidFirmTotalOverride);
  let computedTotalDec: Decimal;
  if (isLowest) {
    if (overrideLowestDec) {
      computedTotalDec = overrideLowestDec.toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
    } else if (lowestFirm && lowestFirm.total > 0) {
      computedTotalDec = new PricingDecimal(lowestFirm.total).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
    } else {
      computedTotalDec = itemLowestSumRounded;
    }
  } else if (isMedian) {
    computedTotalDec = itemMedianSumRounded;
  } else {
    computedTotalDec = itemAverageSumRounded;
  }

  const storedApproxDec = toSafePositiveDecimal(storedApproximateCost);
  const effectiveTotalDec =
    preferStoredApproximateCost && storedApproxDec
      ? storedApproxDec.toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
      : computedTotalDec;

  return {
    pricingBasis,
    canonicalBasisLabel,
    roundingPolicy,
    items: evaluatedItems,
    firms: evaluatedFirms,
    approximateCost: {
      itemLowestSum: itemLowestSumRounded.toNumber(),
      itemLowestSumKurus: tlToCentsExact(itemLowestSumRounded.toNumber()),
      itemAverageSum: itemAverageSumRounded.toNumber(),
      itemAverageSumKurus: tlToCentsExact(itemAverageSumRounded.toNumber()),
      itemMedianSum: itemMedianSumRounded.toNumber(),
      itemMedianSumKurus: tlToCentsExact(itemMedianSumRounded.toNumber()),
      computedTotal: computedTotalDec.toNumber(),
      computedTotalKurus: tlToCentsExact(computedTotalDec.toNumber()),
      effectiveTotal: effectiveTotalDec.toNumber(),
      effectiveTotalKurus: tlToCentsExact(effectiveTotalDec.toNumber()),
    },
    lowestFirm,
    winner,
    quotingFirmCount: quotingFirms.length,
    validationIssues,
  };
}

/**
 * Seçili hesaplama esasına göre yaklaşık maliyet genel toplamını hesaplar.
 *
 * `evaluateDossierPricing` üzerine delege ederek tüm UI/servis çağrılarının
 * aynı Decimal/Money kurallarını kullanmasını garanti eder.
 */
export function calculateMatrixEstimatedCost(params: {
  items: readonly PricingMatrixItemLike[];
  firms: readonly PricingMatrixFirmLike[];
  bids: Record<string, number>;
  hesaplamaEsasi: unknown;
  lowestBidFirmTotal?: number | null;
  roundingPolicy?: RoundingPolicy;
}): number {
  const { items, firms, bids, hesaplamaEsasi, lowestBidFirmTotal, roundingPolicy } = params;
  const canonicalBasis = normalizePricingBasis(hesaplamaEsasi);
  const isLowest = canonicalBasis === PRICING_BASIS_LOWEST;
  if (isLowest && lowestBidFirmTotal && Number.isFinite(lowestBidFirmTotal) && lowestBidFirmTotal > 0) {
    return roundCurrency(lowestBidFirmTotal);
  }
  const evaluation = evaluateDossierPricing({
    items,
    firms,
    bids,
    hesaplamaEsasi,
    lowestBidFirmTotalOverride: lowestBidFirmTotal,
    roundingPolicy,
  });
  if (isLowest) return evaluation.approximateCost.itemLowestSum;
  if (canonicalBasis === PRICING_BASIS_MEDIAN) return evaluation.approximateCost.itemMedianSum;
  return evaluation.approximateCost.itemAverageSum;
}

/**
 * İki firma kaydının (kazanan firma vs en düşük teklif sahibi vb.) aynı tedarikçiyi
 * temsil edip etmediğini kimlik ve normalize edilmiş unvan üzerinden belirler.
 */
export function isSameProcurementFirm(
  firmA?: PricingMatrixFirmLike | null,
  firmB?: PricingMatrixFirmLike | null,
): boolean {
  if (!firmA || !firmB) return false;
  const idA = firmA.firma_id ?? firmA.master_firma_id ?? firmA.id;
  const idB = firmB.firma_id ?? firmB.master_firma_id ?? firmB.id;
  if (idA && idB && idA === idB) return true;

  const nameA = firmA.unvan?.trim().toLocaleLowerCase("tr-TR");
  const nameB = firmB.unvan?.trim().toLocaleLowerCase("tr-TR");
  return Boolean(nameA && nameB && nameA === nameB);
}

export {
  evaluateWinnerDecision,
  type WinnerDecisionInput,
  type WinnerDecisionReason,
  type WinnerDecisionResult,
  type WinnerSnapshotHint,
} from "./WinnerDecisionEvaluator";
