import { useMemo } from "react";
import { BirimFiyatTeklifMektubuType } from "./BirimFiyatTeklifCetveli.schema";

export interface UseBirimFiyatTeklifCetveliResult {
  items: any[];
  tableFontSize: string;
  displayTeklifGecerlilikTarihi: string;
  firstPageLimit: number | undefined;
  isMultiPage: boolean;
  page1Items: any[];
  page2Items: any[];
}

export function useBirimFiyatTeklifCetveli(
  data: Partial<BirimFiyatTeklifMektubuType> & Record<string, any> = {},
): UseBirimFiyatTeklifCetveliResult {
  return useMemo(() => {
    const raw = data || {};
    const items = Array.isArray(raw.ihtiyacKalemleri) ? raw.ihtiyacKalemleri : [];
    const tableFontSize = raw.tableFontSize || "9pt";

    let displayTeklifGecerlilikTarihi: unknown =
      raw.teklifGecerlilikTarihi ||
      raw.sonTeklifTarihi ||
      raw.son_teklif_verme_tarihi ||
      raw.teklifSonTarihi ||
      raw.bitisTarihi ||
      raw.sonTarih;

    if (displayTeklifGecerlilikTarihi) {
      const clean = String(displayTeklifGecerlilikTarihi).trim();
      if (/^\d{4}-\d{2}-\d{2}/.test(clean)) {
        const parts = clean.split(/[T ]/);
        const dParts = parts[0].split("-");
        const datePart = `${dParts[2]}.${dParts[1]}.${dParts[0]}`;
        const timePart =
          parts[1] && parts[1] !== "00:00:00" ? ` ${parts[1].substring(0, 5)}` : "";
        displayTeklifGecerlilikTarihi = `${datePart}${timePart}`;
      } else {
        displayTeklifGecerlilikTarihi = clean;
      }
    } else {
      displayTeklifGecerlilikTarihi = "……/……/20…";
    }

    const firstPageLimit = raw.firstPageLimit ? Number(raw.firstPageLimit) : undefined;
    const isMultiPage = Boolean(firstPageLimit && items.length > firstPageLimit);
    const page1Items = isMultiPage && firstPageLimit ? items.slice(0, firstPageLimit) : items;
    const page2Items = isMultiPage && firstPageLimit ? items.slice(firstPageLimit) : [];

    return {
      items,
      tableFontSize,
      displayTeklifGecerlilikTarihi: String(displayTeklifGecerlilikTarihi),
      firstPageLimit,
      isMultiPage,
      page1Items,
      page2Items,
    };
  }, [data]);
}

export const useBirimFiyatTeklifMektubu = useBirimFiyatTeklifCetveli;

