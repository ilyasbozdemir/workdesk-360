import { failure, success, type Result } from "@worksuite-360/core";
import type { ExportArtifact, IExporter } from "../../contracts";
import { ExportError } from "../../errors/ExportError";
import { generateExportFileName } from "../../infrastructure/FileNameGenerator";
import { ODT_MIME_TYPE, OdtSerializer } from "./OdtSerializer";
import { OdtValidator } from "./OdtValidator";
import type { OdtDocumentInput, OdtExportOptions } from "./types";

export class OdtExporter
  implements IExporter<OdtDocumentInput, OdtExportOptions>
{
  public readonly format = "odt" as const;
  public readonly mimeType = ODT_MIME_TYPE;
  public readonly extension = "odt";

  constructor(
    private readonly validator = new OdtValidator(),
    private readonly serializer = new OdtSerializer(),
  ) {}

  public async export(
    data: OdtDocumentInput,
    options: OdtExportOptions = {},
  ): Promise<Result<ExportArtifact, ExportError>> {
    if (options.signal?.aborted) {
      return failure(
        new ExportError({
          code: "EXPORT_ABORTED",
          message: "ODT dışa aktarma işlemi iptal edildi.",
        }),
      );
    }

    const validation = this.validator.validate(data);
    if (!validation.valid) {
      return failure(
        new ExportError({
          code: "EXPORT_VALIDATION_ERROR",
          message:
            validation.errors[0]?.message ?? "ODT belgesi doğrulanamadı.",
          issues: validation.errors,
        }),
      );
    }

    const bytes = await this.serializer.serialize(data, options);
    const fileName = generateExportFileName({
      baseName: options.fileNameBase || data.title || "belge",
      extension: this.extension,
    });

    return success({
      format: this.format,
      fileName,
      mimeType: this.mimeType,
      extension: this.extension,
      content: bytes,
      recordCount: data.sections?.length ?? 0,
      warnings: validation.warnings,
      metadata: {
        exportedAt: new Date().toISOString(),
        sourceModule: options.sourceModule,
        odfVersion: "1.2",
      },
    });
  }
}
