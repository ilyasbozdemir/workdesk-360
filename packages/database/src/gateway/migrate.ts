import { resolve } from "node:path";
import { sql, type Kysely } from "kysely";
import { rawTables } from "../index";
import { resolveMigrationChanges } from "../migrate";
import {
  ensureVersionTable,
  formatLiteralDefault,
  mapColumnType,
  type DbDriver,
} from "./dialect";
import {
  loadManifestsFromFolder,
  type ColumnAdditionSpec,
  type ManifestChangeEntry,
  type MergedManifestBundle,
} from "./manifestLoader";
import type { GatewayDatabase } from "./types";

export interface AppliedMigrationRecord {
  schema: number;
  description: string;
}

export interface MigrateToLatestResult {
  previousVersion: number;
  currentVersion: number;
  targetVersion: number;
  bootstrappedLegacy: boolean;
  applied: AppliedMigrationRecord[];
}

export interface MigrateOptions {
  /** Özel YAML klasörü (belirtilmezse paket içindeki tarihsel + aktif manifestler kullanılır). */
  manifestDir?: string;
  /** Önceden yüklenmiş manifest demeti. */
  manifestBundle?: MergedManifestBundle;
  /** Uygulama kimliği (varsayılan: 'temin360-desktop'). */
  appId?: string;
  /** Çift schema numarası kontrolü (varsayılan: manifestDir verilmişse true). */
  rejectDuplicateSchema?: boolean;
}

function getDefaultBundle(appId = "temin360-desktop"): MergedManifestBundle {
  const { maxSchema, pendingChanges, appManifest } = resolveMigrationChanges(0, { appId });
  const mapped: ManifestChangeEntry[] = pendingChanges.map((c: any) => ({
    schema: c.schema,
    type: c.type,
    description: c.description,
    tables_added: c.tables_added,
    columns_added: c.columns_added,
    sql: c.sql,
    raw_sql: c.raw_sql,
  }));
  return {
    schemaMin: appManifest?.schema_min ?? 1,
    schemaMax: maxSchema,
    changes: mapped,
    sources: ["built-in"],
  };
}

async function readLegacySchemaVersion(db: Kysely<any>): Promise<number | null> {
  const tables = await db.introspection.getTables({ withInternalKyselyTables: true });
  const tableNames = new Set(tables.map((t) => t.name.toLowerCase()));

  let maxLegacy: number | null = null;

  if (tableNames.has("settings")) {
    try {
      const row = await db
        .selectFrom("settings")
        .select("value")
        .where("key", "=", "dbSchemaVersion")
        .executeTakeFirst();
      const parsed = row?.value ? Number.parseInt(String(row.value), 10) : NaN;
      if (Number.isFinite(parsed) && parsed > 0) {
        maxLegacy = parsed;
      }
    } catch {
      // ignore unreadable legacy settings
    }
  }

  if (tableNames.has("schema_migrations")) {
    try {
      const rows = await db.selectFrom("schema_migrations").select("version").execute();
      for (const r of rows) {
        const v = Number(r.version);
        if (Number.isFinite(v) && v > (maxLegacy ?? 0)) {
          maxLegacy = v;
        }
      }
    } catch {
      // ignore unreadable schema_migrations
    }
  }

  return maxLegacy;
}

async function columnExists(
  db: Kysely<any>,
  tableName: string,
  columnName: string
): Promise<boolean> {
  const tables = await db.introspection.getTables({ withInternalKyselyTables: true });
  const target = tables.find((t) => t.name.toLowerCase() === tableName.toLowerCase());
  if (!target) return false;
  return target.columns.some((c) => c.name.toLowerCase() === columnName.toLowerCase());
}

async function tableExists(db: Kysely<any>, tableName: string): Promise<boolean> {
  const tables = await db.introspection.getTables({ withInternalKyselyTables: true });
  return tables.some((t) => t.name.toLowerCase() === tableName.toLowerCase());
}

function getTableDef(tableName: string): any | undefined {
  return (rawTables as any[]).find((t) => t.name === tableName);
}

