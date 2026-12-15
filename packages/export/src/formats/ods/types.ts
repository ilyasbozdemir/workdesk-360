import type { ExportOptionsBase } from "../../contracts";

export interface OdsColumnDef {
  key: string;
  header: string;
  type?: "string" | "number" | "date" | "boolean";
  include?: boolean;
}

export interface OdsSheetInput {
  name: string;
  columns: OdsColumnDef[];
  rows: Record<string, unknown>[];
}

export interface OdsWorkbookInput {
  title?: string;
  sheets: OdsSheetInput[];
}

export type OdsExportInput = OdsSheetInput | OdsWorkbookInput;

export interface OdsExportOptions extends ExportOptionsBase {
  creator?: string;
}
