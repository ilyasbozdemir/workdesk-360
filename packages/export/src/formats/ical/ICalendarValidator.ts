import type { ValidationIssue } from "@worksuite-360/core";
import type {
  ExportValidationResult,
  ExportWarning,
  IExportValidator,
} from "../../contracts";
import type { ICalendarEventInput } from "./types";

function isValidDateInput(val: string | Date | undefined): boolean {
  if (!val) return false;
  if (val instanceof Date) return !Number.isNaN(val.getTime());
  const trimmed = String(val).trim();
  if (!trimmed) return false;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return true;
  const parsed = new Date(trimmed);
  return !Number.isNaN(parsed.getTime());
}

export class ICalendarValidator
  implements IExportValidator<ICalendarEventInput[]>
{
  public validate(events: ICalendarEventInput[]): ExportValidationResult {
    const errors: ValidationIssue[] = [];
    const warnings: ExportWarning[] = [];

    if (!Array.isArray(events)) {
      errors.push({
        field: "events",
        code: "INVALID_EVENTS",
        message: "Takvim etkinlikleri dizi olmalıdır.",
      });
      return { valid: false, errors, warnings };
    }

    if (events.length === 0) {
      warnings.push({
        field: "events",
        code: "EMPTY_ICAL_LIST",
        message: "Dışa aktarılacak takvim etkinliği bulunamadı.",
      });
    }

    const seenUids = new Set<string>();
    events.forEach((ev, index) => {
      const prefix = `events[${index}]`;
      if (!ev.uid || !ev.uid.trim()) {
        errors.push({
          field: `${prefix}.uid`,
          code: "MISSING_UID",
          message: `${index + 1}. etkinlik için kalıcı UID zorunludur.`,
        });
      } else if (seenUids.has(ev.uid.trim())) {
        warnings.push({
          field: `${prefix}.uid`,
          code: "DUPLICATE_UID",
          message: `Tekrarlanan UID tespit edildi: ${ev.uid}`,
        });
      } else {
        seenUids.add(ev.uid.trim());
      }

      if (!ev.summary || !ev.summary.trim()) {
        errors.push({
          field: `${prefix}.summary`,
          code: "MISSING_SUMMARY",
          message: `${index + 1}. etkinlik için başlık (SUMMARY) zorunludur.`,
        });
      }

      if (!isValidDateInput(ev.dtStart)) {
        errors.push({
          field: `${prefix}.dtStart`,
          code: "INVALID_DTSTART",
          message: `${index + 1}. etkinlik için geçerli bir başlangıç tarihi (DTSTART) zorunludur.`,
        });
      }

      if (ev.dtEnd !== undefined && !isValidDateInput(ev.dtEnd)) {
        errors.push({
          field: `${prefix}.dtEnd`,
          code: "INVALID_DTEND",
          message: `${index + 1}. etkinlik için bitiş tarihi (DTEND) geçersiz.`,
        });
      }
    });

    return {
      valid: errors.length === 0,
      errors,
      warnings,
    };
  }
}