async function executeTableAdditions(
  trx: Kysely<any>,
  driver: DbDriver,
  tableNames: string[]
): Promise<void> {
  for (const tableName of tableNames) {
    if (await tableExists(trx, tableName)) continue;
    const tableDef = getTableDef(tableName);
    if (!tableDef) continue;

    if (driver === "sqlite") {
      const cols = tableDef.columns
        .map((col: any) => {
          let def = `"${col.name}" ${col.type}`;
          if (col.primaryKey) def += " PRIMARY KEY";
          if (col.autoIncrement) def += " AUTOINCREMENT";
          if (col.unique) def += " UNIQUE";
          if (col.notNull) def += " NOT NULL";
          if (col.default !== undefined) {
            def += ` DEFAULT ${formatLiteralDefault(driver, col.default)}`;
          }
          return def;
        })
        .join(", ");
      const constraints = Array.isArray(tableDef.constraints) && tableDef.constraints.length > 0
        ? `, ${tableDef.constraints.join(", ")}`
        : "";
      await sql.raw(`CREATE TABLE IF NOT EXISTS ${tableName} (${cols}${constraints});`).execute(trx);
    } else {
      let builder = trx.schema.createTable(tableName).ifNotExists();
      for (const col of tableDef.columns) {
        const mappedType = mapColumnType(driver, col.type);
        builder = builder.addColumn(col.name, mappedType as any, (cb) => {
          let c = cb;
          if (col.primaryKey) c = c.primaryKey();
          if (col.autoIncrement && driver === "postgres") {
            // Postgres serial/identity handled via integer/serial when needed
          }
          if (col.unique) c = c.unique();
          if (col.notNull) c = c.notNull();
          if (col.default !== undefined) {
            c = c.defaultTo(sql.raw(formatLiteralDefault(driver, col.default)));
          }
          return c;
        });
      }
      await builder.execute();
    }

    if (Array.isArray(tableDef.initialData) && tableDef.initialData.length > 0) {
      for (const row of tableDef.initialData) {
        await trx
          .insertInto(tableName as any)
          .values(row)
          .onConflict((oc) => oc.doNothing())
          .execute()
          .catch(() => undefined);
      }
    }
  }
}

async function executeColumnAddition(
  trx: Kysely<any>,
  driver: DbDriver,
  spec: ColumnAdditionSpec
): Promise<boolean> {
  if (!(await tableExists(trx, spec.table))) return false;
  if (await columnExists(trx, spec.table, spec.column)) return true;

  let colType = spec.type;
  let colDefault = spec.default;

  if (!colType) {
    const tableDef = getTableDef(spec.table);
    const found = tableDef?.columns?.find((c: any) => c.name === spec.column);
    if (!found) return false;
    colType = found.type;
    if (colDefault === undefined) colDefault = found.default;
  }

  const mappedType = mapColumnType(driver, colType!);
  let q = trx.schema.alterTable(spec.table).addColumn(spec.column, mappedType as any, (col) => {
    let c = col;
    if (colDefault !== undefined) {
      const upper = String(colDefault).trim().toUpperCase();
      if (
        driver === "sqlite" &&
        (upper === "CURRENT_TIMESTAMP" || upper === "CURRENT_DATE" || upper === "CURRENT_TIME")
      ) {
        return c;
      }
      c = c.defaultTo(sql.raw(formatLiteralDefault(driver, colDefault)));
    }
    return c;
  });

  try {
    await q.execute();
  } catch (err: any) {
    const msg = String(err?.message || "").toLowerCase();
    if (msg.includes("duplicate column") || msg.includes("already exists")) {
      return true;
    }
    throw err;
  }
  return true;
}

/**
 * Tam sayı `schema` sürümüne dayalı migration runner.
 * - `_schema_version` tablosunu tüm dialect'lerde yönetir.
 * - Eski `.temin` dosyalarındaki `settings.dbSchemaVersion` / `schema_migrations` değerini otomatik devralır.
 * - Her şema değişikliğini kendi transaction'ı içinde uygular.
 */
