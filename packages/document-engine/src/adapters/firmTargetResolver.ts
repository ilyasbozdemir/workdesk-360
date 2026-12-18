/**
 * MUHATAP FİRMA / İSTEKLİ ÇÖZÜMLEYİCİSİ (PURE ADAPTER)
 *
 * Seçili firma ID'si (`firmaId`) veya firma nesnesi (`selectedFirma`) üzerinden
 * tüm mektup / teklif / cetvel şablonlarının beklediği standart firma alanlarını
 * tek noktadan deterministik olarak üretir.
 *
 * Not: React, DOM veya SQL bağımlılığı içermez; engine, preview, export ve rota katmanlarında ortak kullanılır.
 */

export interface FirmTargetFields {
  firmaId: number | null;
  selectedFirma: Record<string, unknown> | null;
  firmaUnvani: string;
  sayinIlgili: string;
  firmaAdresi: string;
  firmaSehir: string;
  firmaVergiNo: string;
  vergiNo: string;
  teklifSahibi: string;
  tebligatAdresi: string;
  telefonFaks: string;
  eposta: string;
}

export function isGenericSayinText(raw: unknown): boolean {
  const clean = String(raw ?? "").trim();
  if (!clean) return true;
  return /^say[ıi]n\s+[iİ]lgili[,;.]?$/i.test(clean);
}

/**
 * Firma nesnesinden veya ilkel değerden pozitif tamsayı firmaId (TANIM_Firma.id) çıkarır.
 * Satır objelerinde `firma_id` varsa `temin_firma_id`'ye (DATA_TeminFirma.id) öncelik verir.
 */
export function extractFirmId(rawFirmOrId: unknown): number | null {
  if (rawFirmOrId === null || rawFirmOrId === undefined || rawFirmOrId === "") {
    return null;
  }
  if (typeof rawFirmOrId === "number" || typeof rawFirmOrId === "string") {
    const num = Number(rawFirmOrId);
    return Number.isFinite(num) && num > 0 ? num : null;
  }
  if (typeof rawFirmOrId === "object") {
    const obj = rawFirmOrId as Record<string, unknown>;
    const candidate = obj.firma_id ?? obj.firmaId ?? obj.id;
    const num = Number(candidate);
    return Number.isFinite(num) && num > 0 ? num : null;
  }
  return null;
}

function getFirmDisplayUnvan(firm: Record<string, unknown>): string {
  return String(
    firm.unvan ?? firm.firma_adi ?? firm.firmaUnvani ?? firm.ad ?? firm.name ?? "",
  ).trim();
}

/**
 * `firmaListesi` havuzu ve eldeki kısmi firma verisini birleştirerek en eksiksiz firma kaydını döner.
 */
export function findFirmRecord(
  firmaListesi: ReadonlyArray<Record<string, unknown>> | undefined | null,
  targetFirmaId?: number | null,
  fallbackFirm?: Record<string, unknown> | null,
): Record<string, unknown> | null {
  const list = Array.isArray(firmaListesi) ? firmaListesi : [];
  const effectiveId = targetFirmaId ?? extractFirmId(fallbackFirm);

  let matchedFromPool: Record<string, unknown> | null = null;
  if (effectiveId !== null) {
    matchedFromPool =
      list.find((f) => {
        if (!f || typeof f !== "object") return false;
        return extractFirmId(f) === effectiveId;
      }) ?? null;
  }

  if (!matchedFromPool && fallbackFirm) {
    const fbUnvan = getFirmDisplayUnvan(fallbackFirm).toLocaleLowerCase("tr-TR");
    if (fbUnvan) {
      matchedFromPool =
        list.find((f) => getFirmDisplayUnvan(f).toLocaleLowerCase("tr-TR") === fbUnvan) ?? null;
    }
  }

  if (matchedFromPool && fallbackFirm) {
    // Pool kaydı (TANIM_Firma) genellikle il/ilce/adres/faks gibi tüm sütunları içerir;
    // fallbackFirm'deki özel/güncel alanlarla boşluksuz birleştir.
    const merged: Record<string, unknown> = { ...fallbackFirm };
    for (const [k, v] of Object.entries(matchedFromPool)) {
      const existing = merged[k];
      if (existing === undefined || existing === null || String(existing).trim() === "") {
        merged[k] = v;
      }
    }
    if (effectiveId !== null) {
      merged.id = effectiveId;
      merged.firma_id = effectiveId;
    }
    return merged;
  }

  if (matchedFromPool) {
    return {
      ...matchedFromPool,
      ...(effectiveId !== null ? { id: effectiveId, firma_id: effectiveId } : {}),
    };
  }

  if (fallbackFirm && getFirmDisplayUnvan(fallbackFirm)) {
    return {
      ...fallbackFirm,
      ...(effectiveId !== null ? { id: effectiveId, firma_id: effectiveId } : {}),
    };
  }

  return null;
}

