import { failure, success, type Result } from "@worksuite-360/core";
import type { ExportArtifact, IExporter } from "../../contracts";
import { ExportError } from "../../errors/ExportError";
import { generateExportFileName } from "../../infrastructure/FileNameGenerator";
import { ODS_MIME_TYPE, OdsSerializer } from "./OdsSerializer";
import { normalizeOdsSheets, OdsValidator } from "./OdsValidator";
import type { OdsExportInput, OdsExportOptions } from "./types";

export class OdsExporter
  implements IExporter<OdsExportInput, OdsExportOptions>
{
  public readonly format = "ods" as const;
  public readonly mimeType = ODS_MIME_TYPE;
  public readonly extension = "ods";

  constructor(
    private readonly validator = new OdsValidator(),
    private readonly serializer = new OdsSerializer(),
  ) {}

  public async export(
    data: OdsExportInput,
    options: OdsExportOptions = {},
  ): Promise<Result<ExportArtifact, ExportError>> {
    if (options.signal?.aborted) {
      return failure(
        new ExportError({
          code: "EXPORT_ABORTED",
          message: "ODS dışa aktarma işlemi iptal edildi.",
        }),
      );
    }

    const validation = this.validator.validate(data);
    if (!validation.valid) {
      return failure(
        new ExportError({
          code: "EXPORT_VALIDATION_ERROR",
          message:
            validation.errors[0]?.message ?? "ODS tablosu doğrulanamadı.",
          issues: validation.errors,
        }),
      );
    }

    const bytes = await this.serializer.serialize(data, options);
    const sheets = normalizeOdsSheets(data);
    const totalRows = sheets.reduce((acc, s) => acc + (s.rows?.length ?? 0), 0);

    const fileName = generateExportFileName({
      baseName:
        options.fileNameBase ||
        ("title" in data && data.title) ||
        sheets[0]?.name ||
        "tablo",
      extension: this.extension,
    });

    return success({
      format: this.format,
      fileName,
      mimeType: this.mimeType,
      extension: this.extension,
      content: bytes,
      recordCount: totalRows,
      warnings: validation.warnings,
      metadata: {
        exportedAt: new Date().toISOString(),
        sourceModule: options.sourceModule,
        odfVersion: "1.2",
        sheetCount: sheets.length,
      },
    });
  }
}
