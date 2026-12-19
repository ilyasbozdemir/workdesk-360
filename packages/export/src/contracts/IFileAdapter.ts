import type { Result } from "@worksuite-360/core";
import type { ExportError } from "../errors/ExportError";
import type {
  ExportArtifact,
  FileDeliveryOptions,
  FileDeliveryResult,
} from "./ExportTypes";

export interface IFileDeliveryAdapter {
  deliver(
    artifact: ExportArtifact,
    options?: Partial<FileDeliveryOptions>,
  ): Promise<Result<FileDeliveryResult, ExportError>>;
}
