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

export const PRICING_BASIS_ORTALAMA = "Ortalama fiyat esasına göre" as const;
export const PRICING_BASIS_EN_DUSUK = "En Düşük fiyat esasına göre" as const;

export type CanonicalPricingBasis =
  | typeof PRICING_BASIS_ORTALAMA
  | typeof PRICING_BASIS_EN_DUSUK;

export type PricingBasisCode = "ortalama" | "en_dusuk";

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
  /** `Ortalama fiyat esasına göre` (varsayılan) | `En Düşük fiyat esasına göre` */
  hesaplamaEsasi?: unknown;
  /** Dosyada halihazırda kayıtlı yaklaşık maliyet (TL) */
  storedApproximateCost?: number | null;
  /** true ise ve storedApproximateCost > 0 ise effectiveTotal olarak kayıtlı tutarı korur */
  preferStoredApproximateCost?: boolean;
  /** Açıkça seçilmiş kazanan firma ID (temin_firma_id veya master firma_id) */
  manualWinnerFirmaId?: number | null;
  /** Geçersiz/0 miktar geldiğinde kullanılacak varsayılan miktar (varsayılan: 1; sync için 0 geçilebilir) */
  invalidQuantityFallback?: number;
  /** Dışarıdan sağlanmış en düşük firma toplamı (varsa en_dusuk esas kısa devresi için) */
  lowestBidFirmTotalOverride?: number | null;
}

export interface EvaluatedPricingItem {
  kalemId: number;
  miktar: number;
  validBidCount: number;
  lowestUnitPrice: number | null;
  lowestUnitPriceKurus: number | null;
  lowestFirmaId: number | null;
  lowestFirmaAdi: string;
  lowestTiedFirmaIds: number[];
  averageUnitPrice: number | null;
  averageUnitPriceKurus: number | null;
  selectedUnitPrice: number | null;
  selectedUnitPriceKurus: number | null;
  lowestLineTotal: number;
  lowestLineTotalKurus: number;
  averageLineTotal: number;
  averageLineTotalKurus: number;
  selectedLineTotal: number;
  selectedLineTotalKurus: number;
}

export interface EvaluatedPricingFirm {
  firmaId: number;
  masterFirmaId: number | null;
  unvan: string;
  vergiNo: string;
  kazandiMi: boolean;
  calculatedTotal: number;
  calculatedTotalKurus: number;
  storedTotal: number;
  storedTotalKurus: number;
  effectiveTotal: number;
  effectiveTotalKurus: number;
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
  items: EvaluatedPricingItem[];
  firms: EvaluatedPricingFirm[];
  approximateCost: {
    itemLowestSum: number;
    itemLowestSumKurus: number;
    itemAverageSum: number;
    itemAverageSumKurus: number;
    computedTotal: number;
    computedTotalKurus: number;
    effectiveTotal: number;
    effectiveTotalKurus: number;
  };
  lowestFirm: EvaluatedLowestFirm | null;
  winner: EvaluatedWinnerResult;
  quotingFirmCount: number;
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
export function tlToKurusExact(value: number | string | null | undefined): number {
  if (value === null || value === undefined || value === "") return 0;
  const num = typeof value === "number" ? value : Number(String(value).trim());
  if (!Number.isFinite(num)) return 0;
  try {
    return Money.fromDecimal(num, "yariYukari").toKurusNumber();
  } catch {
    return new PricingDecimal(num).mul(100).toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toNumber();
  }
}

/**
 * Kuruş tamsayısını kesin ondalık bölmesiyle TL sayısına çevirir.
 */
export function kurusToTlExact(kurus: number | bigint | null | undefined): number {
  if (kurus === null || kurus === undefined) return 0;
  if (typeof kurus === "bigint") {
    return new PricingDecimal(kurus.toString()).div(100).toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toNumber();
  }
  if (!Number.isFinite(kurus)) return 0;
  return new PricingDecimal(Math.round(kurus)).div(100).toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toNumber();
}

/**
 * Miktar değerini NUMERIC(18,4) hassasiyetinde güvenli biçimde çözer.
 */
export function resolvePricingQuantity(
  rawQty: number | string | null | undefined,
  invalidFallback = 1,
): number {
  if (rawQty === null || rawQty === undefined || rawQty === "") {
    return invalidFallback;
  }
  const num =
    typeof rawQty === "number"
      ? rawQty
      : Number(String(rawQty).trim().replace(",", "."));
  if (!Number.isFinite(num) || num <= 0) {
    return invalidFallback;
  }
  return new PricingDecimal(num).toDecimalPlaces(4, Decimal.ROUND_HALF_UP).toNumber();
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
  if (!val) return PRICING_BASIS_ORTALAMA;
  const str = String(val).trim().toLowerCase();
  if (str.includes("düşük") || str.includes("dusuk")) {
    return PRICING_BASIS_EN_DUSUK;
  }
  return PRICING_BASIS_ORTALAMA;
}

/**
 * Verilen hesaplama esasının "En Düşük Fiyat Esası" olup olmadığını kontrol eder.
 */
export function isLowestPriceBasis(val: unknown): boolean {
  return normalizePricingBasis(val) === PRICING_BASIS_EN_DUSUK;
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
    storedApproximateCost,
    preferStoredApproximateCost = false,
    manualWinnerFirmaId = null,
    invalidQuantityFallback = 1,
    lowestBidFirmTotalOverride = null,
  } = input;

