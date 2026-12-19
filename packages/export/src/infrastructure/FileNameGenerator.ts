const CONTROL_CHARS = /[\x00-\x1f\x7f]/g;
const INVALID_FILENAME_CHARS = /[<>:"/\\|?*]+/g;

export interface FileNameOptions {
  baseName?: string;
  extension: string;
  includeDate?: boolean;
  now?: Date;
}

/**
 * Path traversal ve geçersiz dosya sistemi karakterlerini temizleyerek
 * güvenli dosya adı üretir.
 */
export function sanitizeFileNameSegment(raw: string, fallback = "export"): string {
  const normalized = String(raw ?? "")
    .replace(/\.\.+/g, "-")
    .replace(CONTROL_CHARS, "")
    .replace(INVALID_FILENAME_CHARS, "-")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[-.]+|[-.]+$/g, "")
    .trim();

  return normalized.length > 0 ? normalized.slice(0, 120) : fallback;
}

export function generateExportFileName(options: FileNameOptions): string {
  const safeExt = options.extension.replace(/^\.+/, "").toLowerCase() || "bin";
  const safeBase = sanitizeFileNameSegment(options.baseName || "export");

  if (options.includeDate) {
    const dt = options.now ?? new Date();
    const dateStamp = dt.toISOString().slice(0, 10);
    return `${safeBase}-${dateStamp}.${safeExt}`;
  }

  return `${safeBase}.${safeExt}`;
}
