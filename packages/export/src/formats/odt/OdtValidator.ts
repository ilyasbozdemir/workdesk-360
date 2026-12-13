import type { ValidationIssue } from "@worksuite-360/core";
import type {
  ExportValidationResult,
  ExportWarning,
  IExportValidator,
} from "../../contracts";
import type { OdtDocumentInput } from "./types";

export class OdtValidator implements IExportValidator<OdtDocumentInput> {
  public validate(input: OdtDocumentInput): ExportValidationResult {
    const errors: ValidationIssue[] = [];
    const warnings: ExportWarning[] = [];

    if (!input || typeof input !== "object") {
      errors.push({
        field: "document",
        code: "INVALID_ODT_DOCUMENT",
        message: "ODT belge verisi geçersiz.",
      });
      return { valid: false, errors, warnings };
    }

    if (!input.title || !input.title.trim()) {
      errors.push({
        field: "title",
        code: "MISSING_ODT_TITLE",
        message: "ODT belgesi için başlık zorunludur.",
      });
    }

    if (!Array.isArray(input.sections) || input.sections.length === 0) {
      warnings.push({
        field: "sections",
        code: "EMPTY_ODT_SECTIONS",
        message: "Belge bölümü bulunmuyor; yalnızca başlık yazılacak.",
      });
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
    };
  }
}
