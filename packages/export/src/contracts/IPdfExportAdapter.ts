import type { Result } from "@worksuite-360/core";
import type { ExportError } from "../errors/ExportError";

export interface PdfRenderRequest {
  title?: string;
  html?: string;
  templateId?: string;
  data?: unknown;
  pageSize?: "A4" | "A3";
  landscape?: boolean;
  metadata?: Record<string, unknown>;
}

/**
 * Uygulamaların mevcut PDF altyapısını (ör. Electron printToPDF veya @temin360/pdf-generator)
 * `@worksuite-360/export` paketine bağımlılık yönünü bozmadan bağlamak için kullandığı port.
 */
export interface IPdfRendererAdapter {
  renderPdf(
    request: PdfRenderRequest,
  ): Promise<Result<Uint8Array, ExportError>>;
}
