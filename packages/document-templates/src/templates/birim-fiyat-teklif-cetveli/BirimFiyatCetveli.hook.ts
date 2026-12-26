import { useMemo } from "react";
import { BirimFiyatCetveliType } from "./BirimFiyatCetveli.schema";

export interface UseBirimFiyatCetveliResult {
  items: any[];
  tableFontSize: string;
  resolvedDate: string;
  resolvedTime: string;
  firstPageLimit: number | null;
  isMultiPage: boolean;
  page1Items: any[];
  page2Items: any[];
  formatMoney: (val: unknown) => string;
}

function extractTimeFromValue(raw: unknown): string {
  if (raw === undefined || raw === null) return "";
  const clean = String(raw).trim();
  if (!clean) return "";

  // Doğrudan saat formatı: "10:00" veya "10:00:00"
  if (/^\d{1,2}:\d{2}(:\d{2})?$/.test(clean)) {
    const [h, m] = clean.split(":");
    return `${h.padStart(2, "0")}:${m}`;
  }

  // Tarih + saat formatı: "2025-10-22T10:00", "2025-10-22 10:00:00", "22.10.2025 10:00"
  const match = clean.match(/[T ]\s*(\d{1,2}:\d{2})/);
  if (match) {
    const [h, m] = match[1].split(":");
    const normalized = `${h.padStart(2, "0")}:${m}`;
    return normalized === "00:00" ? "" : normalized;
  }

  return "";
}

function parseDateAndTime(
  rawDate: unknown,
  rawTime: unknown,
): { dateStr: string; timeStr: string } {
  let dateStr = "";
  let timeStr = extractTimeFromValue(rawTime);

  if (rawDate !== undefined && rawDate !== null) {
    const clean = String(rawDate).trim();
    if (clean) {
      if (/^\d{4}-\d{2}-\d{2}/.test(clean)) {
        const parts = clean.split(/[T ]/);
        const dParts = parts[0].split("-");
        dateStr = `${dParts[2]}/${dParts[1]}/${dParts[0]}`;
        if (!timeStr) {
          timeStr = extractTimeFromValue(clean);
        }
      } else if (/^\d{2}[./]\d{2}[./]\d{4}/.test(clean)) {
        const parts = clean.split(/[T ]/);
        dateStr = parts[0];
        if (!timeStr) {
          timeStr = extractTimeFromValue(clean);
        }
      } else {
        dateStr = clean;
      }
    }
  }

  return { dateStr, timeStr };
}

function formatMoney(val: unknown): string {
  if (val === undefined || val === null || val === "") return "";
  const num = Number(val);
  if (!Number.isFinite(num) || num <= 0) return "";
  return `${num.toLocaleString("tr-TR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} TL`;
}

export function useBirimFiyatCetveli(
  data: Partial<BirimFiyatCetveliType> & Record<string, any> = {},
): UseBirimFiyatCetveliResult {
  return useMemo(() => {
    const raw = data || {};
    const items = Array.isArray(raw.ihtiyacKalemleri) ? raw.ihtiyacKalemleri : [];
    const tableFontSize = raw.tableFontSize || "9.5pt";

    const { dateStr: resolvedDate, timeStr: resolvedTime } = parseDateAndTime(
      raw.sonTeklifVermeTarihi ||
        raw.sonTeklifTarihi ||
        raw.son_teklif_verme_tarihi ||
        raw.teklifSonTarihi ||
        raw.teklifGecerlilikTarihi,
      raw.sonTeklifVermeSaati || raw.teklifSaati,
    );

    console.log("[BirimFiyatCetveli] sonTeklif debug:", {
      raw: {
        son_teklif_verme_tarihi: raw.son_teklif_verme_tarihi,
        sonTeklifVermeTarihi: raw.sonTeklifVermeTarihi,
        sonTeklifVermeSaati: raw.sonTeklifVermeSaati,
        sonTeklifTarihi: raw.sonTeklifTarihi,
        teklifSaati: raw.teklifSaati,
      },
      resolvedDate,
      resolvedTime,
    });

    const firstPageLimit = raw.firstPageLimit ? Number(raw.firstPageLimit) : null;
    const isMultiPage = firstPageLimit !== null && items.length > firstPageLimit;
    const page1Items = isMultiPage ? items.slice(0, firstPageLimit!) : items;
    const page2Items = isMultiPage ? items.slice(firstPageLimit!) : [];

    return {
      items,
      tableFontSize,
      resolvedDate,
      resolvedTime,
      firstPageLimit,
      isMultiPage,
      page1Items,
      page2Items,
      formatMoney,
    };
  }, [data]);
}

