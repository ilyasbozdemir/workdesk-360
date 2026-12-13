/**
 * Sayısal veya metinsel tutarı Türk Lirası para birimi formatına (1.250,50) dönüştürür.
 */
export function formatCurrency(
  val: any,
  fallback = "-",
  includeSymbol = false
): string {
  if (val === undefined || val === null || val === "") return fallback;
  const suffix = includeSymbol ? " TL" : "";

  if (typeof val === "number") {
    if (isNaN(val)) return fallback;
    return (
      val.toLocaleString("tr-TR", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }) + suffix
    );
  }

  const str = String(val).trim();
  const stripped = str.replace(/\s*(₺|TL)\s*$/i, "").trim();

  // "125.000,00" (TR) vs "125000.00" (EN) ayrımı
  const clean = stripped.includes(",")
    ? stripped.replace(/\./g, "").replace(",", ".").replace(/[^\d.-]/g, "")
    : stripped.replace(/[^\d.-]/g, "");
  const num = parseFloat(clean);
  if (!isNaN(num) && clean !== "") {
    return (
      num.toLocaleString("tr-TR", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }) + suffix
    );
  }
  return stripped + suffix;
}

/**
 * Tutarı Türkçe para formatına (1.234,56 veya 0,00) dönüştürür.
 */
export function formatMoney(val: any): string {
  if (val === undefined || val === null || val === "") return "0,00";
  if (typeof val === "number") {
    return isNaN(val)
      ? "0,00"
      : val.toLocaleString("tr-TR", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        });
  }
  const str = String(val).trim();
  if (!str || str === "-") return str;

  // If already formatted like 1.234,56
  if (/^\d{1,3}(\.\d{3})*,\d{2}$/.test(str)) {
    return str;
  }
  // If formatted like 1234,56 without thousand separator dots
  if (/^\d+,\d{2}$/.test(str)) {
    const [intPart, decPart] = str.split(",");
    return Number(intPart).toLocaleString("tr-TR") + "," + decPart;
  }

  // Raw numeric strings like "1234.56" or "1234"
  const cleanStr = str.replace(/[^0-9.,-]/g, "");
  if (!cleanStr) return str;

  let num: number;
  if (cleanStr.includes(",") && !cleanStr.includes(".")) {
    num = parseFloat(cleanStr.replace(",", "."));
  } else if (cleanStr.includes(".") && cleanStr.includes(",")) {
    num = parseFloat(cleanStr.replace(/\./g, "").replace(",", "."));
  } else {
    num = parseFloat(cleanStr);
  }

  if (!isNaN(num)) {
    return num.toLocaleString("tr-TR", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }

  return str;
}

/**
 * Sayısal miktar ve tutarları Türkçe sayı formatına (binlik nokta, ondalık virgül) çevirir.
 * Örn: 1000 -> "1.000", 1250.5 -> "1.250,5"
 */
export function formatTurkishNumber(val: unknown): string {
  if (val === undefined || val === null || val === "") return "0";

  if (typeof val === "string") {
    const trimmed = val.trim();
    if (trimmed.includes(".") && trimmed.includes(",")) {
      return trimmed;
    }
    const parsed = Number(trimmed.replace(",", "."));
    if (!Number.isNaN(parsed)) {
      return parsed.toLocaleString("tr-TR", { maximumFractionDigits: 2 });
    }
    return trimmed;
  }

  if (typeof val === "number") {
    return Number.isNaN(val)
      ? "0"
      : val.toLocaleString("tr-TR", { maximumFractionDigits: 2 });
  }

  return String(val);
}
