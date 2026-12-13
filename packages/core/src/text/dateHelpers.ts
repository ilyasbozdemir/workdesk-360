/**
 * GG.AA.YYYY formatındaki Türkçe tarihi ISO YYYY-MM-DD formatına dönüştürür.
 */
export function toIsoDate(trDateStr?: string | null): string {
  if (!trDateStr) return new Date().toISOString().split("T")[0];
  const clean = String(trDateStr).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(clean)) {
    return clean.split("T")[0].split(" ")[0];
  }
  if (/^\d{2}\.\d{2}\.\d{4}/.test(clean)) {
    const [d, m, y] = clean.substring(0, 10).split(".");
    return `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
  }
  try {
    const dt = new Date(clean);
    if (!isNaN(dt.getTime())) {
      return dt.toISOString().split("T")[0];
    }
  } catch {}
  return new Date().toISOString().split("T")[0];
}

/**
 * Tarihi Türkçe GG.AA.YYYY (resmi yazışma mevzuatına uygun) formatına dönüştürür.
 * Yıl-ay-gün (YYYY-MM-DD) veya ISO formatlarını kesinlikle Türk resmi formatına çevirir.
 */
export function toTrDate(isoOrStr?: any): string {
  if (!isoOrStr) return "";
  if (isoOrStr instanceof Date) {
    if (isNaN(isoOrStr.getTime())) return "";
    const d = String(isoOrStr.getDate()).padStart(2, "0");
    const m = String(isoOrStr.getMonth() + 1).padStart(2, "0");
    const y = isoOrStr.getFullYear();
    return `${d}.${m}.${y}`;
  }
  const clean = String(isoOrStr).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(clean)) {
    const datePart = clean.split("T")[0].split(" ")[0];
    const [y, m, d] = datePart.split("-");
    if (y && m && d) {
      return `${d.padStart(2, "0")}.${m.padStart(2, "0")}.${y}`;
    }
  }
  if (/^\d{2}\.\d{2}\.\d{4}/.test(clean)) {
    return clean.substring(0, 10);
  }
  try {
    const dt = new Date(clean);
    if (!isNaN(dt.getTime())) {
      const d = String(dt.getDate()).padStart(2, "0");
      const m = String(dt.getMonth() + 1).padStart(2, "0");
      const y = dt.getFullYear();
      return `${d}.${m}.${y}`;
    }
  } catch {}
  return clean;
}

export const formatDateTR = toTrDate;
