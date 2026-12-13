import { failure, success, type Result } from "@worksuite-360/core";
import type {
  ExportArtifact,
  ExportFormat,
  ExportOptionsBase,
  FileDeliveryOptions,
  FileDeliveryResult,
  IExportAuditPort,
  IFileDeliveryAdapter,
} from "../contracts";
import { ExportError } from "../errors/ExportError";
import { ExportRegistry } from "./ExportRegistry";

export interface ExportRequest<TData = unknown, TOptions = unknown> {
  format: ExportFormat;
  data: TData;
  options?: TOptions & ExportOptionsBase;
  actorId?: string;
}

export interface ExportAndDeliverResult {
  artifact: ExportArtifact;
  delivery: FileDeliveryResult;
}

/**
 * WorkDesk 360 ortak dışa aktarma orkestratörü.
 * Veritabanı veya runtime API'lerinden bağımsızdır; format üretimini ExportRegistry'e,
 * dosya teslimatını IFileDeliveryAdapter'a ve denetim kaydını IExportAuditPort'a delege eder.
 */
export class ExportService {
  constructor(
    private readonly registry: ExportRegistry,
    private readonly fileAdapter?: IFileDeliveryAdapter,
    private readonly auditPort?: IExportAuditPort,
  ) {}

  public async export<TData = unknown, TOptions = unknown>(
    request: ExportRequest<TData, TOptions>,
  ): Promise<Result<ExportArtifact, ExportError>> {
    if (request.options?.signal?.aborted) {
      return failure(
        new ExportError({
          code: "EXPORT_ABORTED",
          message: "Dışa aktarma işlemi iptal edildi.",
        }),
      );
    }

    const exporterResult = this.registry.get(request.format);
    if (!exporterResult.success) {
      await this.tryAudit({
        format: request.format,
        sourceModule: request.options?.sourceModule,
        recordCount: 0,
        fileName: "",
        success: false,
        exportedAt: new Date().toISOString(),
        errorMessage: exporterResult.error.message,
        actorId: request.actorId,
      });
      return exporterResult;
    }

    const result = await exporterResult.data.export(
      request.data,
      request.options,
    );

    if (result.success) {
      await this.tryAudit({
        format: result.data.format,
        sourceModule:
          request.options?.sourceModule ?? result.data.metadata.sourceModule,
        recordCount: result.data.recordCount,
        fileName: result.data.fileName,
        success: true,
        exportedAt: result.data.metadata.exportedAt,
        actorId: request.actorId,
      });
    } else {
      await this.tryAudit({
        format: request.format,
        sourceModule: request.options?.sourceModule,
        recordCount: 0,
        fileName: "",
        success: false,
        exportedAt: new Date().toISOString(),
        errorMessage: result.error.message,
        actorId: request.actorId,
      });
    }

    return result;
  }

  public async exportAndDeliver<TData = unknown, TOptions = unknown>(
    request: ExportRequest<TData, TOptions>,
    deliveryOptions?: Partial<FileDeliveryOptions>,
  ): Promise<Result<ExportAndDeliverResult, ExportError>> {
    if (!this.fileAdapter) {
      return failure(
        new ExportError({
          code: "EXPORT_DELIVERY_ERROR",
          message: "Dosya teslimat adaptörü (IFileDeliveryAdapter) yapılandırılmamış.",
        }),
      );
    }

    const artifactResult = await this.export(request);
    if (!artifactResult.success) {
      return artifactResult;
    }

    const deliveryResult = await this.fileAdapter.deliver(
      artifactResult.data,
      deliveryOptions,
    );
    if (!deliveryResult.success) {
      return deliveryResult;
    }

    return success({
      artifact: artifactResult.data,
      delivery: deliveryResult.data,
    });
  }

  private async tryAudit(
    entry: Parameters<IExportAuditPort["recordExport"]>[0],
  ): Promise<void> {
    if (!this.auditPort) return;
    try {
      await this.auditPort.recordExport(entry);
    } catch {
      // Audit hatası başarılı dışa aktarmayı bozmamalıdır
    }
  }
}
