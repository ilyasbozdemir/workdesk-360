/**
 * Piyasa Fiyat Araştırması & Yaklaşık Maliyet Saf Değerlendirme Kuralları.
 *
 * UI (React) ve veritabanı (Electron IPC / SQLite) katmanlarından tamamen bağımsızdır.
 * Hem backend kullanım senaryoları hem de frontend UI hook'ları tarafından tek gerçeklik kaynağı
 * olarak tüketilir.
 */

export const PRICING_BASIS_ORTALAMA = "Ortalama fiyat esasına göre" as const;
export const PRICING_BASIS_EN_DUSUK = "En Düşük fiyat esasına göre" as const;

export type CanonicalPricingBasis =
  | typeof PRICING_BASIS_ORTALAMA
  | typeof PRICING_BASIS_EN_DUSUK;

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
  teklif_toplami?: number | null;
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

function roundToTwoDecimals(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Verilen hesaplama esası değerini kanonik Doğrudan Temin formatına normalize eder.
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
  firm: Pick<PricingMatrixFirmLike, "id" | "firma_id">,
): number {
  const raw =
    bids[`${kalemId}_${firm.id}`] ??
    (firm.firma_id ? bids[`${kalemId}_${firm.firma_id}`] : undefined) ??
    0;
  const num = Number(raw);
  return Number.isFinite(num) ? num : 0;
}

/**
 * Teklif verilen kalem için geçerli (> 0) en düşük birim fiyatı ve firma kimliğini döner.
 */
export function getLowestMatrixBidInfo(
  firms: readonly PricingMatrixFirmLike[],
  bids: Record<string, number>,
  kalemId: number,
): MatrixLowestBidInfo {
  let minPrice = Infinity;
  let minFirmaId: number | null = null;

  for (const firm of firms) {
    const price = resolveMatrixBidPrice(bids, kalemId, firm);
    if (price > 0 && price < minPrice) {
      minPrice = price;
      minFirmaId = firm.id;
    }
  }

  return {
    price: minPrice === Infinity ? 0 : minPrice,
    firmaId: minFirmaId,
  };
}

/**
 * Teklif verilen kalem için geçerli (> 0) birim fiyatların aritmetik ortalamasını döner.
 */
export function getAverageMatrixBid(
  firms: readonly PricingMatrixFirmLike[],
  bids: Record<string, number>,
  kalemId: number,
): number {
  let sum = 0;
  let count = 0;

  for (const firm of firms) {
    const price = resolveMatrixBidPrice(bids, kalemId, firm);
    if (price > 0) {
      sum += price;
      count++;
    }
  }

  if (count === 0) return 0;
  return roundToTwoDecimals(sum / count);
}

/**
 * Geçerli teklif toplamı (> 0) bulunan firmalar arasında en düşük toplam teklifi veren firmayı bulur.
 */
export function findLowestTotalMatrixFirm<T extends PricingMatrixFirmLike>(
  firms: readonly T[],
): LowestTotalFirmResult<T> {
  let minTotal = Infinity;
  let bestFirm: T | null = null;

  for (const firm of firms) {
    const total = Number(firm.teklif_toplami);
    if (Number.isFinite(total) && total > 0 && total < minTotal) {
      minTotal = total;
      bestFirm = firm;
    }
  }

  return {
    firm: bestFirm,
    firmaId: bestFirm ? bestFirm.id : null,
    total: minTotal === Infinity ? null : roundToTwoDecimals(minTotal),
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
      (Number(f.teklif_toplami) || 0) > 0 ||
      (Number(f.kalem_sayisi) || 0) > 0 ||
      (Number(f.kalem_teklif_sayisi) || 0) > 0,
  );
}

/**
 * Seçili hesaplama esasına göre yaklaşık maliyet genel toplamını hesaplar.
 *
 * En Düşük Fiyat Esasında geçerli en düşük firma toplamı varsa doğrudan onu esas alır;
 * aksi halde kalem bazında en düşük veya ortalama birim fiyatı miktarla çarpar.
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

  if (isLowest && lowestBidFirmTotal && lowestBidFirmTotal > 0) {
    return roundToTwoDecimals(lowestBidFirmTotal);
  }

  let total = 0;
  for (const item of items) {
    const unitPrice = isLowest
      ? getLowestMatrixBidInfo(firms, bids, item.id).price
      : getAverageMatrixBid(firms, bids, item.id);
    const rawQty = Number(item.miktar);
    const qty = Number.isFinite(rawQty) && rawQty > 0 ? rawQty : 1;
    total += qty * unitPrice;
  }

  return roundToTwoDecimals(total);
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
