import type { ExportOptionsBase, PdfRenderRequest } from "../../contracts";

export interface PdfExportOptions extends ExportOptionsBase {
  pageSize?: "A4" | "A3";
  landscape?: boolean;
  recordCount?: number;
}

export type PdfExportInput = PdfRenderRequest;
