import type { JsonExportEnvelope, JsonExportOptions } from "./types";

const DEFAULT_SENSITIVE_FIELDS = new Set([
  "password",
  "password_hash",
  "sifre",
  "token",
  "secret",
  "apiKey",
  "api_key",
]);

function sanitizeJsonValue(
  value: unknown,
  excludedSet: Set<string>,
): unknown {
  if (value === null || value === undefined) return value;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value.toISOString();
  }
  if (typeof value === "bigint") {
    return value.toString();
  }
  if (typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeJsonValue(item, excludedSet));
  }

  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (excludedSet.has(k) || typeof v === "function" || typeof v === "symbol") {
      continue;
    }
    out[k] = sanitizeJsonValue(v, excludedSet);
  }
  return out;
}

export class JsonSerializer {
  public serialize<T>(data: T, options: JsonExportOptions = {}): string {
    const excludedSet = new Set<string>([
      ...DEFAULT_SENSITIVE_FIELDS,
      ...(options.excludedFields ?? []),
    ]);

    const cleanData = sanitizeJsonValue(data, excludedSet);
    const recordCount = Array.isArray(data) ? data.length : 1;

    const envelope: JsonExportEnvelope<unknown> = {
      schemaVersion: options.schemaVersion ?? "1.0",
      exportedAt: (options.exportedAt ?? new Date()).toISOString(),
      sourceModule: options.sourceModule ?? "workdesk-360",
      recordCount,
      data: cleanData,
    };

    const indent =
      options.prettyPrint === false ? undefined : (options.indent ?? 2);
    return JSON.stringify(envelope, null, indent);
  }
}
