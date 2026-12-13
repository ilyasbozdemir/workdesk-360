import type { ExportValidationResult } from "./ExportTypes";

export interface IExportValidator<TData = unknown, TOptions = unknown> {
  validate(data: TData, options?: TOptions): ExportValidationResult;
}
