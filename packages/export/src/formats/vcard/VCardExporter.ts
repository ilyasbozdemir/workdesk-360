import { failure, success, type Result } from "@worksuite-360/core";
import type { ExportArtifact, IExporter } from "../../contracts";
import { ExportError } from "../../errors/ExportError";
import { generateExportFileName } from "../../infrastructure/FileNameGenerator";
import { VCardSerializer } from "./VCardSerializer";
import { VCardValidator } from "./VCardValidator";
import type { VCardContact, VCardExportOptions } from "./types";

export class VCardExporter
  implements IExporter<VCardContact | VCardContact[], VCardExportOptions>
{
  public readonly format = "vcard" as const;
  public readonly mimeType = "text/vcard;charset=utf-8";
  public readonly extension = "vcf";

  constructor(
    private readonly validator = new VCardValidator(),
    private readonly serializer = new VCardSerializer(),
  ) {}

  public async export(
    data: VCardContact | VCardContact[],
    options: VCardExportOptions = {},
  ): Promise<Result<ExportArtifact, ExportError>> {
    if (options.signal?.aborted) {
      return failure(
        new ExportError({
          code: "EXPORT_ABORTED",
          message: "vCard dışa aktarma işlemi iptal edildi.",
        }),
      );
    }

    const validation = this.validator.validate(data);
    if (!validation.valid) {
      return failure(
        new ExportError({
          code: "EXPORT_VALIDATION_ERROR",
          message:
            validation.errors[0]?.message ?? "vCard verisi doğrulanamadı.",
          issues: validation.errors,
        }),
      );
    }

    const contacts = Array.isArray(data) ? data : [data];
    const version = options.version ?? "4.0";
    const content = this.serializer.serialize(contacts, version);
    const defaultBase =
      contacts.length === 1
        ? contacts[0].formattedName
        : "iletisim-kartlari";

    const fileName = generateExportFileName({
      baseName: options.fileNameBase || defaultBase,
      extension: this.extension,
    });

    return success({
      format: this.format,
      fileName,
      mimeType: this.mimeType,
      extension: this.extension,
      content,
      recordCount: contacts.length,
      warnings: validation.warnings,
      metadata: {
        exportedAt: new Date().toISOString(),
        sourceModule: options.sourceModule,
        vcardVersion: version,
      },
    });
  }
}
