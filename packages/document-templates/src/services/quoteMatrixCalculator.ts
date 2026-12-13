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
  const rawEsas = String(
    raw.hesaplamaEsasi ||
      raw.hesaplama_esasi ||
      raw.yaklasikMaliyetEsasi ||
      raw.yaklasik_maliyet_hesaplamasi ||
      "en_dusuk",
  )
    .toLowerCase()
    .trim();
  if (rawEsas.includes("ortalama")) {
    return "birim fiyatların ortalaması";
  }
  return "en düşük fiyatlar";
}

/**
 * Piyasa Fiyat Araştırması Tutanağı ve Yaklaşık Maliyet Cetveli için
 * ortak firma eşleştirme, en düşük teklif, satır bedeli, firma toplamları ve genel toplam motoru.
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

  const processedKalemler: QuoteMatrixItem[] = rawKalemler.map(
    (kalem: any, idx: number) => {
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
      const miktarNum = parseQuoteNumeric(miktar) || 1;

      const offersList: any[] =
        kalem.firmaTeklifleriDetay ||
        kalem.firmaTeklifleri ||
        kalem.teklifler ||
        kalem.bids ||
        [];

      let minPrice = Infinity;
      let minIdx = -1;

      const firmOffers = displayFirmalar.map((firm: any, fIdx: number) => {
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
          if (numPrice < minPrice) {
            minPrice = numPrice;
            minIdx = fIdx;
          }
          return formatMoney(numPrice);
        }
        return "-";
      });

      // Eğer displayFirmalar boşsa ham offersList içinden yine en düşük fiyatı bul
      if (displayFirmalar.length === 0 && Array.isArray(offersList)) {
        offersList.forEach((tf: any, fIdx: number) => {
          const numPrice = parseQuoteNumeric(extractOfferPrice(tf));
          if (numPrice !== null && numPrice > 0 && numPrice < minPrice) {
            minPrice = numPrice;
            minIdx = fIdx;
          }
        });
      }

      let enUygunFirmaAdi = kalem.enUygunFirmaAdi || "";
      if (!enUygunFirmaAdi && minIdx !== -1 && displayFirmalar[minIdx]) {
        enUygunFirmaAdi = getQuoteFirmTitle(displayFirmalar[minIdx], minIdx);
      }

      let enDusukFiyatStr = kalem.enDusukFiyat;
      let toplamBedelStr = kalem.toplamBedel;

      if (
        !enDusukFiyatStr ||
        enDusukFiyatStr === "-" ||
        enDusukFiyatStr === "0" ||
        enDusukFiyatStr === "0,00"
      ) {
        if (minPrice !== Infinity && minPrice > 0) {
          enDusukFiyatStr = formatMoney(minPrice);
          if (
            !toplamBedelStr ||
            toplamBedelStr === "-" ||
            toplamBedelStr === "0,00"
          ) {
            toplamBedelStr = formatMoney(minPrice * miktarNum);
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
          toplamBedelStr = pNum !== null ? formatMoney(pNum * miktarNum) : "-";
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
    let sum = 0;
    let hasVal = false;
    processedKalemler.forEach((k) => {
      const offerNum = parseQuoteNumeric(k.firmOffers[fIdx]);
      if (offerNum !== null && offerNum > 0) {
        const miktarNum = parseQuoteNumeric(k.miktar) || 1;
        sum += offerNum * miktarNum;
        hasVal = true;
      }
    });
    return {
      toplam: hasVal
        ? formatMoney(sum)
        : existing?.toplam
          ? formatMoney(existing.toplam)
          : "0,00",
    };
  });

  let formattedGenelToplam = raw.genelToplam
    ? formatMoney(raw.genelToplam)
    : raw.yaklasikMaliyet
      ? formatMoney(raw.yaklasikMaliyet)
      : "";

  if (!formattedGenelToplam || formattedGenelToplam === "0,00") {
    let sum = 0;
    processedKalemler.forEach((k) => {
      const num = parseQuoteNumeric(k.toplamBedel);
      if (num !== null) sum += num;
    });
    formattedGenelToplam = sum > 0 ? formatMoney(sum) : "0,00";
  }

  return {
    displayFirmalar,
    processedKalemler,
    displayFirmaToplamlari,
    formattedGenelToplam,
    hesaplamaEsasiText: resolveHesaplamaEsasiText(raw),
  };
}