  const canonicalBasisLabel = normalizePricingBasis(hesaplamaEsasi);
  const isLowest = canonicalBasisLabel === PRICING_BASIS_EN_DUSUK;
  const pricingBasis: PricingBasisCode = isLowest ? "en_dusuk" : "ortalama";

  // 1. Firma bazlı toplamları Decimal hassasiyetiyle hesapla
  const firmAccumulators = firms.map((firm) => ({
    firm,
    calcSum: new PricingDecimal(0),
    quotedItemCount: 0,
  }));

  // 2. Kalem bazlı minimum, ortalama ve satır toplamlarını hesapla
  const evaluatedItems: EvaluatedPricingItem[] = [];
  let itemLowestSumDec = new PricingDecimal(0);
  let itemAverageSumDec = new PricingDecimal(0);

  for (const item of items) {
    const miktar = resolvePricingQuantity(item.miktar, invalidQuantityFallback);
    const miktarDec = new PricingDecimal(miktar);

    let minDec: Decimal | null = null;
    let minFirmaId: number | null = null;
    let minFirmaAdi = "";
    let sumDec = new PricingDecimal(0);
    let validBidCount = 0;
    const validEntries: Array<{ firmaId: number; priceDec: Decimal }> = [];

    for (const acc of firmAccumulators) {
      const priceDec = toSafePositiveDecimal(resolveMatrixBidPrice(bids, item.id, acc.firm));
      if (!priceDec) continue;

      validBidCount += 1;
      sumDec = sumDec.plus(priceDec);
      validEntries.push({ firmaId: acc.firm.id, priceDec });

      acc.calcSum = acc.calcSum.plus(priceDec.mul(miktarDec));
      acc.quotedItemCount += 1;

      if (!minDec || priceDec.lt(minDec)) {
        minDec = priceDec;
        minFirmaId = acc.firm.id;
        minFirmaAdi = String(acc.firm.unvan ?? "").trim();
      }
    }

    const lowestTiedFirmaIds =
      minDec && minFirmaId !== null
        ? validEntries
            .filter((e) => e.firmaId !== minFirmaId && e.priceDec.eq(minDec!))
            .map((e) => e.firmaId)
        : [];

    const avgDec =
      validBidCount > 0
        ? sumDec.div(validBidCount).toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
        : null;

    const lowestLineDec = minDec
      ? minDec.mul(miktarDec).toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
      : new PricingDecimal(0);
    const avgLineDec = avgDec
      ? avgDec.mul(miktarDec).toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
      : new PricingDecimal(0);

    const selectedUnitDec = isLowest ? minDec : avgDec;
    const selectedLineDec = isLowest ? lowestLineDec : avgLineDec;

    itemLowestSumDec = itemLowestSumDec.plus(lowestLineDec);
    itemAverageSumDec = itemAverageSumDec.plus(avgLineDec);

    evaluatedItems.push({
      kalemId: item.id,
      miktar,
      validBidCount,
      lowestUnitPrice: minDec ? minDec.toNumber() : null,
      lowestUnitPriceKurus: minDec ? tlToKurusExact(minDec.toNumber()) : null,
      lowestFirmaId: minFirmaId,
      lowestFirmaAdi: minFirmaAdi,
      lowestTiedFirmaIds,
      averageUnitPrice: avgDec ? avgDec.toNumber() : null,
      averageUnitPriceKurus: avgDec ? tlToKurusExact(avgDec.toNumber()) : null,
      selectedUnitPrice: selectedUnitDec ? selectedUnitDec.toNumber() : null,
      selectedUnitPriceKurus: selectedUnitDec ? tlToKurusExact(selectedUnitDec.toNumber()) : null,
      lowestLineTotal: lowestLineDec.toNumber(),
      lowestLineTotalKurus: tlToKurusExact(lowestLineDec.toNumber()),
      averageLineTotal: avgLineDec.toNumber(),
      averageLineTotalKurus: tlToKurusExact(avgLineDec.toNumber()),
      selectedLineTotal: selectedLineDec.toNumber(),
      selectedLineTotalKurus: tlToKurusExact(selectedLineDec.toNumber()),
    });
  }

