export type EvrakBelgeTuru = "E" | "Z";

export interface GenerateOnayEvrakSayisiParams {
  belgeTuru?: string | null;
  detsisNo?: string | null;
  alimTuru?: string | null;
  activeYear?: number;
  existingEvrakSayilariForYear?: Array<string | null | undefined>;
  currentDosyaEvrakSayisi?: string | null;
}

const VALID_ONAY_EVRAK_REGEX = /^(?:[EZ]-)?\d+-\d+\.\d+-\d{4}\/\d+$/i;

export function stripZEvrakPrefix(raw?: string | null): string {
  return String(raw || "").trim().replace(/^Z-/i, "");
}

export function resolveBelgeTuru(raw?: string | null): EvrakBelgeTuru {
  const normalized = String(raw || "Z").trim().toUpperCase();
  return normalized === "E" ? "E" : "Z";
}

export function resolveSdpKodu(alimTuru?: string | null): string {
  const lower = String(alimTuru || "mal").toLocaleLowerCase("tr-TR");
  if (lower.includes("yapım") || lower.includes("yapim")) {
    return "934.03";
  }
  if (
    lower.includes("hizmet") ||
    lower.includes("danışman") ||
    lower.includes("danisman")
  ) {
    return "934.02";
  }
  return "934.01";
}

export function extractMaxSiraNoForYear(
  existingValues: Array<string | null | undefined>,
  year: number,
): number {
  const yearPattern = new RegExp(`-${year}\\/(\\d+)\\b`);
  let maxSeq = 0;

  for (const val of existingValues) {
    if (!val) continue;
    const str = String(val).trim();
    const match = str.match(yearPattern);
    if (match) {
      const seq = parseInt(match[1], 10);
      if (!Number.isNaN(seq) && seq > maxSeq) {
        maxSeq = seq;
      }
    }
  }

  return maxSeq;
}

/**
 * Onay Belgesi için otomatik Sayı / İşlem No üretir.
 * Varsayılan format (Z- öneki olmadan): [DETSIS_NO]-[SDP_KODU]-[YIL]/[SIRA_NO]
 * Örnek: 56383307-934.01-2026/1 (açıkça E seçilirse E- öneki korunur)
 */
export function generateOnayEvrakSayisi(
  params: GenerateOnayEvrakSayisiParams,
): string {
  const existing = String(params.currentDosyaEvrakSayisi || "").trim();
  if (existing && VALID_ONAY_EVRAK_REGEX.test(existing)) {
    return stripZEvrakPrefix(existing);
  }

  const belgeTuru = resolveBelgeTuru(params.belgeTuru);
  const rawDetsis = String(params.detsisNo || "").trim();
  const detsisNo =
    rawDetsis && rawDetsis !== "-" && rawDetsis !== "00000000"
      ? rawDetsis
      : "56383307";
  const sdpKodu = resolveSdpKodu(params.alimTuru);
  const year = params.activeYear ?? new Date().getFullYear();
  const maxSeq = extractMaxSiraNoForYear(
    params.existingEvrakSayilariForYear ?? [],
    year,
  );
  const nextSeq = maxSeq + 1;

  const baseNumber = `${detsisNo}-${sdpKodu}-${year}/${nextSeq}`;
  return belgeTuru === "E" ? `E-${baseNumber}` : baseNumber;
}
