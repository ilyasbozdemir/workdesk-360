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