  // 3. Firma özetlerini derle
  const totalItemCount = items.length;
  const evaluatedFirms: EvaluatedPricingFirm[] = firmAccumulators.map(({ firm, calcSum, quotedItemCount }) => {
    const calculatedDec = calcSum.toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
    const storedDec = resolveStoredFirmTotalDec(firm);
    const effectiveDec = calculatedDec.gt(0) ? calculatedDec : storedDec;
    const isExplicitKazandi =
      firm.teklif_durumu === "Kazandı" ||
      firm.kazandi_mi === true ||
      firm.kazandi_mi === 1;

    return {
      firmaId: firm.id,
      masterFirmaId: firm.firma_id ?? firm.master_firma_id ?? null,
      unvan: String(firm.unvan ?? "").trim(),
      vergiNo: String(firm.vergi_no ?? "").trim(),
      kazandiMi: isExplicitKazandi,
      calculatedTotal: calculatedDec.toNumber(),
      calculatedTotalKurus: tlToKurusExact(calculatedDec.toNumber()),
      storedTotal: storedDec.toNumber(),
      storedTotalKurus: tlToKurusExact(storedDec.toNumber()),
      effectiveTotal: effectiveDec.toNumber(),
      effectiveTotalKurus: tlToKurusExact(effectiveDec.toNumber()),
      quotedItemCount,
      isComplete: totalItemCount > 0 && quotedItemCount === totalItemCount,
    };
  });

  // 4. En düşük teklif veren firma (strict < -> ilk firma kazanır; eşitlikler tiedFirmaIds'de)
  const quotingFirms = evaluatedFirms.filter((f) => f.effectiveTotalKurus > 0);
  let lowestFirmObj: EvaluatedPricingFirm | null = null;
  for (const f of quotingFirms) {
    if (!lowestFirmObj || f.effectiveTotalKurus < lowestFirmObj.effectiveTotalKurus) {
      lowestFirmObj = f;
    }
  }

  const lowestTiedFirmaIds = lowestFirmObj
    ? quotingFirms
        .filter(
          (f) =>
            f.firmaId !== lowestFirmObj!.firmaId &&
            f.effectiveTotalKurus === lowestFirmObj!.effectiveTotalKurus,
        )
        .map((f) => f.firmaId)
    : [];

  const lowestFirm: EvaluatedLowestFirm | null = lowestFirmObj
    ? {
        firmaId: lowestFirmObj.firmaId,
        masterFirmaId: lowestFirmObj.masterFirmaId,
        unvan: lowestFirmObj.unvan,
        vergiNo: lowestFirmObj.vergiNo,
        total: lowestFirmObj.effectiveTotal,
        totalKurus: lowestFirmObj.effectiveTotalKurus,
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
        total: explicitWinner.effectiveTotal,
        totalKurus: explicitWinner.effectiveTotalKurus,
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

  // 6. Yaklaşık maliyet toplamı
  // En Düşük Fiyat Esası: geçerli en düşük firma toplamı varsa doğrudan onu esas alır;
  // aksi halde kalem bazlı en düşük satır toplamlarını toplar.
  // Ortalama Fiyat Esası: kalem bazlı ortalama satır toplamlarını toplar.
  const itemLowestSumRounded = itemLowestSumDec.toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  const itemAverageSumRounded = itemAverageSumDec.toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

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
    items: evaluatedItems,
    firms: evaluatedFirms,
    approximateCost: {
      itemLowestSum: itemLowestSumRounded.toNumber(),
      itemLowestSumKurus: tlToKurusExact(itemLowestSumRounded.toNumber()),
      itemAverageSum: itemAverageSumRounded.toNumber(),
      itemAverageSumKurus: tlToKurusExact(itemAverageSumRounded.toNumber()),
      computedTotal: computedTotalDec.toNumber(),
      computedTotalKurus: tlToKurusExact(computedTotalDec.toNumber()),
      effectiveTotal: effectiveTotalDec.toNumber(),
      effectiveTotalKurus: tlToKurusExact(effectiveTotalDec.toNumber()),
    },
    lowestFirm,
    winner,
    quotingFirmCount: quotingFirms.length,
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
}): number {
  const { items, firms, bids, hesaplamaEsasi, lowestBidFirmTotal } = params;
  const isLowest = isLowestPriceBasis(hesaplamaEsasi);
  if (isLowest && lowestBidFirmTotal && Number.isFinite(lowestBidFirmTotal) && lowestBidFirmTotal > 0) {
    return roundCurrency(lowestBidFirmTotal);
  }
  const evaluation = evaluateDossierPricing({
    items,
    firms,
    bids,
    hesaplamaEsasi,
    lowestBidFirmTotalOverride: lowestBidFirmTotal,
  });
  return isLowest
    ? evaluation.approximateCost.itemLowestSum
    : evaluation.approximateCost.itemAverageSum;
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
