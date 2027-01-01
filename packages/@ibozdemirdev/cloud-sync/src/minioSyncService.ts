import fs from "node:fs";
import path from "node:path";

export interface MinIOConfig {
  endpoint: string;
  accessKey?: string;
  secretKey?: string;
  bucket?: string;
  region?: string;
  useSSL?: boolean;
}

export interface MinIOWorkspaceItem {
  key: string;
  fileName: string;
  size?: number;
  lastModified?: string;
}

export interface MinIOSyncOptions {
  defaultBucket?: string;
  fileExtension?: string;
}

export class MinIOSyncService {
  private readonly defaultBucket: string;
  private readonly fileExtension: string;

  constructor(options: MinIOSyncOptions = {}) {
    this.defaultBucket = options.defaultBucket ?? "workspace-backups";
    this.fileExtension = options.fileExtension ?? ".temin";
  }

  private formatEndpoint(url: string, useSSL = true): string {
    let clean = url.trim();
    if (!clean.startsWith("http://") && !clean.startsWith("https://")) {
      const isLoopback = /^(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(clean);
      clean = (useSSL && !isLoopback
        ? "https://"
        : isLoopback && !useSSL
        ? "http://"
        : "https://") + clean;
    }
    return clean.replace(/\/+$/, "");
  }

  private buildHeaders(
    config: MinIOConfig,
    extra: Record<string, string> = {},
  ): Record<string, string> {
    const headers: Record<string, string> = { ...extra };
    if (config.accessKey && config.secretKey) {
      const authString = Buffer.from(`${config.accessKey}:${config.secretKey}`)
        .toString("base64");
      headers["Authorization"] = `Basic ${authString}`;
    }
    return headers;
  }

  async testConnection(
    config: MinIOConfig,
  ): Promise<{ success: boolean; message: string; bucketExists?: boolean }> {
    try {
      if (!config.endpoint) {
        return { success: false, message: "MinIO / S3 endpoint is required." };
      }

      const baseUrl = this.formatEndpoint(config.endpoint, config.useSSL);
      const bucket = config.bucket?.trim() || this.defaultBucket;

      let healthRes = await fetch(`${baseUrl}/minio/health/live`).catch(() =>
        null
      );
      if (!healthRes || !healthRes.ok) {
        healthRes = await fetch(`${baseUrl}/${bucket}`, { method: "HEAD" })
          .catch(() => null);
      }

      if (
        healthRes &&
        (healthRes.ok || healthRes.status === 403 || healthRes.status === 401)
      ) {
        return {
          success: true,
          message: `MinIO / S3 reachable (${
            healthRes.status === 200 ? "bucket ready" : "connected"
          })`,
          bucketExists: healthRes.status === 200,
        };
      }

      const rootRes = await fetch(baseUrl).catch(() => null);
      if (
        rootRes &&
        (rootRes.ok || rootRes.status === 403 || rootRes.status === 400 ||
          rootRes.status === 401)
      ) {
        return { success: true, message: `MinIO / S3 reachable (${baseUrl})` };
      }

      return {
        success: false,
        message: `Unable to reach MinIO endpoint (${config.endpoint}).`,
      };
    } catch (err: unknown) {
      return {
        success: false,
        message: `MinIO connection error: ${
          err instanceof Error ? err.message : String(err)
        }`,
      };
    }
  }

  async pushWorkspace(
    config: MinIOConfig,
    filePath: string,
  ): Promise<{ success: boolean; objectKey?: string; message: string }> {
    try {
      if (!config.endpoint) {
        return { success: false, message: "MinIO endpoint is required." };
      }
      if (!fs.existsSync(filePath)) {
        return { success: false, message: "File not found." };
      }

      const baseUrl = this.formatEndpoint(config.endpoint, config.useSSL);
      const bucket = config.bucket?.trim() || this.defaultBucket;
      const fileName = path.basename(filePath);
      const fileBuffer = fs.readFileSync(filePath);

      const res = await fetch(
        `${baseUrl}/${bucket}/${encodeURIComponent(fileName)}`,
        {
          method: "PUT",
          headers: this.buildHeaders(config, {
            "Content-Type": "application/octet-stream",
          }),
          body: fileBuffer,
        },
      );

      if (res.ok || res.status === 201 || res.status === 200) {
        return {
          success: true,
          objectKey: fileName,
          message: `Uploaded ${fileName} to bucket '${bucket}'.`,
        };
      }

      const errText = await res.text().catch(() => "");
      return {
        success: false,
        message: `MinIO upload failed (${res.status}): ${
          errText || "Access denied"
        }`,
      };
    } catch (err: unknown) {
      return {
        success: false,
        message: `MinIO transfer error: ${
          err instanceof Error ? err.message : String(err)
        }`,
      };
    }
  }

  async listWorkspaces(
    config: MinIOConfig,
  ): Promise<
    { success: boolean; files?: MinIOWorkspaceItem[]; message?: string }
  > {
    try {
      if (!config.endpoint) {
        return { success: false, message: "MinIO endpoint is required." };
      }

      const baseUrl = this.formatEndpoint(config.endpoint, config.useSSL);
      const bucket = config.bucket?.trim() || this.defaultBucket;
      const res = await fetch(`${baseUrl}/${bucket}?list-type=2`, {
        headers: this.buildHeaders(config),
      });

      if (res.ok) {
        const xmlText = await res.text();
        const keyMatches = Array.from(xmlText.matchAll(/<Key>(.*?)<\/Key>/g))
          .map((m) => m[1]);
        const files: MinIOWorkspaceItem[] = keyMatches
          .filter((k) => !this.fileExtension || k.endsWith(this.fileExtension))
          .map((k) => ({ key: k, fileName: k }));
        return { success: true, files };
      }

      return {
        success: false,
        message: `Bucket listing failed (${res.status}).`,
      };
    } catch (err: unknown) {
      return {
        success: false,
        message: `MinIO listing error: ${
          err instanceof Error ? err.message : String(err)
        }`,
      };
    }
  }
}

export const minioSyncService = new MinIOSyncService();
