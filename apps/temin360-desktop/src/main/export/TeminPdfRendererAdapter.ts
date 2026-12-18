import {
  ExportError,
  failure,
  success,
  type IPdfRendererAdapter,
  type PdfRenderRequest,
  type Result,
} from '@worksuite-360/export'
import { renderPdfBuffer } from '../pdfService'

/**
 * TEMİN 360 mevcut Electron `printToPDF` altyapısını `@worksuite-360/export`
 * platformunun `IPdfRendererAdapter` portuna bağlar.
 */
export class TeminPdfRendererAdapter implements IPdfRendererAdapter {
  public async renderPdf(
    request: PdfRenderRequest,
  ): Promise<Result<Uint8Array, ExportError>> {
    if (!request.html) {
      return failure(
        new ExportError({
          code: 'EXPORT_VALIDATION_ERROR',
          message: 'Electron PDF adaptörü için HTML içeriği gereklidir.',
        }),
      )
    }

    try {
      const buffer = await renderPdfBuffer(request.html)
      return success(new Uint8Array(buffer))
    } catch (error) {
      return failure(
        new ExportError({
          code: 'EXPORT_SERIALIZATION_ERROR',
          message: 'PDF oluşturulurken hata oluştu.',
          cause: error,
        }),
      )
    }
  }
}
