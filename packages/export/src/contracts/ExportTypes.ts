import type { ValidationIssue } from "@worksuite-360/core";

export type KnownExportFormat =
  | "vcard"
  | "ical"
  | "csv"
  | "json"
  | "pdf"
  | "odt"
  | "ods";

export type ExportFormat = KnownExportFormat | (string & {});

export interface ExportWarning {
  field?: string;
  code: string;
  message: string;
}

export interface ExportValidationResult {
  valid: boolean;
  errors: ValidationIssue[];
  warnings: ExportWarning[];
}

export interface ExportMetadata {
  exportedAt: string;
  sourceModule?: string;
  schemaVersion?: string;
  [key: string]: unknown;
}

export interface ExportArtifact {
  readonly format: ExportFormat;
  readonly fileName: string;
  readonly mimeType: string;
  readonly extension: string;
  readonly content: string | Uint8Array;
  readonly recordCount: number;
  readonly warnings: ExportWarning[];
  readonly metadata: ExportMetadata;
}

export interface ExportOptionsBase {
  fileNameBase?: string;
  sourceModule?: string;
  signal?: AbortSignal;
}

export interface FileDeliveryOptions {
  suggestedFileName?: string;
  mimeType: string;
  extension: string;
  directory?: string;
}

export interface FileDeliveryResult {
  delivered: boolean;
  canceled?: boolean;
  location?: string;
  bytesWritten?: number;
}
