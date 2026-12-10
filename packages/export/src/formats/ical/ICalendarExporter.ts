import { failure, success, type Result } from "@worksuite-360/core";
import type { ExportArtifact, IExporter } from "../../contracts";
import { ExportError } from "../../errors/ExportError";
import { generateExportFileName } from "../../infrastructure/FileNameGenerator";
import { ICalendarSerializer } from "./ICalendarSerializer";
import { ICalendarValidator } from "./ICalendarValidator";
import type { ICalendarEventInput, ICalendarExportOptions } from "./types";

export class ICalendarExporter
  implements IExporter<ICalendarEventInput[], ICalendarExportOptions>
{
  public readonly format = "ical" as const;
  public readonly mimeType = "text/calendar;charset=utf-8";
  public readonly extension = "ics";

  constructor(
    private readonly validator = new ICalendarValidator(),
    private readonly serializer = new ICalendarSerializer(),
  ) {}

  public async export(
    data: ICalendarEventInput[],
    options: ICalendarExportOptions = {},
  ): Promise<Result<ExportArtifact, ExportError>> {
    if (options.signal?.aborted) {
      return failure(
        new ExportError({
          code: "EXPORT_ABORTED",
          message: "iCalendar dışa aktarma işlemi iptal edildi.",
        }),
      );
    }

    const validation = this.validator.validate(data);
    if (!validation.valid) {
      return failure(
        new ExportError({
          code: "EXPORT_VALIDATION_ERROR",
          message:
            validation.errors[0]?.message ?? "Takvim verisi doğrulanamadı.",
          issues: validation.errors,
        }),
      );
    }

    const content = this.serializer.serialize(data, options);
    const fileName = generateExportFileName({
      baseName: options.fileNameBase || "takvim",
      extension: this.extension,
      includeDate: !options.fileNameBase,
    });

    return success({
      format: this.format,
      fileName,
      mimeType: this.mimeType,
      extension: this.extension,
      content,
      recordCount: data.length,
      warnings: validation.warnings,
      metadata: {
        exportedAt: new Date().toISOString(),
        sourceModule: options.sourceModule,
        timezone: options.timezone || "Europe/Istanbul",
      },
    });
  }
}
