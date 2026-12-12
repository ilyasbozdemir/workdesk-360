import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import yaml from "js-yaml";
import { SUPPORTED_DB_DRIVERS, type DbDriver } from "./dialect";

export interface ColumnAdditionSpec {
  table: string;
  column: string;
  type?: string;
  default?: string | number | null;
}

export interface ManifestChangeEntry {
  schema: number;
  type: string;
  description: string;
  tables_added?: string[];
  columns_added?: ColumnAdditionSpec[];
  sql?: Partial<Record<DbDriver, string[]>>;
  raw_sql?: string[];
}

export interface LoadedManifestDocument {
  filePath: string;
  app?: string;
  schema_min?: number;
  schema_max?: number;
  release_date?: string;
  changes: ManifestChangeEntry[];
}

export interface MergedManifestBundle {
  schemaMin: number;
  schemaMax: number;
  changes: ManifestChangeEntry[];
  sources: string[];
}

export interface LoadManifestOptions {
  /** Aynı schema numarası iki kez çıkarsa hata fırlat (varsayılan: true). */
  rejectDuplicateSchema?: boolean;
  /** Boş SQL statement'larını reddet (varsayılan: true). */
  rejectEmptyStatements?: boolean;
}

async function collectYamlFiles(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await collectYamlFiles(full)));
    } else if (entry.name.endsWith(".yaml") || entry.name.endsWith(".yml")) {
      files.push(full);
    }
  }
  return files.sort();
}

export function validateManifestChange(
  change: ManifestChangeEntry,
  filePath: string,
  rejectEmptyStatements = true
): void {
  if (!Number.isInteger(change.schema) || change.schema <= 0) {
    throw new Error(`[Manifest Hatası] Geçersiz schema numarası (${change.schema}) — ${filePath}`);
  }

  if (change.sql !== undefined) {
    if (typeof change.sql !== "object" || change.sql === null || Array.isArray(change.sql)) {
      throw new Error(`[Manifest Hatası] 'sql' alanı nesne olmalıdır (schema ${change.schema}) — ${filePath}`);
    }
    for (const [driverKey, statements] of Object.entries(change.sql)) {
      if (!SUPPORTED_DB_DRIVERS.includes(driverKey as DbDriver)) {
        throw new Error(
          `[Manifest Hatası] Bilinmeyen veritabanı sürücüsü: "${driverKey}" (schema ${change.schema}) — ${filePath}`
        );
      }
      if (!Array.isArray(statements)) {
        throw new Error(
          `[Manifest Hatası] sql.${driverKey} bir dizi olmalıdır (schema ${change.schema}) — ${filePath}`
        );
      }
      if (rejectEmptyStatements) {
        for (const stmt of statements) {
          if (typeof stmt !== "string" || stmt.trim() === "") {
            throw new Error(
              `[Manifest Hatası] sql.${driverKey} içinde boş statement bulundu (schema ${change.schema}) — ${filePath}`
            );
          }
        }
      }
    }
  }

  if (change.raw_sql !== undefined && rejectEmptyStatements) {
    for (const stmt of change.raw_sql) {
      if (typeof stmt !== "string" || stmt.trim() === "") {
        throw new Error(
          `[Manifest Hatası] raw_sql içinde boş statement bulundu (schema ${change.schema}) — ${filePath}`
        );
      }
    }
  }
}

/**
 * Verilen klasördeki tüm YAML manifest dosyalarını okur, doğrular ve `schema` numarasına göre birleştirir.
 */
export async function loadManifestsFromFolder(
  folderPath: string,
  options: LoadManifestOptions = {}
): Promise<MergedManifestBundle> {
  const rejectDuplicateSchema = options.rejectDuplicateSchema ?? true;
  const rejectEmptyStatements = options.rejectEmptyStatements ?? true;

  const files = await collectYamlFiles(folderPath);
  const bySchema = new Map<number, { change: ManifestChangeEntry; filePath: string }>();

  let schemaMin = Number.MAX_SAFE_INTEGER;
  let schemaMax = 0;

  for (const filePath of files) {
    const raw = await readFile(filePath, "utf8");
    const parsed = yaml.load(raw) as Partial<LoadedManifestDocument> | null;
    if (!parsed || typeof parsed !== "object") continue;

    if (typeof parsed.schema_min === "number" && parsed.schema_min < schemaMin) {
      schemaMin = parsed.schema_min;
    }
    if (typeof parsed.schema_max === "number" && parsed.schema_max > schemaMax) {
      schemaMax = parsed.schema_max;
    }

    const changes = Array.isArray(parsed.changes) ? parsed.changes : [];
    for (const change of changes) {
      validateManifestChange(change, filePath, rejectEmptyStatements);
      const existing = bySchema.get(change.schema);
      if (existing && rejectDuplicateSchema) {
        throw new Error(
          `[Manifest Hatası] Çift schema numarası (${change.schema}): "${existing.filePath}" ve "${filePath}"`
        );
      }
      bySchema.set(change.schema, { change, filePath });
    }
  }

  const mergedChanges = Array.from(bySchema.values())
    .map((v) => v.change)
    .sort((a, b) => a.schema - b.schema);

  const highestChange = mergedChanges.length > 0 ? mergedChanges[mergedChanges.length - 1].schema : 1;

  return {
    schemaMin: schemaMin === Number.MAX_SAFE_INTEGER ? 1 : schemaMin,
    schemaMax: Math.max(schemaMax, highestChange),
    changes: mergedChanges,
    sources: files,
  };
}
