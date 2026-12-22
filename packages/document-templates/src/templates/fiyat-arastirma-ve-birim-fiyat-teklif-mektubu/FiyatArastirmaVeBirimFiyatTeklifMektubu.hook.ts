import { useMemo } from "react";
import { useTemplateEdit } from "../../document/TemplateEditContext";
import { numberToWords } from "../../document/sayiyiYaziyaCevir";
import { enrichCommissionMembersFromPersonel } from "../../services/commissionResolver";
import { FiyatArastirmaMektubuType } from "./FiyatArastirmaVeBirimFiyatTeklifMektubu.schema";

export interface UseFiyatArastirmaMektubuResult {
  items: any[];
  tableFontSize: string;
  komisyon: any[];
  mainHeaderTitle: string;
  displayGunSayisi: string | undefined;
  displayGunSayisiYazi: string | undefined;
  displayTeklifGecerlilikTarihi: string;
  firstPageLimit: number | undefined;
  isMultiPage: boolean;
  page1Items: any[];
  page2Items: any[];
}

function parseFlexibleDate(dStr?: unknown): Date | null {
  if (!dStr) return null;
  const clean = String(dStr).trim();
  if (/^\d{2}[./]\d{2}[./]\d{4}/.test(clean)) {
    const p = clean.split(/[T ]/)[0].split(/[./]/);
    return new Date(Number(p[2]), Number(p[1]) - 1, Number(p[0]));
  }
  if (/^\d{4}-\d{2}-\d{2}/.test(clean)) {
    const p = clean.split(/[T ]/)[0].split("-");
    return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
  }
  const dt = new Date(clean);
  return isNaN(dt.getTime()) ? null : dt;
}

export function useFiyatArastirmaMektubu(
  data: Partial<FiyatArastirmaMektubuType> & Record<string, any> = {},
): UseFiyatArastirmaMektubuResult {
  const editContext = useTemplateEdit();
  const contextPersonelListesi = editContext?.personelListesi;

  return useMemo(() => {
    const raw = data || {};
    const items = Array.isArray(raw.ihtiyacKalemleri) ? raw.ihtiyacKalemleri : [];
    const tableFontSize = raw.tableFontSize || "9.5pt";

    const personelPool =
      Array.isArray(raw.personelListesi) && raw.personelListesi.length > 0
        ? raw.personelListesi
        : Array.isArray(contextPersonelListesi)
          ? contextPersonelListesi
          : [];

    const komisyonRaw =
      Array.isArray(raw.komisyonUyeleri) && raw.komisyonUyeleri.length > 0
        ? raw.komisyonUyeleri
        : Array.isArray(raw.komisyon) && raw.komisyon.length > 0
          ? raw.komisyon
          : Array.isArray(raw.fiyatKomisyonu) && raw.fiyatKomisyonu.length > 0
            ? raw.fiyatKomisyonu
            : Array.isArray(raw.fiyatArastirmaGorevlileri) &&
                raw.fiyatArastirmaGorevlileri.length > 0
              ? raw.fiyatArastirmaGorevlileri
              : Array.isArray(raw.gorevlendirilenler) && raw.gorevlendirilenler.length > 0
                ? raw.gorevlendirilenler
                : Array.isArray(raw.gorevliler) && raw.gorevliler.length > 0
                  ? raw.gorevliler
                  : Array.isArray(raw.dagitimListesi) && raw.dagitimListesi.length > 0
                    ? raw.dagitimListesi
                    : [];

    const enrichedCommission = enrichCommissionMembersFromPersonel(
      komisyonRaw,
      personelPool,
    );

    const seenNames = new Set<string>();
    const komisyon = enrichedCommission.filter((uye: any) => {
      if (!uye || typeof uye !== "object") return false;
      const nameKey = String(uye.adSoyad || uye.ad_soyad || "").trim().toLowerCase();
      if (!nameKey) return true;
      if (seenNames.has(nameKey)) return false;
      seenNames.add(nameKey);
      return true;
    });

    const mainHeaderTitle =
      raw.sunulacakMakam ||
      raw.sunulacakMakamAdi ||
      (Array.isArray(raw.antetSatirlari) && raw.antetSatirlari.length > 0
        ? raw.antetSatirlari
            .filter(
              (s: string) =>
                s && !s.toUpperCase().includes("T.C.") && !s.toUpperCase().includes("T.C"),
            )
            .join(" ") || raw.antetSatirlari.join(" ")
        : "") ||
      raw.kurumAdi ||
      raw.idareAdi ||
      "";

    const startDateStr =
      raw.dosyaTarihi || raw.dosya_acilis_tarihi || raw.tarih || raw.teminTarihi;
    const endDateStr =
      raw.sonTeklifTarihi ||
      raw.son_teklif_verme_tarihi ||
      raw.teklifSonTarihi ||
      raw.bitisTarihi ||
      raw.sonTarih ||
      raw.teklifGecerlilikTarihi;

    let displayGunSayisi: string | undefined;
    const start = parseFlexibleDate(startDateStr);
    const end = parseFlexibleDate(endDateStr);
    if (start && end) {
      const startDay = new Date(
        start.getFullYear(),
        start.getMonth(),
        start.getDate(),
      ).getTime();
      const endDay = new Date(
        end.getFullYear(),
        end.getMonth(),
        end.getDate(),
      ).getTime();
      const diffDays = Math.round((endDay - startDay) / (1000 * 60 * 60 * 24));
      if (diffDays >= 0) {
        displayGunSayisi = String(diffDays === 0 ? 1 : diffDays);
      }
    }

    // Tarih farkı hesaplanamadıysa mevcut manuel değer varsa fallback olarak kullan
    if (!displayGunSayisi) {
      const rawGunSayisi = raw.gunSayisi || raw.teslimGun || raw.teslimGunu;
      if (
        rawGunSayisi !== undefined &&
        rawGunSayisi !== null &&
        String(rawGunSayisi).trim() !== ""
      ) {
        displayGunSayisi = String(rawGunSayisi);
      }
    }

    let displayGunSayisiYazi: string | undefined;
    if (displayGunSayisi) {
      const num = parseInt(String(displayGunSayisi), 10);
      if (!isNaN(num) && num > 0) {
        displayGunSayisiYazi = numberToWords(num).toLocaleLowerCase("tr-TR");
      }
    }
    if (!displayGunSayisiYazi && raw.gunSayisiYazi) {
      displayGunSayisiYazi = raw.gunSayisiYazi;
    }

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
      displayTeklifGecerlilikTarihi = "……/……/20……";
    }

    const firstPageLimit = raw.firstPageLimit ? Number(raw.firstPageLimit) : undefined;
    const isMultiPage = Boolean(firstPageLimit && items.length > firstPageLimit);
    const page1Items = isMultiPage && firstPageLimit ? items.slice(0, firstPageLimit) : items;
    const page2Items = isMultiPage && firstPageLimit ? items.slice(firstPageLimit) : [];

    return {
      items,
      tableFontSize,
      komisyon,
      mainHeaderTitle,
      displayGunSayisi,
      displayGunSayisiYazi,
      displayTeklifGecerlilikTarihi: String(displayTeklifGecerlilikTarihi),
      firstPageLimit,
      isMultiPage,
      page1Items,
      page2Items,
    };
  }, [data, contextPersonelListesi]);
}
