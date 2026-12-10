import type { ExportOptionsBase } from "../../contracts";

export interface CsvColumnDef {
  key: string;
  header: string;
  type?: "string" | "number" | "date" | "boolean";
  include?: boolean;
}

export interface CsvTableInput {
  columns: CsvColumnDef[];
  rows: Record<string, unknown>[];
}

export interface CsvExportOptions extends ExportOptionsBase {
  delimiter?: "," | ";" | "\t";
  includeBom?: boolean;
  preventFormulaInjection?: boolean;
  lineEnding?: "\r\n" | "\n";
  nullValue?: string;
  locale?: string;
  selectedColumnKeys?: string[];
}
