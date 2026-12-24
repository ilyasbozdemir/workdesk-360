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