export async function migrateToLatest(
  db: Kysely<GatewayDatabase>,
  driver: DbDriver,
  options: MigrateOptions = {}
): Promise<MigrateToLatestResult> {
  const bundle: MergedManifestBundle = options.manifestBundle
    ? options.manifestBundle
    : options.manifestDir
      ? await loadManifestsFromFolder(resolve(options.manifestDir), {
          rejectDuplicateSchema: options.rejectDuplicateSchema ?? true,
        })
      : getDefaultBundle(options.appId ?? "temin360-desktop");

  await ensureVersionTable(db, driver);

  const appliedRows = await db
    .selectFrom("_schema_version")
    .select(["schema", "applied_at", "description"])
    .orderBy("schema", "asc")
    .execute();

  let bootstrappedLegacy = false;
  const appliedSet = new Set<number>(appliedRows.map((r) => Number(r.schema)));
  let currentVersion =
    appliedRows.length > 0 ? Math.max(...appliedRows.map((r) => Number(r.schema))) : 0;

  if (appliedRows.length === 0) {
    const legacyVersion = await readLegacySchemaVersion(db);
    if (legacyVersion !== null && legacyVersion > 0) {
      if (legacyVersion > bundle.schemaMax) {
        throw new Error(
          `Dosya şema sürümü (v${legacyVersion}) uygulamanın desteklediği azami sürümden (v${bundle.schemaMax}) yüksek. Lütfen uygulamayı güncelleyin.`
        );
      }
      if (legacyVersion < bundle.schemaMin) {
        throw new Error(
          `Desteklenmeyen dosya şema sürümü (v${legacyVersion}). Minimum desteklenen sürüm: v${bundle.schemaMin}.`
        );
      }

      const nowIso = new Date().toISOString();
      await db.transaction().execute(async (trx) => {
        for (let s = 1; s <= legacyVersion; s++) {
          const desc =
            bundle.changes.find((c) => c.schema === s)?.description ??
            `Legacy schema v${s} (settings/schema_migrations üzerinden devralındı)`;
          await trx
            .insertInto("_schema_version")
            .values({ schema: s, applied_at: nowIso, description: desc })
            .execute();
          appliedSet.add(s);
        }
      });
      currentVersion = legacyVersion;
      bootstrappedLegacy = true;
    }
  } else {
    if (currentVersion > bundle.schemaMax) {
      throw new Error(
        `Dosya şema sürümü (v${currentVersion}) uygulamanın desteklediği azami sürümden (v${bundle.schemaMax}) yüksek. Lütfen uygulamayı güncelleyin.`
      );
    }
    if (currentVersion < bundle.schemaMin) {
      throw new Error(
        `Desteklenmeyen dosya şema sürümü (v${currentVersion}). Minimum desteklenen sürüm: v${bundle.schemaMin}.`
      );
    }
  }

  const pending = bundle.changes.filter(
    (c) => !appliedSet.has(c.schema) && c.schema <= bundle.schemaMax
  );

  // Sıfırdan kurulumda (v0 + yerleşik manifest) temel tablo şemalarını oluştur
  if (currentVersion === 0 && !options.manifestDir && !options.manifestBundle) {
    await db.transaction().execute(async (trx) => {
      await executeTableAdditions(
        trx,
        driver,
        (rawTables as any[]).map((t) => t.name)
      );
    });
  }

  const appliedNow: AppliedMigrationRecord[] = [];

  for (const change of pending) {
    await db.transaction().execute(async (trx) => {
      let currentStatement = "";
      try {
        // 1. Öncelik: Yapısal tables_added & columns_added (type varsa her dialect için Kysely schema builder)
        if (change.tables_added && change.tables_added.length > 0) {
          currentStatement = `tables_added: ${change.tables_added.join(", ")}`;
          await executeTableAdditions(trx, driver, change.tables_added);
        }

        const handledStructuralCols = new Set<string>();
        if (change.columns_added && change.columns_added.length > 0) {
          for (const colAdd of change.columns_added) {
            currentStatement = `ADD COLUMN ${colAdd.table}.${colAdd.column}`;
            const handled = await executeColumnAddition(trx, driver, colAdd);
            if (handled) {
              handledStructuralCols.add(`${colAdd.table}.${colAdd.column}`.toLowerCase());
            }
          }
        }

        // 2. Öncelik: Dialect'e özel sql[driver]
        const driverSql = change.sql?.[driver];
        if (driverSql && driverSql.length > 0) {
          for (const stmt of driverSql) {
            currentStatement = stmt;
            await sql.raw(stmt).execute(trx);
          }
        } else if (driver === "sqlite" && change.raw_sql && change.raw_sql.length > 0) {
          // 3. Öncelik: Geriye uyumlu raw_sql (yalnızca SQLite)
          for (const stmt of change.raw_sql) {
            currentStatement = stmt;
            try {
              await sql.raw(stmt).execute(trx);
            } catch (err: any) {
              const msg = String(err?.message || "");
              if (msg.includes("duplicate column") || msg.includes("already exists")) {
                continue;
              }
              // v53 şeması üzerinde (taze DB) eski v1..v52 göçleri kaldırılan legacy kolonlara dokunursa atla
              if (
                change.schema < 53 &&
                msg.includes("no such column:") &&
                /kazandi_mi|kazanan_mi|teklif_verdi_mi|davet_edildi_mi|teklif_toplami|iletisim_notlari|dosya_id/.test(
                  msg
                )
              ) {
                continue;
              }
              throw err;
            }
          }
        }

        const nowIso = new Date().toISOString();
        await trx
          .insertInto("_schema_version")
          .values({
            schema: change.schema,
            applied_at: nowIso,
            description: change.description || `Schema v${change.schema}`,
          })
          .execute();

        // SQLite geriye dönük uyumluluk: settings & schema_migrations tablolarını da güncel tut
        if (driver === "sqlite") {
          const tables = await trx.introspection.getTables({ withInternalKyselyTables: true });
          const names = new Set(tables.map((t) => t.name.toLowerCase()));
          if (names.has("settings")) {
            await trx
              .insertInto("settings")
              .values({ key: "dbSchemaVersion", value: String(change.schema) })
              .onConflict((oc) =>
                oc.column("key").doUpdateSet({ value: String(change.schema) })
              )
              .execute();
          }
          if (names.has("schema_migrations")) {
            await trx
              .insertInto("schema_migrations")
              .values({ version: change.schema, applied_at: nowIso })
              .onConflict((oc) => oc.column("version").doUpdateSet({ applied_at: nowIso }))
              .execute();
          }
        }

        appliedNow.push({
          schema: change.schema,
          description: change.description || `Schema v${change.schema}`,
        });
      } catch (err: any) {
        throw new Error(
          `[Migration Hatası] schema=${change.schema} ("${change.description}") | statement="${currentStatement}": ${err?.message || err}`
        );
      }
    });
  }

  const finalVersion =
    appliedNow.length > 0
      ? Math.max(currentVersion, ...appliedNow.map((a) => a.schema))
      : currentVersion;

  return {
    previousVersion: currentVersion,
    currentVersion: finalVersion,
    targetVersion: bundle.schemaMax,
    bootstrappedLegacy,
    applied: appliedNow,
  };
}
