import { failure, success, type Result } from "@worksuite-360/core";
import type {
  ExportArtifact,
  FileDeliveryOptions,
  FileDeliveryResult,
  IFileDeliveryAdapter,
} from "../../contracts";
import { ExportError } from "../../errors/ExportError";
import { sanitizeFileNameSegment } from "../FileNameGenerator";

export type BrowserDownloadFn = (
  fileName: string,
  mimeType: string,
  content: string | Uint8Array,
) => void;

/**
 * Tarayıcı ortamı için indirme adaptörü.
 * Test edilebilirlik için `downloadFn` enjekte edilebilir; varsayılan olarak
 * DOM API'lerine globalThis üzerinden güvenli şekilde erişir.
 */
export class BrowserFileAdapter implements IFileDeliveryAdapter {
  constructor(private readonly downloadFn?: BrowserDownloadFn) {}

  public async deliver(
    artifact: ExportArtifact,
    options?: Partial<FileDeliveryOptions>,
  ): Promise<Result<FileDeliveryResult, ExportError>> {
    const targetName = this.buildSafeFileName(
      options?.suggestedFileName || artifact.fileName,
      artifact.extension,
    );

    if (this.downloadFn) {
      this.downloadFn(targetName, artifact.mimeType, artifact.content);
      return success({
        delivered: true,
        location: targetName,
      });
    }

    const g = globalThis as unknown as {
      document?: {
        createElement: (tag: string) => {
          href: string;
          download: string;
          click: () => void;
          remove?: () => void;
        };
        body?: { appendChild: (node: unknown) => void };
      };
      Blob?: new (
        parts: Array<string | ArrayBuffer>,
        opts: { type: string },
      ) => unknown;
      URL?: {
        createObjectURL: (blob: unknown) => string;
        revokeObjectURL: (url: string) => void;
      };
    };

    if (!g.document || !g.Blob || !g.URL) {
      return failure(
        new ExportError({
          code: "EXPORT_DELIVERY_ERROR",
          message: "Tarayıcı indirme API'leri bu çalışma ortamında mevcut değil.",
        }),
      );
    }

    try {
      const part: string | ArrayBuffer =
        typeof artifact.content === "string"
          ? artifact.content
          : Uint8Array.from(artifact.content).buffer;
      const blob = new g.Blob([part], { type: artifact.mimeType });
      const url = g.URL.createObjectURL(blob);
      const anchor = g.document.createElement("a");
      anchor.href = url;
      anchor.download = targetName;
      g.document.body?.appendChild(anchor);
      anchor.click();
      anchor.remove?.();
      g.URL.revokeObjectURL(url);

      return success({
        delivered: true,
        location: targetName,
      });
    } catch (error) {
      return failure(
        new ExportError({
          code: "EXPORT_DELIVERY_ERROR",
          message: "Tarayıcı üzerinden dosya indirilemedi.",
          cause: error,
        }),
      );
    }
  }

  private buildSafeFileName(rawName: string, extension: string): string {
    const ext = extension.replace(/^\.+/, "").toLowerCase();
    const base = rawName.toLowerCase().endsWith(`.${ext}`)
      ? rawName.slice(0, -(ext.length + 1))
      : rawName;
    return `${sanitizeFileNameSegment(base)}.${ext}`;
  }
}
