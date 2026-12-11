import type { ExportFormat } from "./ExportTypes";

export interface ExportAuditEntry {
  format: ExportFormat;
  sourceModule?: string;
  recordCount: number;
  fileName: string;
  success: boolean;
  exportedAt: string;
  errorMessage?: string;
  actorId?: string;
}

export interface IExportAuditPort {
  recordExport(entry: ExportAuditEntry): Promise<void> | void;
}
