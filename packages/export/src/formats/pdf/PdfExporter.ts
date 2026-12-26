import { failure, success, type Result } from "@worksuite-360/core";
import type {
  ExportArtifact,
  IExporter,
  IPdfRendererAdapter,
} from "../../contracts";
import { ExportError } from "../../errors/ExportError";
import { generateExportFileName } from "../../infrastructure/FileNameGenerator";
import type { PdfExportInput, PdfExportOptions } from "./types";

/**
 * Ortak PDF exporter. Doğrudan Electron veya `@temin360/pdf-generator` bilmez;
 * enjekte edilen `IPdfRendererAdapter` üzerinden çıktı üretir.
 */
export class PdfExporter implements IExporter<PdfExportInput, PdfExportOptions> {
  public readonly format = "pdf" as const;
  public readonly mimeType = "application/pdf";
  public readonly extension = "pdf";

  constructor(private readonly adapter?: IPdfRendererAdapter) {}

  public async export(
    data: PdfExportInput,
    options: PdfExportOptions = {},
  ): Promise<Result<ExportArtifact, ExportError>> {
    if (options.signal?.aborted) {
      return failure(
        new ExportError({
          code: "EXPORT_ABORTED",
          message: "PDF dışa aktarma işlemi iptal edildi.",
        }),
      );
    }

    if (!this.adapter) {
      return failure(
        new ExportError({
          code: "PDF_ADAPTER_NOT_CONFIGURED",
          message: "PDF oluşturucu adaptör (IPdfRendererAdapter) yapılandırılmamış.",
        }),
      );
    }

    if (!data || (!data.html && !data.templateId)) {
      return failure(
        new ExportError({
          code: "EXPORT_VALIDATION_ERROR",
          message: "PDF üretimi için html içeriği veya templateId zorunludur.",
          issues: [
            {
              field: "data",
              code: "MISSING_PDF_SOURCE",
              message: "html veya templateId belirtilmelidir.",
            },
          ],
        }),
      );
    }

    const rendered = await this.adapter.renderPdf({
      ...data,
      pageSize: data.pageSize ?? options.pageSize ?? "A4",
      landscape: data.landscape ?? options.landscape ?? false,
    });

    if (!rendered.success) {
      return rendered;
    }

    const fileName = generateExportFileName({
      baseName: options.fileNameBase || data.title || "rapor",
      extension: this.extension,
      includeDate: !options.fileNameBase && !data.title,
    });

    return success({
      format: this.format,
      fileName,
      mimeType: this.mimeType,
      extension: this.extension,
      content: rendered.data,
      recordCount: options.recordCount ?? 1,
      warnings: [],
      metadata: {
        exportedAt: new Date().toISOString(),
        sourceModule: options.sourceModule,
        pageSize: data.pageSize ?? options.pageSize ?? "A4",
      },
    });
  }
}
