import type { ValidationIssue } from "@worksuite-360/core";
import type {
  ExportValidationResult,
  ExportWarning,
  IExportValidator,
} from "../../contracts";
import type { CsvExportOptions, CsvTableInput } from "./types";

export class CsvValidator
  implements IExportValidator<CsvTableInput, CsvExportOptions>
{
  public validate(
    input: CsvTableInput,
    options?: CsvExportOptions,
  ): ExportValidationResult {
    const errors: ValidationIssue[] = [];
    const warnings: ExportWarning[] = [];

    if (!input || !Array.isArray(input.columns) || !Array.isArray(input.rows)) {
      errors.push({
        field: "table",
        code: "INVALID_CSV_INPUT",
        message: "CSV çıktısı için kolonlar ve satırlar tanımlanmalıdır.",
      });
      return { valid: false, errors, warnings };
    }

    const activeColumns = input.columns.filter((col) => {
      if (col.include === false) return false;
      if (options?.selectedColumnKeys && options.selectedColumnKeys.length > 0) {
        return options.selectedColumnKeys.includes(col.key);
      }
      return true;
    });

    if (activeColumns.length === 0) {
      errors.push({
        field: "columns",
        code: "NO_ACTIVE_COLUMNS",
        message: "Dışa aktarılacak en az bir CSV kolonu seçilmelidir.",
      });
    }

    if (input.rows.length === 0) {
      warnings.push({
        field: "rows",
        code: "EMPTY_CSV_ROWS",
        message: "Yalnızca başlık satırı içeren boş CSV üretilecek.",
      });
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
    };
  }
}
