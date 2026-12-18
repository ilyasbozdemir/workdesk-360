import {
  evaluateDossierPricing,
  isLowestPriceBasis,
  normalizePricingBasis,
  roundCurrency,
  type PricingMatrixFirmLike,
  type PricingMatrixItemLike,
} from "@temin360/direct-procurement-core";
import { formatMoney } from "../utils/textHelpers";

export interface QuoteMatrixFirm {
  id?: number | string;
  unvan?: string;
  firma_unvan?: string;
  firmaAdi?: string;
  firma_adi?: string;
  ad?: string;
  name?: string;
  title?: string;
  [key: string]: any;
}

export interface QuoteMatrixItem {
  siraNo: number;
  malzemeAdi: string;
  ozelligi: string;
  birimi: string;
  miktar: string | number;
  firmOffers: string[];
  enUygunFirmaAdi: string;
  enDusukFiyat: string;
  toplamBedel: string;
  [key: string]: any;
}

export interface QuoteMatrixResult {
  displayFirmalar: QuoteMatrixFirm[];
  processedKalemler: QuoteMatrixItem[];
  displayFirmaToplamlari: Array<{ toplam: string }>;
  formattedGenelToplam: string;
  hesaplamaEsasiText: string;
}

export function getQuoteFirmTitle(f: any, idx: number): string {
  return (
    f?.unvan ||
    f?.firma_unvan ||
    f?.firmaAdi ||
    f?.firma_adi ||
    f?.istekliUnvani ||
    f?.istekli_unvani ||
    f?.ad ||
    f?.name ||
    f?.title ||
    `Firma ${idx + 1}`
  );
}

function normalizeComparableFirmId(val: unknown): string | null {
  if (val === undefined || val === null) return null;
  const trimmed = String(val).trim();
  if (
    !trimmed ||
    trimmed === "0" ||
    trimmed === "null" ||
    trimmed === "undefined"
  ) {
    return null;
  }
  return trimmed;
}

/**
 * Türkçe ("1.250,50") veya ham sayısal ("1250.50", 1250) tutarı sayıya çevirir.
 */
export function parseQuoteNumeric(val: unknown): number | null {
  if (val === undefined || val === null || val === "" || val === "-") {
    return null;
  }
  if (typeof val === "number") {
    return Number.isNaN(val) ? null : val;
  }
  const str = String(val).trim();
  if (!str || str === "-") return null;
  const cleaned = str.replace(/[^0-9.,-]/g, "");
  if (!cleaned) return null;
  const normalized = cleaned.includes(",")
    ? cleaned.replace(/\./g, "").replace(",", ".")
    : cleaned;
  const num = parseFloat(normalized);
  return Number.isNaN(num) ? null : num;
}

function extractOfferPrice(offer: any): unknown {
  if (!offer || typeof offer !== "object") return undefined;
  if (
    offer.birimFiyat !== undefined &&
    offer.birimFiyat !== "-" &&
    offer.birimFiyat !== ""
  ) {
    return offer.birimFiyat;
  }
  if (offer.fiyat !== undefined && offer.fiyat !== "-" && offer.fiyat !== "") {
    return offer.fiyat;
  }
  return offer.birim_fiyat;
}

export function extractQuoteFirms(
  raw: Record<string, any> = {},
  rawKalemler: any[] = [],
): QuoteMatrixFirm[] {
  const candidates = [
    raw.firmalar,
    raw.invitedFirms,
    raw.fileFirms,
    raw.istekliler,
    raw.firmaListesi,
  ];
  for (const list of candidates) {
    if (Array.isArray(list) && list.length > 0) {
      return list;
    }
  }
  if (
    Array.isArray(raw.calculatedTeklifler) &&
    raw.calculatedTeklifler.length > 0
  ) {
    return raw.calculatedTeklifler.map((t: any, i: number) => ({
      ...t,
      unvan:
        t?.istekliUnvani ||
        t?.istekli_unvani ||
        t?.unvan ||
        t?.firmaUnvan ||
        `Firma ${i + 1}`,
    }));
  }
  if (rawKalemler.length > 0) {
    const firstOffers =
      rawKalemler[0]?.firmaTeklifleriDetay ||
      rawKalemler[0]?.firmaTeklifleri ||
      rawKalemler[0]?.teklifler ||
      rawKalemler[0]?.bids ||
      [];
    if (Array.isArray(firstOffers) && firstOffers.length > 0) {
      return firstOffers.map((tf: any, i: number) => ({
        id: tf.firmaId || tf.id,
        unvan:
          tf.firmaUnvan ||
          tf.unvan ||
          tf.firmaAdi ||
          tf.istekliUnvani ||
          tf.istekli_unvani ||
          `Firma ${i + 1}`,
      }));
    }
  }
  return [];
}

