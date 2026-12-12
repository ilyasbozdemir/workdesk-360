import type { Result } from "@worksuite-360/core";
import type { ExportError } from "../errors/ExportError";
import type { ExportArtifact, ExportFormat } from "./ExportTypes";

export interface IExporter<TData = unknown, TOptions = unknown> {
  readonly format: ExportFormat;
  readonly mimeType: string;
  readonly extension: string;

  export(
    data: TData,
    options?: TOptions,
  ): Promise<Result<ExportArtifact, ExportError>>;
}
