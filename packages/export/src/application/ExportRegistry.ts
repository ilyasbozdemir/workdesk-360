import { failure, success, type Result } from "@worksuite-360/core";
import type { ExportFormat, IExporter } from "../contracts";
import { ExportError } from "../errors/ExportError";

/**
 * Kayıtlı exporter implementasyonlarını format anahtarına göre yöneten merkezi defter.
 */
export class ExportRegistry {
  private readonly exporters = new Map<string, IExporter<unknown, unknown>>();

  private normalizeFormat(format: string): string {
    return String(format ?? "").trim().toLowerCase();
  }

  public register<TData, TOptions>(
    exporter: IExporter<TData, TOptions>,
  ): this {
    const key = this.normalizeFormat(exporter.format);
    if (!key) {
      throw new ExportError({
        code: "EXPORT_VALIDATION_ERROR",
        message: "Exporter format adı boş olamaz.",
      });
    }
    if (this.exporters.has(key)) {
      throw new ExportError({
        code: "EXPORTER_ALREADY_REGISTERED",
        message: `'${key}' formatı için zaten bir exporter kayıtlı.`,
      });
    }
    this.exporters.set(key, exporter as IExporter<unknown, unknown>);
    return this;
  }

  public has(format: ExportFormat): boolean {
    return this.exporters.has(this.normalizeFormat(format));
  }

  public get(format: ExportFormat): Result<IExporter<unknown, unknown>, ExportError> {
    const key = this.normalizeFormat(format);
    const exporter = this.exporters.get(key);
    if (!exporter) {
      return failure(
        new ExportError({
          code: "EXPORTER_NOT_FOUND",
          message: `'${format}' formatı için kayıtlı exporter bulunamadı.`,
        }),
      );
    }
    return success(exporter);
  }

  public listFormats(): ExportFormat[] {
    return Array.from(this.exporters.keys());
  }
}
