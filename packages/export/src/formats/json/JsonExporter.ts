import { failure, success, type Result } from "@worksuite-360/core";
import type { ExportArtifact, IExporter } from "../../contracts";
import { ExportError } from "../../errors/ExportError";
import { generateExportFileName } from "../../infrastructure/FileNameGenerator";
import { JsonSerializer } from "./JsonSerializer";
import { JsonValidator } from "./JsonValidator";
import type { JsonExportOptions } from "./types";

export class JsonExporter implements IExporter<unknown, JsonExportOptions> {
  public readonly format = "json" as const;
  public readonly mimeType = "application/json;charset=utf-8";
  public readonly extension = "json";

  constructor(
    private readonly validator = new JsonValidator(),
    private readonly serializer = new JsonSerializer(),
  ) {}

  public async export(
    data: unknown,
    options: JsonExportOptions = {},
  ): Promise<Result<ExportArtifact, ExportError>> {
    if (options.signal?.aborted) {
      return failure(
        new ExportError({
          code: "EXPORT_ABORTED",
          message: "JSON dışa aktarma işlemi iptal edildi.",
        }),
      );
    }

    const validation = this.validator.validate(data);
    if (!validation.valid) {
      return failure(
        new ExportError({
          code: "EXPORT_VALIDATION_ERROR",
          message:
            validation.errors[0]?.message ?? "JSON verisi doğrulanamadı.",
          issues: validation.errors,
        }),
      );
    }

    const content = this.serializer.serialize(data, options);
    const recordCount = Array.isArray(data) ? data.length : 1;
    const fileName = generateExportFileName({
      baseName: options.fileNameBase || "veri-aktarim",
      extension: this.extension,
      includeDate: !options.fileNameBase,
    });

    return success({
      format: this.format,
      fileName,
      mimeType: this.mimeType,
      extension: this.extension,
      content,
      recordCount,
      warnings: validation.warnings,
      metadata: {
        exportedAt: (options.exportedAt ?? new Date()).toISOString(),
        sourceModule: options.sourceModule,
        schemaVersion: options.schemaVersion ?? "1.0",
      },
    });
  }
}
