/**
 * Kanonik Kazanan Firma Karar ve Eşitlik Koruma Motoru (P0).
 *
 * UI (React) ve veritabanı (SQLite / IPC) katmanlarından tamamen bağımsızdır.
 * `winnerSyncService.resolveResenWinner` öncelik sırasını koruyarak,
 * tüm katmanların aynı kuruş (TRY) hassasiyeti ve eşitlik politikasıyla karar vermesini sağlar.
 */

import type { EvaluatedPricingFirm, EvaluatedWinnerResult } from "./DossierPricingEvaluator";

export type WinnerDecisionReason =
  | "EXPLICIT"
  | "SNAPSHOT_PROTECTED"
  | "LOWEST_BID"
  | "SINGLE_FIRM"
  | "NONE";

export interface WinnerSnapshotHint {
  firmaId?: number | string | null;
  unvan?: string | null;
}

export interface WinnerDecisionInput {
  /** `evaluateDossierPricing` tarafından üretilen değerlendirilmiş firmalar */
  evaluatedFirms: readonly EvaluatedPricingFirm[];
  /** `DATA_TeminDosyasi.firma_id` (varsa) */
  dosyaFirmaId?: number | null;
  /** Açıkça seçilmiş manuel kazanan ID (varsa) */
  manualWinnerFirmaId?: number | null;
  /** İmzalı/kayıtlı belge snapshot'larından çıkarılan firma ipuçları (güncelden eskiye) */
  snapshotHints?: readonly WinnerSnapshotHint[];
  /** `evaluateDossierPricing().winner` sonucu (isteğe bağlı referans) */
  evaluatedWinner?: EvaluatedWinnerResult;
}

export interface WinnerDecisionResult {
  winner: EvaluatedPricingFirm | null;
  reason: WinnerDecisionReason;
  isResen: boolean;
  /** Eşit teklif veren diğer firma ID'leri (kazanan hariç) */
  tiedFirmaIds: number[];
  hasTie: boolean;
  /** Karşılaştırmanın yürütüldüğü baz tutar (TRY kuruş) */
  comparisonTotalTryKurus: number;
}

function matchesFirmId(firm: EvaluatedPricingFirm, targetId: number): boolean {
  return firm.firmaId === targetId || firm.masterFirmaId === targetId;
}

function normalizeName(value: string | null | undefined): string {
  return String(value ?? "").trim().toLocaleLowerCase("tr-TR");
}

/**
 * Sıralı öncelik kurallarıyla kazanan firmayı belirler ve eşitlik bilgisini ASLA kaybetmez:
 * 1. EXPLICIT: Kullanıcı / dosya tarafından açıkça atanmış kazanan
 * 2. SNAPSHOT_PROTECTED: İmzalı / kaydedilmiş belge snapshot'ında geçen firma
 * 3. LOWEST_BID: Geçerli kur ile TRY kuruş bazında en düşük geçerli toplam teklif
 * 4. SINGLE_FIRM: Dosyada yalnızca tek aktif firma bulunması
 * 5. NONE: Kazanan belirlenemedi
 */
export function evaluateWinnerDecision(
  input: WinnerDecisionInput,
): WinnerDecisionResult {
  const {
    evaluatedFirms,
    dosyaFirmaId = null,
    manualWinnerFirmaId = null,
    snapshotHints = [],
  } = input;

  if (evaluatedFirms.length === 0) {
    return {
      winner: null,
      reason: "NONE",
      isResen: false,
      tiedFirmaIds: [],
      hasTie: false,
      comparisonTotalTryKurus: 0,
    };
  }

  // 1. ÖNCELİK: Açıkça seçilmiş kazanan (EXPLICIT)
  const explicitTargetId = manualWinnerFirmaId ?? dosyaFirmaId;
  let explicitWinner: EvaluatedPricingFirm | null = null;
  if (explicitTargetId !== null && explicitTargetId !== undefined) {
    explicitWinner =
      evaluatedFirms.find((f) => matchesFirmId(f, Number(explicitTargetId))) ?? null;
  }
  if (!explicitWinner) {
    explicitWinner = evaluatedFirms.find((f) => f.kazandiMi) ?? null;
  }
  if (explicitWinner) {
    return {
      winner: explicitWinner,
      reason: "EXPLICIT",
      isResen: false,
      tiedFirmaIds: [],
      hasTie: false,
      comparisonTotalTryKurus: explicitWinner.effectiveTotalTryKurus,
    };
  }

  // 2. ÖNCELİK: Snapshot Koruması (SNAPSHOT_PROTECTED)
  for (const hint of snapshotHints) {
    const rawId =
      hint.firmaId !== null && hint.firmaId !== undefined && hint.firmaId !== ""
        ? Number(hint.firmaId)
        : null;
    const targetName = normalizeName(hint.unvan);

    const matched = evaluatedFirms.find((f) => {
      if (rawId !== null && Number.isFinite(rawId) && matchesFirmId(f, rawId)) {
        return true;
      }
      if (targetName && normalizeName(f.unvan) === targetName) {
        return true;
      }
      return false;
    });

    if (matched) {
      return {
        winner: matched,
        reason: "SNAPSHOT_PROTECTED",
        isResen: true,
        tiedFirmaIds: [],
        hasTie: false,
        comparisonTotalTryKurus: matched.effectiveTotalTryKurus,
      };
    }
  }

  // 3. ÖNCELİK: Geçerli kur ile TRY kuruş bazında en düşük teklif (LOWEST_BID)
  const eligibleWithBids = evaluatedFirms.filter(
    (f) => f.hasValidExchangeRate && f.effectiveTotalTryKurus > 0,
  );
  if (eligibleWithBids.length > 0) {
    let lowest = eligibleWithBids[0]!;
    for (const f of eligibleWithBids) {
      if (f.effectiveTotalTryKurus < lowest.effectiveTotalTryKurus) {
        lowest = f;
      }
    }
    const tiedFirmaIds = eligibleWithBids
      .filter(
        (f) =>
          f.firmaId !== lowest.firmaId &&
          f.effectiveTotalTryKurus === lowest.effectiveTotalTryKurus,
      )
      .map((f) => f.firmaId);

    return {
      winner: lowest,
      reason: "LOWEST_BID",
      isResen: true,
      tiedFirmaIds,
      hasTie: tiedFirmaIds.length > 0,
      comparisonTotalTryKurus: lowest.effectiveTotalTryKurus,
    };
  }

  // 4. ÖNCELİK: Tek istekli firma (SINGLE_FIRM)
  if (evaluatedFirms.length === 1) {
    const single = evaluatedFirms[0]!;
    return {
      winner: single,
      reason: "SINGLE_FIRM",
      isResen: true,
      tiedFirmaIds: [],
      hasTie: false,
      comparisonTotalTryKurus: single.effectiveTotalTryKurus,
    };
  }

  return {
    winner: null,
    reason: "NONE",
    isResen: false,
    tiedFirmaIds: [],
    hasTie: false,
    comparisonTotalTryKurus: 0,
  };
}
