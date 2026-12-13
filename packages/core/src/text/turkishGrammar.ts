const TR_VOWELS = "aıoueiöü";
const TR_BACK_VOWELS = "aıou";

/**
 * Türkçe büyük/küçük ünlü uyumuna ve kaynaştırma harfine göre
 * yönelme durumu eki (`’a`, `’e`, `’ya`, `’ye`) üretir.
 *
 * Örnekler:
 * - "Durali Demircan" -> "’a"
 * - "Ahmet" -> "’e"
 * - "Mustafa" -> "’ya"
 * - "Ali" -> "’ye"
 * - "Dr. Mehmet" -> "’e"
 */
export function getDativeSuffix(name?: string): string {
  if (!name || typeof name !== "string") return "’a";
  const clean = name.split("(")[0].trim();
  if (!clean) return "’a";

  const words = clean.split(/\s+/).filter(Boolean);
  const lastWord = (words[words.length - 1] ?? clean)
    .replace(/[.,;:!?]+$/g, "")
    .toLocaleLowerCase("tr-TR");
  if (!lastWord) return "’a";

  let lastVowel = "";
  for (let i = lastWord.length - 1; i >= 0; i--) {
    const ch = lastWord[i];
    if (TR_VOWELS.includes(ch)) {
      lastVowel = ch;
      break;
    }
  }

  if (!lastVowel) return "’a";

  const endsWithVowel = TR_VOWELS.includes(lastWord[lastWord.length - 1]);
  const isBack = TR_BACK_VOWELS.includes(lastVowel);

  if (isBack) {
    return endsWithVowel ? "’ya" : "’a";
  }
  return endsWithVowel ? "’ye" : "’e";
}

/**
 * Verilen isme uygun yönelme ekini birleştirir (Örn: "Ali" -> "Ali’ye").
 */
export function withDativeSuffix(name?: string): string {
  const clean = String(name ?? "").trim();
  if (!clean) return "";
  return `${clean}${getDativeSuffix(clean)}`;
}

/**
 * Kurum / Birim adının tamlayan (ilgi/iyelik) ekini (-in / -ın / -un / -ün / -nin / -nın vb.) türetir.
 * Örnek: "Müdürlüğü" -> "Müdürlüğünün", "Başkanlığı" -> "Başkanlığının"
 */
export function toPossessiveSuffix(str: string, fallback: string = "Kurumumuzun"): string {
  if (!str) return fallback;
  const trimmed = str.trim();
  const lower = trimmed.toLowerCase();
  if (
    lower.endsWith("n") ||
    lower.endsWith("in") ||
    lower.endsWith("ın") ||
    lower.endsWith("un") ||
    lower.endsWith("ün")
  ) {
    return trimmed;
  }
  if (lower.endsWith("miz") || lower.endsWith("müz")) return `${trimmed}in`;
  if (lower.endsWith("mız") || lower.endsWith("muz")) return `${trimmed}ın`;
  if (
    lower.endsWith("si") ||
    lower.endsWith("su") ||
    lower.endsWith("sü") ||
    lower.endsWith("sı")
  ) {
    return `${trimmed}nin`;
  }
  if (lower.endsWith("i") || lower.endsWith("ü")) return `${trimmed}nin`;
  if (lower.endsWith("ı") || lower.endsWith("u")) return `${trimmed}nun`;
  return `${trimmed}in`;
}

/**
 * Kurum / Birim adının bulunma hal ekini (-de / -da / -te / -ta / -nde / -nda) türetir.
 * Örnek: "Müdürlüğümüz" -> "Müdürlüğümüzde", "Belediyemiz" -> "Belediyemizde",
 * "Bakanlığımız" -> "Bakanlığımızda", "Fen İşleri Müdürlüğü" -> "Fen İşleri Müdürlüğünde"
 */
export function toLocativeSuffix(str: string, fallback: string = "İdaremizde"): string {
  if (!str) return fallback;
  const trimmed = str.trim();
  if (!trimmed || trimmed === "[]") return fallback;
  const lower = trimmed.toLowerCase();

  // Zaten bulunma ekiyle bitiyorsa (-de, -da, -te, -ta)
  if (
    lower.endsWith("de") ||
    lower.endsWith("da") ||
    lower.endsWith("te") ||
    lower.endsWith("ta")
  ) {
    return trimmed;
  }

  // 1. Çoğul iyelikli bitişler (-miz, -müz, -mız, -muz)
  if (lower.endsWith("miz") || lower.endsWith("müz")) return `${trimmed}de`;
  if (lower.endsWith("mız") || lower.endsWith("muz")) return `${trimmed}da`;

  // 3. Tekil iyelikli bitişler (-si, -su, -sü, -sı veya -i, -ı, -u, -ü)
  // Türkçe kuralı: 3. şahıs iyelik ekinden sonra gelen bulunma hali 'n' kaynaştırma harfi alır (-nde, -nda)
  if (
    lower.endsWith("si") ||
    lower.endsWith("sü") ||
    lower.endsWith("i") ||
    lower.endsWith("ü")
  ) {
    return `${trimmed}nde`;
  }
  if (
    lower.endsWith("su") ||
    lower.endsWith("sı") ||
    lower.endsWith("ı") ||
    lower.endsWith("u")
  ) {
    return `${trimmed}nda`;
  }

  // Sert ünsüzle bitiyorsa (f, s, t, k, ç, ş, h, p) -> -te / -ta
  const fstkcshp = "fstkçşhpFSTKÇŞHP";
  const lastChar = trimmed[trimmed.length - 1];
  const isHardConsonant = fstkcshp.includes(lastChar);

  // Son sesli harfe göre kalınlık/incelik
  const vowels = "aıoueiöüAIOUEİÖÜ";
  const backVowels = "aıouAIOU";
  let lastVowel = "";
  for (let i = trimmed.length - 1; i >= 0; i--) {
    if (vowels.includes(trimmed[i])) {
      lastVowel = trimmed[i];
      break;
    }
  }

  const isBack = backVowels.includes(lastVowel);
  if (isHardConsonant) {
    return isBack ? `${trimmed}ta` : `${trimmed}te`;
  }
  return isBack ? `${trimmed}da` : `${trimmed}de`;
}
