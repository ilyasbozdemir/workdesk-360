export const CRLF = "\r\n";

/**
 * RFC 5545 / RFC 6350 metin kaçışı (`\`, `;`, `,` ve yeni satırlar).
 */
export function escapeRfcText(value: string): string {
  return String(value ?? "")
    .replace(/\\/g, "\\\\")
    .replace(/\r\n|\r|\n/g, "\\n")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,");
}

/**
 * RFC 75-octet UTF-8 güvenli satır katlama (CRLF + tek boşluk).
 * Çok baytlı Türkçe karakterleri (ğ, ü, ş, ı, İ, ö, ç) ortasından bölmez.
 */
export function foldRfcLine(line: string, maxBytes = 75): string {
  const encoder = new TextEncoder();
  if (encoder.encode(line).length <= maxBytes) {
    return line;
  }

  const chunks: string[] = [];
  let current = "";
  let currentBytes = 0;

  for (const ch of line) {
    const chBytes = encoder.encode(ch).length;
    if (currentBytes + chBytes > maxBytes && current.length > 0) {
      chunks.push(current);
      current = ` ${ch}`;
      currentBytes = 1 + chBytes;
    } else {
      current += ch;
      currentBytes += chBytes;
    }
  }

  if (current.length > 0) {
    chunks.push(current);
  }

  return chunks.join(CRLF);
}
