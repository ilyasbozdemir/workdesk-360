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

export function findLowestBidFirm<
  TFirm extends MarketComparisonFirm,
  TItem extends MarketComparisonItem,
>(
  invitedFirms: TFirm[] | undefined | null,
  items?: TItem[] | null,
  bids?: Record<string, number> | null,
): TFirm | null {
  if (!invitedFirms || invitedFirms.length === 0) return null;
  let minTotal = Infinity;
  let minFirm: TFirm | null = null;

  for (const f of invitedFirms) {
    let calculatedTotal = 0;
    if (items && bids) {
      for (const item of items) {
        const p =
          bids[`${item.id}_${f.id}`] ??
          (f.firma_id ? bids[`${item.id}_${f.firma_id}`] : undefined) ??
          0;
        if (p > 0) {
          calculatedTotal += p * (Number(item.miktar) > 0 ? Number(item.miktar) : 1);
        }
      }
    }
    const effectiveTotal = calculatedTotal > 0 ? calculatedTotal : Number(f.teklif_toplami) || 0;
    if (effectiveTotal > 0 && effectiveTotal < minTotal) {
      minTotal = effectiveTotal;
      minFirm = f;
    }
  }

  return minFirm;
}
