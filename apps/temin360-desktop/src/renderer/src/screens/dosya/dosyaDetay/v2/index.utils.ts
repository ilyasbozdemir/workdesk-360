import type { Doc } from "../merkez/types";

export function formatDateTR(raw?: string | null): string {
  if (!raw) return "—";
  const datePart = raw.slice(0, 10);
  const parts = datePart.split("-");
  if (parts.length === 3) {
    return `${parts[2]}.${parts[1]}.${parts[0]}`;
  }
  return raw;
}

export function formatDosyaNoWithYear(
  dosyaNo?: string | null,
  acilisTarihi?: string | null,
  fallbackYear?: number | string | null,
): string {
  const no = (dosyaNo || "").trim();
  if (!no) return "—";
  if (no.includes("/") || /\b(20\d{2}|19\d{2})\b/.test(no)) {
    return no;
  }
  const dateStr = (acilisTarihi || "").trim();
  const isoMatch = /^(\d{4})-\d{2}-\d{2}/.exec(dateStr);
  const trMatch = /^\d{2}\.\d{2}\.(\d{4})/.exec(dateStr);
  const year =
    (fallbackYear ? String(fallbackYear).trim() : null) ||
    isoMatch?.[1] ||
    trMatch?.[1] ||
    null;
  return year ? `${year}/${no}` : no;
}

export function getInitials(name: string): string {
  const words = name
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return "FM";
  if (words.length === 1) return words[0].slice(0, 3).toUpperCase();
  return (words[0][0] + (words[1][0] || "") + (words[2]?.[0] || ""))
    .toUpperCase();
}

export function hasDocSigned(docs: Doc[], keyword: string): boolean {
  const k = keyword.toLocaleLowerCase("tr-TR");
  return docs.some(
    (d) => d.n.toLocaleLowerCase("tr-TR").includes(k) && d.st === 3,
  );
}

export function hasDocDraft(docs: Doc[], keyword: string): boolean {
  const k = keyword.toLocaleLowerCase("tr-TR");
  return docs.some(
    (d) => d.n.toLocaleLowerCase("tr-TR").includes(k) && d.st >= 1,
  );
}
