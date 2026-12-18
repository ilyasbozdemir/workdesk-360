import type { ValidationIssue } from "@worksuite-360/core";
import type {
  ExportValidationResult,
  ExportWarning,
  IExportValidator,
} from "../../contracts";

function hasCircularReference(
  value: unknown,
  seen = new WeakSet<object>(),
): boolean {
  if (value === null || typeof value !== "object") return false;
  if (value instanceof Date) return false;
  if (seen.has(value)) return true;
  seen.add(value);

  if (Array.isArray(value)) {
    return value.some((item) => hasCircularReference(item, seen));
  }

  for (const val of Object.values(value as Record<string, unknown>)) {
    if (hasCircularReference(val, seen)) return true;
  }
  return false;
}

export class JsonValidator implements IExportValidator<unknown> {
  public validate(data: unknown): ExportValidationResult {
    const errors: ValidationIssue[] = [];
    const warnings: ExportWarning[] = [];

    if (data === undefined || typeof data === "function" || typeof data === "symbol") {
      errors.push({
        field: "data",
        code: "INVALID_JSON_DATA",
        message: "JSON olarak dışa aktarılamayacak bir veri türü verildi.",
      });
      return { valid: false, errors, warnings };
    }

    if (hasCircularReference(data)) {
      errors.push({
        field: "data",
        code: "CIRCULAR_REFERENCE",
        message: "JSON verisinde döngüsel nesne referansı tespit edildi.",
      });
    }

    if (Array.isArray(data) && data.length === 0) {
      warnings.push({
        field: "data",
        code: "EMPTY_JSON_ARRAY",
        message: "Boş kayıt listesi JSON zarfı içinde dışa aktarılacak.",
      });
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
    };
  }
}
