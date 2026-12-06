import type { ValidationIssue } from "@worksuite-360/core";
import type {
  ExportValidationResult,
  ExportWarning,
  IExportValidator,
} from "../../contracts";
import type { OdsExportInput, OdsSheetInput } from "./types";

export function normalizeOdsSheets(input: OdsExportInput): OdsSheetInput[] {
  if ("sheets" in input && Array.isArray(input.sheets)) {
    return input.sheets;
  }
  return [input as OdsSheetInput];
}

export class OdsValidator implements IExportValidator<OdsExportInput> {
  public validate(input: OdsExportInput): ExportValidationResult {
    const errors: ValidationIssue[] = [];
    const warnings: ExportWarning[] = [];

    if (!input || typeof input !== "object") {
      errors.push({
        field: "workbook",
        code: "INVALID_ODS_INPUT",
        message: "ODS çalışma kitabı verisi geçersiz.",
      });
      return { valid: false, errors, warnings };
    }

    const sheets = normalizeOdsSheets(input);
    if (sheets.length === 0) {
      errors.push({
        field: "sheets",
        code: "EMPTY_ODS_SHEETS",
        message: "ODS dosyası için en az bir çalışma sayfası gereklidir.",
      });
      return { valid: false, errors, warnings };
    }

    sheets.forEach((sheet, idx) => {
      const prefix = `sheets[${idx}]`;
      if (!sheet.name || !sheet.name.trim()) {
        errors.push({
          field: `${prefix}.name`,
          code: "MISSING_SHEET_NAME",
          message: `${idx + 1}. sayfa için sayfa adı zorunludur.`,
        });
      }
      const activeCols = (sheet.columns ?? []).filter((c) => c.include !== false);
      if (activeCols.length === 0) {
        errors.push({
          field: `${prefix}.columns`,
          code: "NO_ACTIVE_COLUMNS",
          message: `${sheet.name || idx + 1}: En az bir aktif kolon bulunmalıdır.`,
        });
      }
      if (!sheet.rows || sheet.rows.length === 0) {
        warnings.push({
          field: `${prefix}.rows`,
          code: "EMPTY_SHEET_ROWS",
          message: `${sheet.name || idx + 1}: Veri satırı bulunmuyor.`,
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
