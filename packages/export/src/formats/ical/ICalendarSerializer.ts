import {
  CRLF,
  escapeRfcText,
  foldRfcLine,
} from "../../shared/rfcTextUtils";
import type { ICalendarEventInput, ICalendarExportOptions } from "./types";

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

export function formatIcsDateOnly(dateInput: Date | string): string {
  if (typeof dateInput === "string") {
    const clean = dateInput.trim().slice(0, 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
      return clean.replace(/-/g, "");
    }
  }
  const dt = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(dt.getTime())) return "19700101";
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const d = String(dt.getUTCDate()).padStart(2, "0");
  return `${y}${m}${d}`;
}

export class ICalendarSerializer {
  public serialize(
    events: ICalendarEventInput[],
    options: ICalendarExportOptions = {},
  ): string {
    const prodId = options.prodId || "-//WorkDesk 360//Export Platform//TR";
    const calName = options.calName || "WorkDesk 360 Takvim";
    const timezone = options.timezone || "Europe/Istanbul";
    const method = options.method || "PUBLISH";
    const dtStamp = formatIcsDateUtc(options.dtStamp || new Date());

    const lines: string[] = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      `PRODID:${prodId}`,
      "CALSCALE:GREGORIAN",
      `METHOD:${method}`,
      `X-WR-CALNAME:${escapeRfcText(calName)}`,
      `X-WR-TIMEZONE:${timezone}`,
    ];

    for (const ev of events) {
      lines.push("BEGIN:VEVENT");
      lines.push(`UID:${ev.uid.trim()}`);
      lines.push(`DTSTAMP:${dtStamp}`);

      if (ev.allDay) {
        lines.push(`DTSTART;VALUE=DATE:${formatIcsDateOnly(ev.dtStart)}`);
        if (ev.dtEnd) {
          lines.push(`DTEND;VALUE=DATE:${formatIcsDateOnly(ev.dtEnd)}`);
        }
      } else {
        lines.push(`DTSTART:${formatIcsDateUtc(ev.dtStart)}`);
        if (ev.dtEnd) {
          lines.push(`DTEND:${formatIcsDateUtc(ev.dtEnd)}`);
        }
      }

      if (ev.recurrenceId) {
        lines.push(
          ev.allDay
            ? `RECURRENCE-ID;VALUE=DATE:${formatIcsDateOnly(ev.recurrenceId)}`
            : `RECURRENCE-ID:${formatIcsDateUtc(ev.recurrenceId)}`,
        );
      }

      lines.push(`SUMMARY:${escapeRfcText(ev.summary)}`);

      if (ev.description?.trim()) {
        lines.push(`DESCRIPTION:${escapeRfcText(ev.description)}`);
      }
      if (ev.location?.trim()) {
        lines.push(`LOCATION:${escapeRfcText(ev.location)}`);
      }

      lines.push(`STATUS:${ev.status ?? "CONFIRMED"}`);

      if (ev.lastModified) {
        lines.push(`LAST-MODIFIED:${formatIcsDateUtc(ev.lastModified)}`);
      }
      if (ev.categories && ev.categories.length > 0) {
        lines.push(
          `CATEGORIES:${ev.categories.map((c) => escapeRfcText(c)).join(",")}`,
        );
      }
      if (ev.url?.trim()) {
        lines.push(`URL:${ev.url.trim()}`);
      }
      if (ev.rrule?.trim()) {
        lines.push(`RRULE:${ev.rrule.trim()}`);
      }
      if (ev.exdates && ev.exdates.length > 0) {
        const formatted = ev.exdates.map((d) =>
          ev.allDay ? formatIcsDateOnly(d) : formatIcsDateUtc(d),
        );
        lines.push(
          ev.allDay
            ? `EXDATE;VALUE=DATE:${formatted.join(",")}`
            : `EXDATE:${formatted.join(",")}`,
        );
      }

      lines.push(`SEQUENCE:${ev.sequence ?? 0}`);
      lines.push("END:VEVENT");
    }

    lines.push("END:VCALENDAR");

    return `${lines.map((line) => foldRfcLine(line)).join(CRLF)}${CRLF}`;
  }
}
