import {
  ExportError,
  failure,
  success,
  type ExportArtifact,
  type FileDeliveryOptions,
  type FileDeliveryResult,
  type IFileDeliveryAdapter,
  type Result,
} from '@worksuite-360/export'

/**
 * Renderer sürecinden Electron Main sürecindeki `export:save-file` kanalına
 * güvenli IPC köprüsü üzerinden dosya teslimatı yapar.
 */
export class ElectronFileAdapter implements IFileDeliveryAdapter {
  public async deliver(
    artifact: ExportArtifact,
    options?: Partial<FileDeliveryOptions>,
  ): Promise<Result<FileDeliveryResult, ExportError>> {
    try {
      const isBinary = artifact.content instanceof Uint8Array
      const payload = {
        fileName: options?.suggestedFileName || artifact.fileName,
        extension: artifact.extension,
        mimeType: artifact.mimeType,
        isBinary,
        content: isBinary
          ? Array.from(artifact.content as Uint8Array)
          : String(artifact.content),
      }

      const res = (await window.electron.ipcRenderer.invoke(
        'export:save-file',
        payload,
      )) as {
        success?: boolean
        canceled?: boolean
        filePath?: string
        bytesWritten?: number
        error?: string
      }

      if (res?.canceled) {
        return success({
          delivered: false,
          canceled: true,
        })
      }

      if (!res?.success) {
        return failure(
          new ExportError({
            code: 'EXPORT_DELIVERY_ERROR',
            message: res?.error || 'Dosya kaydedilemedi.',
          }),
        )
      }

      return success({
        delivered: true,
        location: res.filePath,
        bytesWritten: res.bytesWritten,
      })
    } catch (error) {
      return failure(
        new ExportError({
          code: 'EXPORT_DELIVERY_ERROR',
          message: 'Electron dosya kaydetme isteği başarısız oldu.',
          cause: error,
        }),
      )
    }
  }
}
