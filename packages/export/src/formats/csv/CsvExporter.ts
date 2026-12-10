import { failure, success, type Result } from "@worksuite-360/core";
import type { ExportArtifact, IExporter } from "../../contracts";
import { ExportError } from "../../errors/ExportError";
import { generateExportFileName } from "../../infrastructure/FileNameGenerator";
import { CsvSerializer } from "./CsvSerializer";
import { CsvValidator } from "./CsvValidator";
import type { CsvExportOptions, CsvTableInput } from "./types";

export class CsvExporter implements IExporter<CsvTableInput, CsvExportOptions> {
  public readonly format = "csv" as const;
  public readonly mimeType = "text/csv;charset=utf-8";
  public readonly extension = "csv";

  constructor(
    private readonly validator = new CsvValidator(),
    private readonly serializer = new CsvSerializer(),
  ) {}

  public async export(
    data: CsvTableInput,
    options: CsvExportOptions = {},
  ): Promise<Result<ExportArtifact, ExportError>> {
    if (options.signal?.aborted) {
      return failure(
        new ExportError({
          code: "EXPORT_ABORTED",
          message: "CSV dışa aktarma işlemi iptal edildi.",
        }),
      );
    }

    const validation = this.validator.validate(data, options);
    if (!validation.valid) {
      return failure(
        new ExportError({
          code: "EXPORT_VALIDATION_ERROR",
          message:
            validation.errors[0]?.message ?? "CSV verisi doğrulanamadı.",
          issues: validation.errors,
        }),
      );
    }

    const content = this.serializer.serialize(data, options);
    const fileName = generateExportFileName({
      baseName: options.fileNameBase || "liste",
      extension: this.extension,
      includeDate: !options.fileNameBase,
    });

    return success({
      format: this.format,
      fileName,
      mimeType: this.mimeType,
      extension: this.extension,
      content,
      recordCount: data.rows.length,
      warnings: validation.warnings,
      metadata: {
        exportedAt: new Date().toISOString(),
        sourceModule: options.sourceModule,
        delimiter: options.delimiter ?? ";",
        includeBom: options.includeBom ?? true,
      },
    });
  }
}
