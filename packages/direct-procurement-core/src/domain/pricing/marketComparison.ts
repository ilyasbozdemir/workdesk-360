import { evaluateDossierPricing } from "./DossierPricingEvaluator";

export interface MarketComparisonFirm {
  id: number;
  firma_id?: number | null;
  teklif_toplami?: number | null;
  [key: string]: any;
}

export interface MarketComparisonItem {
  id: number;
  miktar?: number | null;
  [key: string]: any;
}

export function findActiveWinnerFirm<TFirm extends MarketComparisonFirm>(
  invitedFirms: TFirm[] | undefined | null,
  manualWinnerFirmaId: number | null | undefined,
): TFirm | null {
  if (!manualWinnerFirmaId || !invitedFirms) return null;
  return (
    invitedFirms.find(
      (f) => f.firma_id === manualWinnerFirmaId || f.id === manualWinnerFirmaId,
    ) ?? null
  );
}

/**
 * Merkezi `evaluateDossierPricing` motorunu kullanarak en düşük geçerli toplam teklife sahip
 * firmayı döner (Decimal hassasiyeti, eşitlikte ilk firma önceliği).
 */
export function findLowestBidFirm<
  TFirm extends MarketComparisonFirm,
  TItem extends MarketComparisonItem,
>(
  invitedFirms: TFirm[] | undefined | null,
  items?: TItem[] | null,
  bids?: Record<string, number> | null,
): TFirm | null {
  if (!invitedFirms || invitedFirms.length === 0) return null;
  const evaluation = evaluateDossierPricing({
    items: items ?? [],
    firms: invitedFirms,
    bids: bids ?? {},
  });
  if (!evaluation.lowestFirm) return null;
  return (
    invitedFirms.find((f) => f.id === evaluation.lowestFirm!.firmaId) ?? null
  );
}
