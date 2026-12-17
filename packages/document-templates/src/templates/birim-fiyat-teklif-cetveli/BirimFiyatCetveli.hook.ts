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

function parseDateAndTime(
  rawDate: unknown,
  rawTime: unknown,
): { dateStr: string; timeStr: string } {
  let dateStr = "";
  let timeStr = typeof rawTime === "string" ? rawTime.trim() : "";

  if (rawDate !== undefined && rawDate !== null) {
    const clean = String(rawDate).trim();
    if (clean) {
      if (/^\d{4}-\d{2}-\d{2}/.test(clean)) {
        const parts = clean.split(/[T ]/);
        const dParts = parts[0].split("-");
        dateStr = `${dParts[2]}/${dParts[1]}/${dParts[0]}`;
        if (!timeStr && parts[1] && !parts[1].startsWith("00:00")) {
          timeStr = parts[1].substring(0, 5);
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

