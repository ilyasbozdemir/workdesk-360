/**
 * TÜRKÇE DİL BİLGİSİ VE METİN YARDIMCILARI
 */

export {
  getDativeSuffix,
  withDativeSuffix,
  toPossessiveSuffix,
  toLocativeSuffix,
  formatCurrency,
  formatMoney,
  formatTurkishNumber,
  toIsoDate,
  toTrDate,
  formatDateTR,
} from "@temin360/direct-procurement-core";

/**
 * Tutara `TL` birimini yalnızca henüz `TL` / `₺` / `TRY` içermiyorsa ekler.
 */
export function appendTL(val: unknown): string {
  const s = String(val ?? "").trim();
  if (!s) return "";
  if (/(?:₺|\b(?:TL|TRY)\b)/i.test(s)) return s;
  return `${s} TL`;
}

/**
 * KDV oranını veri veya görünüm formatına göre normalize eder ("20" veya "%20").
 */
export function normalizeKdvOrani(
  val: unknown,
  options?: { prefixPercent?: boolean; fallback?: string }
): string {
  const prefixPercent = options?.prefixPercent ?? false;
  const fallback = options?.fallback ?? (prefixPercent ? "%20" : "20");
  if (val === undefined || val === null || val === "") {
    return fallback;
  }
  const clean = String(val).replace("%", "").trim();
  if (!clean || clean === "-") {
    return fallback === "-" ? "-" : clean || fallback;
  }
  return prefixPercent ? `%${clean}` : clean;
}

/**
 * Unvan metnini parantez içine alır (örneğin: "Mühendis" -> "(Mühendis)").
 * Zaten parantez içindeyse tekrar eklemez.
 */
export function formatUnvan(unvan?: string): string {
  if (!unvan || !unvan.trim()) return "";
  const trimmed = unvan.trim();
  if (trimmed.startsWith("(") && trimmed.endsWith(")")) {
    return trimmed;
  }
  return `(${trimmed})`;
}


/**
 * Personel Ad ve Soyadını temizler, olası çift isim ve parantezli unvan tekrarlarını giderir.
 * Örnekler:
 * - "Ahmet Yılmaz (Ahmet Yılmaz)" -> "Ahmet Yılmaz"
 * - "Ahmet Yılmaz (Mühendis)" -> "Ahmet Yılmaz"
 * - "Ahmet Yılmaz Ahmet Yılmaz" -> "Ahmet Yılmaz"
 * - "Ali Veli Kaya Ali Veli Kaya" -> "Ali Veli Kaya"
 * - "Mehmet Demir / Mehmet Demir" -> "Mehmet Demir"
 * - "Ahmet Yılmaz Yılmaz" -> "Ahmet Yılmaz"
 */
export function cleanPersonelName(name?: string | null): string {
  if (!name || typeof name !== "string") return "";
  let cleaned = name.trim();

  // 1. Parantez içi temizliği: parantez içini kaldır
  if (cleaned.includes("(")) {
    cleaned = cleaned.split("(")[0].trim();
  }

  // 2. Çoklu boşlukları teke indir
  cleaned = cleaned.replace(/\s+/g, " ");

  // 3. / veya - ile ayrılmış çift isim tekrarı: "Ahmet Yılmaz / Ahmet Yılmaz"
  if (cleaned.includes("/") || cleaned.includes(" - ")) {
    const parts = cleaned.split(/[/]|(\s+-\s+)/).filter(Boolean).map((p) => p.trim());
    if (parts.length >= 2 && parts[0].toLowerCase() === parts[parts.length - 1].toLowerCase()) {
      cleaned = parts[0];
    }
  }

  // 4. Birebir çift tekrarlanan isimler:
  // "Ahmet Yılmaz Ahmet Yılmaz" -> 4 kelime -> 2 + 2 eşit -> "Ahmet Yılmaz"
  // "Ali Veli Ali Veli" -> 4 kelime -> 2 + 2 eşit -> "Ali Veli"
  // "Ali Ali" -> 2 kelime -> 1 + 1 eşit -> "Ali"
  const words = cleaned.split(" ").filter(Boolean);
  if (words.length >= 2 && words.length % 2 === 0) {
    const half = words.length / 2;
    const firstHalf = words.slice(0, half).join(" ");
    const secondHalf = words.slice(half).join(" ");
    if (firstHalf.localeCompare(secondHalf, "tr", { sensitivity: "accent" }) === 0) {
      cleaned = firstHalf;
    }
  } else if (words.length >= 3) {
    // Son kelime (soyad) iki kere tekrarlanmışsa: "Ahmet Yılmaz Yılmaz"
    const lastWord = words[words.length - 1];
    const prevWord = words[words.length - 2];
    if (lastWord.toLowerCase() === prevWord.toLowerCase()) {
      cleaned = words.slice(0, -1).join(" ");
    }
  }

  return cleaned.trim();
}

/**
 * 4734 Sayılı Kamu İhale Kanunu madde / usul bilgisini temizleyip resmî yazı formatına dönüştürür.
 * Örnek: "22/d*" -> "22/d", "4734 Sayılı KİK Md. 22/a" -> "22/a", "22-d" -> "22/d"
 */
export function cleanKanunMaddesi(raw?: any): string {
  if (!raw) return "22/d";
  const str = String(raw).trim();
  if (!str || str === "-") return "22/d";

  // Yıldızları temizle
  const unstarred = str.replace(/[*]+/g, "").trim();

  // "22-d" formatını "22/d" formatına çevir
  const normalized = unstarred.replace(/(\b\d+)-([a-zğüşıöçA-Z]\b)/i, "$1/$2");

  // Doğrudan "22/d", "22/a", "21/f" formatındaysa
  if (/^\d+\/[a-zğüşıöçA-Z]$/i.test(normalized)) {
    return normalized.toLowerCase();
  }

  // Metin içinde "22/d", "22/a", "22/c", "21/b" gibi madde geçiyorsa onu çek
  const match = normalized.match(/\b\d+\/[a-zğüşıöçA-Z]\b/i);
  if (match) {
    return match[0].toLowerCase();
  }

  // Sadece sayı ve madde içeriyorsa
  const numMatch = normalized.match(/\b\d+\b/);
  if (numMatch && normalized.toLowerCase().includes("madde")) {
    return numMatch[0];
  }

  return normalized;
}