/**
 * Çözümlenmiş firma kaydından tüm şablon ve form alanlarını üretir.
 */
export function buildFirmTargetFields(
  firm: Record<string, unknown>,
  options?: {
    existingSayinIlgili?: unknown;
    preserveCustomSayin?: boolean;
  },
): FirmTargetFields {
  const firmaId = extractFirmId(firm);
  const unvan = getFirmDisplayUnvan(firm);
  const adres = String(firm.adres ?? firm.firmaAdresi ?? "").trim();
  const ilce = String(firm.ilce ?? firm.semt ?? "").trim();
  const il = String(firm.il ?? firm.sehir ?? "").trim();
  const sehir =
    String(firm.firmaSehir ?? "").trim() ||
    [ilce, il].filter(Boolean).join(" / ") ||
    il ||
    ilce;
  const vergiDairesi = String(firm.vergi_dairesi ?? firm.vergiDairesi ?? "").trim();
  const vergiNoRaw = String(firm.vergi_no ?? firm.vergiNo ?? "").trim();
  const vergiDisplay = [vergiDairesi, vergiNoRaw].filter(Boolean).join(" - ") || vergiNoRaw;
  const telefon = String(firm.telefon ?? "").trim();
  const faks = String(firm.faks ?? "").trim();
  const telefonFaks = [telefon, faks].filter(Boolean).join(" / ") || telefon || faks;
  const eposta = String(firm.email ?? firm.eposta ?? "").trim();

  const existingSayin = String(options?.existingSayinIlgili ?? "").trim();
  const shouldKeepCustomSayin =
    Boolean(options?.preserveCustomSayin) && !isGenericSayinText(existingSayin);
  const sayinIlgili = shouldKeepCustomSayin
    ? existingSayin
    : unvan
      ? `Sayın ${unvan}`
      : "Sayın İlgili;";

  const tebligatParts = [adres, sehir].filter(Boolean);
  const tebligatAdresi =
    tebligatParts.length === 2 && adres.toLocaleLowerCase("tr-TR").includes(sehir.toLocaleLowerCase("tr-TR"))
      ? adres
      : tebligatParts.join(" ") || adres;

  const normalizedFirm: Record<string, unknown> = {
    ...firm,
    ...(firmaId !== null ? { id: firmaId, firma_id: firmaId } : {}),
    unvan,
    adres,
    ilce,
    il,
    sehir,
    vergi_no: vergiNoRaw,
    vergi_dairesi: vergiDairesi,
    telefon,
    faks,
    email: eposta,
  };

  return {
    firmaId,
    selectedFirma: normalizedFirm,
    firmaUnvani: unvan,
    sayinIlgili,
    firmaAdresi: adres,
    firmaSehir: sehir,
    firmaVergiNo: vergiDisplay,
    vergiNo: vergiDisplay,
    teklifSahibi: unvan,
    tebligatAdresi,
    telefonFaks,
    eposta,
  };
}

/**
 * Muhatap firma seçimini "Genel (Sayın İlgili;)" moduna döndürür.
 */
export function clearFirmTargetFields(): FirmTargetFields {
  return {
    firmaId: null,
    selectedFirma: null,
    firmaUnvani: "",
    sayinIlgili: "",
    firmaAdresi: "",
    firmaSehir: "",
    firmaVergiNo: "",
    vergiNo: "",
    teklifSahibi: "",
    tebligatAdresi: "",
    telefonFaks: "",
    eposta: "",
  };
}
