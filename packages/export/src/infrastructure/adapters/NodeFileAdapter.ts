import { failure, success, type Result } from "@worksuite-360/core";
import type {
  ExportArtifact,
  FileDeliveryOptions,
  FileDeliveryResult,
  IFileDeliveryAdapter,
} from "../../contracts";
import { ExportError } from "../../errors/ExportError";
import { sanitizeFileNameSegment } from "../FileNameGenerator";

export interface NodeFsLike {
  mkdir(path: string, options?: { recursive?: boolean }): Promise<unknown>;
  writeFile(
    path: string,
    data: string | Uint8Array,
    encoding?: "utf8",
  ): Promise<void>;
}

/**
 * Node.js dosya sistemi adaptörü.
 * `@worksuite-360/export` paketini doğrudan `node:fs` bağımlılığından ayrıştırmak için
 * `fs` implementasyonu constructor üzerinden enjekte edilir.
 */
export class NodeFileAdapter implements IFileDeliveryAdapter {
  constructor(
    private readonly fs: NodeFsLike,
    private readonly defaultDirectory: string,
  ) {}

  public async deliver(
    artifact: ExportArtifact,
    options?: Partial<FileDeliveryOptions>,
  ): Promise<Result<FileDeliveryResult, ExportError>> {
    const targetDir = (options?.directory || this.defaultDirectory || "").trim();
    if (!targetDir) {
      return failure(
        new ExportError({
          code: "EXPORT_DELIVERY_ERROR",
          message: "Hedef dosya dizini belirtilmedi.",
        }),
      );
    }

    const ext = artifact.extension.replace(/^\.+/, "").toLowerCase();
    const rawName = options?.suggestedFileName || artifact.fileName;
    const base = rawName.toLowerCase().endsWith(`.${ext}`)
      ? rawName.slice(0, -(ext.length + 1))
      : rawName;
    const safeFileName = `${sanitizeFileNameSegment(base)}.${ext}`;

    const sep = targetDir.includes("\\") ? "\\" : "/";
    const cleanDir = targetDir.replace(/[/\\]+$/, "");
    const fullPath = `${cleanDir}${sep}${safeFileName}`;

    try {
      await this.fs.mkdir(cleanDir, { recursive: true });
      if (typeof artifact.content === "string") {
        await this.fs.writeFile(fullPath, artifact.content, "utf8");
      } else {
        await this.fs.writeFile(fullPath, artifact.content);
      }

      const bytesWritten =
        typeof artifact.content === "string"
          ? new TextEncoder().encode(artifact.content).length
          : artifact.content.byteLength;

      return success({
        delivered: true,
        location: fullPath,
        bytesWritten,
      });
    } catch (error) {
      return failure(
        new ExportError({
          code: "EXPORT_DELIVERY_ERROR",
          message: "Dosya diske yazılamadı.",
          cause: error,
        }),
      );
    }
  }
}
