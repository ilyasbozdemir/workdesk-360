import type { HbsTemplateFieldDefinition } from "../types/contracts";

export interface HbsProjectionInput {
  data?: Record<string, unknown> | null;
  headerData?: Record<string, unknown> | null;
  fields: readonly HbsTemplateFieldDefinition[];
}

export interface HbsProjectionResult {
  /** Yalnızca manifest/schema tarafından istenen alanları içeren, yorum/kopya/bloat içermeyen saf veri */
  projectedData: Record<string, unknown>;
  /** Dolu olarak aktarılan alan adları */
  presentFields: string[];
  /** required: true olup boş/eksik kalan alan adları */
  missingRequired: string[];
  /** required: false/undefined olup boş/eksik kalan alan adları */
  missingOptional: string[];
}

const HEADER_PRIORITY_KEYS = new Set<string>([
  "antetSatirlari",
  "kurumUst",
  "kurumAdi",
  "mudurluk",
  "harcamaBirimi",
  "birimAdi",
  "birimId",
  "butceYili",
  "dosyaNo",
  "dosyaTarihi",
  "evrakSayisi",
  "sunulacakMakamAdi",
  "harcamaYetkilisiAdi",
  "harcamaYetkilisiUnvan",
]);

function isEmptyValue(value: unknown): boolean {
  if (value === undefined || value === null) return true;
  if (typeof value === "string") return value.trim() === "";
  if (Array.isArray(value)) return value.length === 0;
  return false;
}

/**
 * ISO tarihini (YYYY-MM-DD...) Türkçe resmî tarih biçimine (DD.MM.YYYY) normalize eder.
 * Zaten DD.MM.YYYY veya başka bir metinse olduğu gibi döndürür.
 */
export function normalizeDateToTr(value: unknown): unknown {
  if (typeof value !== "string") return value;
  const trimmed = value.trim();
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})(?:[T\s].*)?$/.exec(trimmed);
  if (!isoMatch) return trimmed;
  return `${isoMatch[3]}.${isoMatch[2]}.${isoMatch[1]}`;
}

/**
 * `kurumUst` gibi alanları hedef şablon tipine göre temiz şekilde normalize eder.
 */
function normalizeHeaderLines(value: unknown, expectArray: boolean): unknown {
  const lines = Array.isArray(value)
    ? value.map((item) => String(item ?? "").trim()).filter(Boolean)
    : typeof value === "string"
    ? value
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
    : [];

  if (lines.length === 0) return expectArray ? [] : "";
  return expectArray ? lines : lines.join("\n");
}

function pickFieldValue(
  key: string,
  data: Record<string, unknown>,
  headerData: Record<string, unknown>,
): unknown {
  const fromHeader = headerData[key];
  const fromData = data[key];

  if (HEADER_PRIORITY_KEYS.has(key)) {
    return !isEmptyValue(fromHeader) ? fromHeader : fromData;
  }

  return !isEmptyValue(fromData) ? fromData : fromHeader;
}

/**
 * `data` + `headerData` birleşiminden yalnızca `fields[]` allowlist'indeki alanları çıkarır.
 * Kullanılmayan DB kolonları, kopya diziler, yorum/debug bayrakları çıktıda yer almaz.
 */
export function projectHbsTemplateData({
  data,
  headerData,
  fields,
}: HbsProjectionInput): HbsProjectionResult {
  const safeData = data && typeof data === "object" ? data : {};
  const safeHeader =
    headerData && typeof headerData === "object" ? headerData : {};

  const projectedData: Record<string, unknown> = {};
  const presentFields: string[] = [];
  const missingRequired: string[] = [];
  const missingOptional: string[] = [];

  for (const field of fields) {
    let rawValue = pickFieldValue(field.key, safeData, safeHeader);

    if (field.key === "kurumUst" || field.key === "antetSatirlari") {
      if (!isEmptyValue(rawValue)) {
        rawValue = normalizeHeaderLines(rawValue, field.type === "array");
      }
    } else if (field.type === "date" && !isEmptyValue(rawValue)) {
      rawValue = normalizeDateToTr(rawValue);
    }

    if (isEmptyValue(rawValue)) {
      if (field.defaultValue !== undefined) {
        projectedData[field.key] = field.defaultValue;
        presentFields.push(field.key);
      } else if (field.required) {
        missingRequired.push(field.key);
      } else {
        missingOptional.push(field.key);
      }
      continue;
    }

    projectedData[field.key] = rawValue;
    presentFields.push(field.key);
  }

  return {
    projectedData,
    presentFields,
    missingRequired,
    missingOptional,
  };
}

/**
 * Mevcut React `loadOrCreateDocument` hattında `headerData` ile `data` arasındaki
 * boş/eski sistem alanı çakışmalarını (dosyaTarihi, birimId, butceYili, birimAdi,
 * sunulacakMakamAdi, hazirlayanPersonelAdi) manuel düzenlemeleri ezmeden uzlaştırır.
 */
export function reconcileDataWithHeader<T extends Record<string, unknown>>(
  data: T,
  headerData: Record<string, unknown> | null | undefined,
): { data: T; headerData: Record<string, unknown> | undefined } {
  if (!headerData || typeof headerData !== "object") {
    return { data, headerData: headerData ?? undefined };
  }

  const nextData: Record<string, unknown> = { ...(data || {}) };
  const nextHeader: Record<string, unknown> = { ...headerData };

  // 1. headerData otorite olan boş/null alanları data'ya tamamla
  for (const key of [
    "birimId",
    "butceYili",
    "birimAdi",
    "sunulacakMakamAdi",
    "harcamaYetkilisiAdi",
    "harcamaYetkilisiUnvan",
  ]) {
    if (isEmptyValue(nextData[key]) && !isEmptyValue(nextHeader[key])) {
      nextData[key] = nextHeader[key];
    }
  }

  // 2. data içinde dolu ama headerData'da boş gelen hazırlayan alanlarını header'a yansıt
  for (const key of ["hazirlayanPersonelAdi", "hazirlayanPersonelUnvan"]) {
    if (isEmptyValue(nextHeader[key]) && !isEmptyValue(nextData[key])) {
      nextHeader[key] = nextData[key];
    }
  }

  // 3. dosyaTarihi tek TR formatına normalize et
  if (!isEmptyValue(nextHeader.dosyaTarihi)) {
    nextHeader.dosyaTarihi = normalizeDateToTr(nextHeader.dosyaTarihi);
  }
  if (!isEmptyValue(nextData.dosyaTarihi)) {
    nextData.dosyaTarihi = normalizeDateToTr(nextData.dosyaTarihi);
  } else if (!isEmptyValue(nextHeader.dosyaTarihi)) {
    nextData.dosyaTarihi = nextHeader.dosyaTarihi;
  }

  // 4. Mevcut snapshot'lardaki Z- önekini evrakSayisi / evrakNo alanlarından temizle
  for (const key of ["evrakSayisi", "evrakNo"]) {
    if (typeof nextHeader[key] === "string") {
      nextHeader[key] = (nextHeader[key] as string).trim().replace(/^Z-/i, "");
    }
    if (typeof nextData[key] === "string") {
      nextData[key] = (nextData[key] as string).trim().replace(/^Z-/i, "");
    }
  }

  return { data: nextData as T, headerData: nextHeader };
}
