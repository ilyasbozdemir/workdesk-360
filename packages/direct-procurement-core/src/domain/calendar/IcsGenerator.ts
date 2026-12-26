import type { DossierCalendarEvent, IcsGenerateOptions } from "./IcsEventTypes";

const CRLF = "\r\n";

/**
 * RFC 5545 Section 3.3.11 Text escaping (`\`, `;`, `,` ve yeni satırlar).
 */
export function escapeIcsText(value: string): string {
  return String(value ?? "")
    .replace(/\\/g, "\\\\")
    .replace(/\r\n|\r|\n/g, "\\n")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,");
}

/**
 * RFC 5545 Section 3.1 line folding:
 * En fazla 75 UTF-8 octet'te bir CRLF + tek boşluk (` `) ile katlar;
 * çok baytlı Türkçe karakterleri (ğ, ü, ş, ı, İ, ö, ç) ortasından bölmez.
 */
export function foldIcsLine(line: string): string {
  const encoder = new TextEncoder();
  if (encoder.encode(line).length <= 75) {
    return line;
  }

  const chunks: string[] = [];
  let current = "";
  let currentBytes = 0;
  let limit = 75;

  for (const ch of line) {
    const chBytes = encoder.encode(ch).length;
    if (currentBytes + chBytes > limit && current.length > 0) {
      chunks.push(current);
      current = ` ${ch}`;
      currentBytes = 1 + chBytes;
      limit = 75;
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

/**
 * Tarihi RFC 5545 UTC formatına (`YYYYMMDDTHHMMSSZ`) çevirir.
 */
export function formatIcsDateUtc(dateInput: Date | string): string {
  const dt = dateInput instanceof Date ? dateInput : new Date(dateInput);
  const safe = Number.isNaN(dt.getTime()) ? new Date(0) : dt;
  const y = safe.getUTCFullYear();
  const m = String(safe.getUTCMonth() + 1).padStart(2, "0");
  const d = String(safe.getUTCDate()).padStart(2, "0");
  const hh = String(safe.getUTCHours()).padStart(2, "0");
  const mm = String(safe.getUTCMinutes()).padStart(2, "0");
  const ss = String(safe.getUTCSeconds()).padStart(2, "0");
  return `${y}${m}${d}T${hh}${mm}${ss}Z`;
}

/**
 * `YYYY-MM-DD` tarihini tam gün iCalendar formatına (`YYYYMMDD`) çevirir.
 */
export function formatIcsDateOnly(dateInput: string): string {
  const clean = String(dateInput ?? "").trim().slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    return clean.replace(/-/g, "");
  }
  const dt = new Date(dateInput);
  if (Number.isNaN(dt.getTime())) return "19700101";
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const d = String(dt.getUTCDate()).padStart(2, "0");
  return `${y}${m}${d}`;
}

/**
 * Verilen doğrudan temin etkinliklerinden RFC 5545 uyumlu `.ics` metni üretir.
 * Google Calendar, Microsoft Outlook ve Apple Calendar ile uyumludur.
 */
export function generateIcsCalendar(
  events: DossierCalendarEvent[],
  options: IcsGenerateOptions = {},
): string {
  const prodId = options.prodId || "-//WorkDesk 360//Temin 360//TR";
  const calName = options.calName || "TEMİN 360 Doğrudan Temin Takvimi";
  const dtStamp = formatIcsDateUtc(options.dtStamp || new Date());

  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    `PRODID:${prodId}`,
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeIcsText(calName)}`,
    "X-WR-TIMEZONE:Europe/Istanbul",
  ];

  for (const ev of events) {
    lines.push("BEGIN:VEVENT");
    lines.push(`UID:${ev.uid}`);
    lines.push(`DTSTAMP:${dtStamp}`);

    if (ev.allDay) {
      lines.push(`DTSTART;VALUE=DATE:${formatIcsDateOnly(ev.dtStart)}`);
      lines.push(`DTEND;VALUE=DATE:${formatIcsDateOnly(ev.dtEnd)}`);
    } else {
      lines.push(`DTSTART:${formatIcsDateUtc(ev.dtStart)}`);
      lines.push(`DTEND:${formatIcsDateUtc(ev.dtEnd)}`);
    }

    lines.push(`SUMMARY:${escapeIcsText(ev.summary)}`);
    lines.push(`DESCRIPTION:${escapeIcsText(ev.description)}`);
    lines.push(`LOCATION:${escapeIcsText(ev.location)}`);
    lines.push(`STATUS:${ev.status}`);
    lines.push(`LAST-MODIFIED:${formatIcsDateUtc(ev.lastModified)}`);
    lines.push(
      `CATEGORIES:${ev.categories.map((c) => escapeIcsText(c)).join(",")}`,
    );
    lines.push(`URL:${ev.url}`);
    lines.push("SEQUENCE:0");
    lines.push("END:VEVENT");
  }

  lines.push("END:VCALENDAR");

  return lines.map(foldIcsLine).join(CRLF) + CRLF;
}
