import type { ExportOptionsBase } from "../../contracts";

export interface JsonExportEnvelope<T = unknown> {
  schemaVersion: string;
  exportedAt: string;
  sourceModule: string;
  recordCount: number;
  data: T;
}

export interface JsonExportOptions extends ExportOptionsBase {
  schemaVersion?: string;
  prettyPrint?: boolean;
  indent?: number;
  excludedFields?: string[];
  exportedAt?: Date;
}
