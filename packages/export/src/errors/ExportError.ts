import { AppError, type ValidationIssue } from "@worksuite-360/core";

export type ExportErrorCode =
  | "EXPORT_VALIDATION_ERROR"
  | "EXPORTER_NOT_FOUND"
  | "EXPORTER_ALREADY_REGISTERED"
  | "EXPORT_SERIALIZATION_ERROR"
  | "EXPORT_ABORTED"
  | "EXPORT_DELIVERY_ERROR"
  | "PDF_ADAPTER_NOT_CONFIGURED";

export interface ExportErrorOptions {
  code: ExportErrorCode;
  message: string;
  issues?: ValidationIssue[];
  cause?: unknown;
  details?: Record<string, unknown>;
}

/**
 * WorkDesk 360 Export Platform genel hata sınıfı.
 * `@worksuite-360/core` AppError hiyerarşisini genişletir.
 */
export class ExportError extends AppError {
  public readonly issues: ValidationIssue[];

  constructor(options: ExportErrorOptions) {
    super({
      code: options.code,
      message: options.message,
      cause: options.cause,
      details: options.details,
    });
    this.issues = options.issues ?? [];
  }
}