export function resolveHesaplamaEsasiText(raw: Record<string, any> = {}): string {
  if (raw.hesaplamaEsasiText) return String(raw.hesaplamaEsasiText);
  const rawEsas =
    raw.hesaplamaEsasi ||
    raw.hesaplama_esasi ||
    raw.yaklasikMaliyetEsasi ||
    raw.yaklasik_maliyet_hesaplamasi;
  if (!rawEsas) {
    return "en düşük fiyatlar";
  }
  return isLowestPriceBasis(rawEsas)
    ? "en düşük fiyatlar"
    : "birim fiyatların ortalaması";
}

/**
 * Piyasa Fiyat Araştırması Tutanağı ve Yaklaşık Maliyet Cetveli için
 * ortak firma eşleştirme, en düşük/ortalama teklif, satır bedeli, firma toplamları
 * ve genel toplam motoru (P2.3: @temin360/direct-procurement-core `evaluateDossierPricing` tabanlı).
 */
export function calculateQuoteMatrix(
  raw: Record<string, any> = {},
  options?: { preserveItemSiraNo?: boolean },
): QuoteMatrixResult {
  const rawKalemler: any[] =
    (Array.isArray(raw.ihtiyacKalemleri) &&
      raw.ihtiyacKalemleri.length > 0 &&
      raw.ihtiyacKalemleri) ||
    (Array.isArray(raw.kalemler) && raw.kalemler.length > 0 && raw.kalemler) ||
    (Array.isArray(raw.items) && raw.items.length > 0 && raw.items) ||
    (Array.isArray(raw.malzemeler) &&
      raw.malzemeler.length > 0 &&
      raw.malzemeler) ||
    (Array.isArray(raw.fiyatKalemleri) &&
      raw.fiyatKalemleri.length > 0 &&
      raw.fiyatKalemleri) ||
    [];

  const displayFirmalar = extractQuoteFirms(raw, rawKalemler);
  const preserveItemSiraNo = options?.preserveItemSiraNo ?? false;
  const rawEsas =
    raw.hesaplamaEsasi ||
    raw.hesaplama_esasi ||
    raw.yaklasikMaliyetEsasi ||
    raw.yaklasik_maliyet_hesaplamasi;
  const canonicalBasis = rawEsas ? normalizePricingBasis(rawEsas) : "en_dusuk";

  // Merkezi Domain motoru için girdi matrisini kur (sentetik indeks ID'leri ile çakışmasız)
  const syntheticFirms: PricingMatrixFirmLike[] = displayFirmalar.map((firm, fIdx) => ({
    id: fIdx + 1,
    unvan: getQuoteFirmTitle(firm, fIdx),
    teklif_toplami: parseQuoteNumeric(firm?.teklifToplami ?? firm?.teklif_toplami) ?? 0,
  }));

  const syntheticItems: PricingMatrixItemLike[] = [];
  const bidMatrix: Record<string, number> = {};
  const itemFirmOffersFormatted: string[][] = [];

  rawKalemler.forEach((kalem: any, idx: number) => {
    const syntheticItemId = idx + 1;
    const miktar = kalem.miktar ?? kalem.adet ?? "";
    const miktarNum = parseQuoteNumeric(miktar) || 1;
    syntheticItems.push({ id: syntheticItemId, miktar: miktarNum });

    const offersList: any[] =
      kalem.firmaTeklifleriDetay ||
      kalem.firmaTeklifleri ||
      kalem.teklifler ||
      kalem.bids ||
      [];

    if (displayFirmalar.length > 0) {
      const formattedOffers = displayFirmalar.map((firm: any, fIdx: number) => {
        const normFirmId = normalizeComparableFirmId(
          firm?.id ?? firm?.temin_firma_id ?? firm?.firma_id,
        );
        const firmTitle = getQuoteFirmTitle(firm, fIdx);
        let priceVal: any = undefined;

        if (Array.isArray(offersList) && offersList.length > 0) {
          if (normFirmId !== null) {
            const match = offersList.find(
              (t: any) =>
                normalizeComparableFirmId(t.firmaId) === normFirmId ||
                normalizeComparableFirmId(t.temin_firma_id) === normFirmId ||
                normalizeComparableFirmId(t.firma_id) === normFirmId ||
                normalizeComparableFirmId(t.id) === normFirmId,
            );
            if (match) priceVal = extractOfferPrice(match);
          }

          if (priceVal === undefined && firmTitle) {
            const normalizedTitle = String(firmTitle).trim().toLowerCase();
            const match = offersList.find((t: any) => {
              const tTitle =
                t.firmaUnvan ||
                t.unvan ||
                t.firma_unvan ||
                t.firmaAdi ||
                t.firma_adi ||
                t.istekliUnvani ||
                t.istekli_unvani;
              return (
                tTitle && String(tTitle).trim().toLowerCase() === normalizedTitle
              );
            });
            if (match) priceVal = extractOfferPrice(match);
          }

          if (priceVal === undefined && offersList[fIdx]) {
            priceVal = extractOfferPrice(offersList[fIdx]);
          }
        }

        const numPrice = parseQuoteNumeric(priceVal);
        if (numPrice !== null && numPrice > 0) {
          bidMatrix[`${syntheticItemId}_${fIdx + 1}`] = numPrice;
          return formatMoney(numPrice);
        }
        return "-";
      });
      itemFirmOffersFormatted.push(formattedOffers);
    } else {
      // displayFirmalar boşsa ham offersList içinden sentetik firmalarla teklifleri değerlendir
      if (Array.isArray(offersList)) {
        offersList.forEach((tf: any, fIdx: number) => {
          const numPrice = parseQuoteNumeric(extractOfferPrice(tf));
          if (numPrice !== null && numPrice > 0) {
            const sFirmId = fIdx + 1;
            if (!syntheticFirms.some((sf) => sf.id === sFirmId)) {
              syntheticFirms.push({ id: sFirmId, unvan: `Firma ${sFirmId}` });
            }
            bidMatrix[`${syntheticItemId}_${sFirmId}`] = numPrice;
          }
        });
      }
      itemFirmOffersFormatted.push([]);
    }
  });

  const pricingEval = evaluateDossierPricing({
    items: syntheticItems,
    firms: syntheticFirms,
    bids: bidMatrix,
    hesaplamaEsasi: canonicalBasis,
  });

  const processedKalemler: QuoteMatrixItem[] = rawKalemler.map(
    (kalem: any, idx: number) => {
      const ev = pricingEval.items[idx];
      const rowNum = preserveItemSiraNo ? (kalem.siraNo ?? idx + 1) : idx + 1;
      const malzemeAdi =
        kalem.malzemeAdi ||
        kalem.kalem_adi ||
        kalem.kalemAdi ||
        kalem.malzeme_adi ||
        kalem.ad ||
        kalem.urun_adi ||
        "";
      const ozelligi =
        kalem.ozelligi ||
        kalem.aciklama ||
        kalem.kalem_aciklama ||
        kalem.ozellik ||
        "";
      const birimi = kalem.birimi || kalem.birim || kalem.birim_adi || "";
      const miktar = kalem.miktar ?? kalem.adet ?? "";
      const miktarNum = ev ? ev.miktar : parseQuoteNumeric(miktar) || 1;
      const firmOffers = itemFirmOffersFormatted[idx] ?? [];

      let enUygunFirmaAdi = kalem.enUygunFirmaAdi || "";
      if (!enUygunFirmaAdi && ev?.lowestFirmaAdi) {
        enUygunFirmaAdi = ev.lowestFirmaAdi;
      }

      let enDusukFiyatStr = kalem.enDusukFiyat;
      let toplamBedelStr = kalem.toplamBedel;
      const lowestUnitPrice = ev?.lowestUnitPrice ?? null;
      const lowestLineTotal = ev?.lowestLineTotal ?? 0;

      if (
        !enDusukFiyatStr ||
        enDusukFiyatStr === "-" ||
        enDusukFiyatStr === "0" ||
        enDusukFiyatStr === "0,00"
      ) {
        if (lowestUnitPrice !== null && lowestUnitPrice > 0) {
          enDusukFiyatStr = formatMoney(lowestUnitPrice);
          if (
            !toplamBedelStr ||
            toplamBedelStr === "-" ||
            toplamBedelStr === "0,00"
          ) {
            toplamBedelStr = formatMoney(lowestLineTotal);
          } else {
            toplamBedelStr = formatMoney(toplamBedelStr);
          }
        } else {
          enDusukFiyatStr = "-";
          toplamBedelStr = "-";
        }
      } else {
        enDusukFiyatStr = formatMoney(enDusukFiyatStr);
        if (!toplamBedelStr || toplamBedelStr === "-") {
          const pNum = parseQuoteNumeric(enDusukFiyatStr);
          toplamBedelStr =
            pNum !== null ? formatMoney(roundCurrency(pNum * miktarNum)) : "-";
        } else {
          toplamBedelStr = formatMoney(toplamBedelStr);
        }
      }

      return {
        ...kalem,
        siraNo: rowNum,
        malzemeAdi,
        ozelligi,
        birimi,
        miktar,
        firmOffers,
        enUygunFirmaAdi: enUygunFirmaAdi || "-",
        enDusukFiyat: enDusukFiyatStr,
        ortalamaFiyat:
          ev?.averageUnitPrice !== null && ev?.averageUnitPrice !== undefined
            ? formatMoney(ev.averageUnitPrice)
            : "-",
        toplamBedel: toplamBedelStr,
      };
    },
  );

  const displayFirmaToplamlari = displayFirmalar.map((_f: any, fIdx: number) => {
    const existing =
      (raw.firmaToplamlari && raw.firmaToplamlari[fIdx]) ||
      (raw.firmaToplamlariDetay && raw.firmaToplamlariDetay[fIdx]);
    if (
      existing?.toplam &&
      existing.toplam !== "-" &&
      existing.toplam !== "0,00" &&
      existing.toplam !== 0
    ) {
      return { toplam: formatMoney(existing.toplam) };
    }
    const evalFirm = pricingEval.firms[fIdx];
    if (evalFirm && evalFirm.effectiveTotal > 0) {
      return { toplam: formatMoney(evalFirm.effectiveTotal) };
    }
    return {
      toplam: existing?.toplam ? formatMoney(existing.toplam) : "0,00",
    };
  });

  let formattedGenelToplam = raw.genelToplam
    ? formatMoney(raw.genelToplam)
    : raw.yaklasikMaliyet
      ? formatMoney(raw.yaklasikMaliyet)
      : "";

  if (!formattedGenelToplam || formattedGenelToplam === "0,00") {
    let parsedRowSum = 0;
    processedKalemler.forEach((k) => {
      const num = parseQuoteNumeric(k.toplamBedel);
      if (num !== null) parsedRowSum = roundCurrency(parsedRowSum + num);
    });
    const fallbackTotal =
      parsedRowSum > 0
        ? parsedRowSum
        : pricingEval.approximateCost.computedTotal;
    formattedGenelToplam = fallbackTotal > 0 ? formatMoney(fallbackTotal) : "0,00";
  }

  return {
    displayFirmalar,
    processedKalemler,
    displayFirmaToplamlari,
    formattedGenelToplam,
    hesaplamaEsasiText: resolveHesaplamaEsasiText(raw),
  };
}
