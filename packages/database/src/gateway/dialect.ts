import type { Kysely } from "kysely";
import { sql } from "kysely";

export type DbDriver = "sqlite" | "postgres" | "mysql" | "mssql";

export const SUPPORTED_DB_DRIVERS: readonly DbDriver[] = [
  "sqlite",
  "postgres",
  "mysql",
  "mssql",
] as const;

export function quoteIdentifier(driver: DbDriver, identifier: string): string {
  const clean = identifier.replace(/[`"\[\]]/g, "");
  if (driver === "mysql") return `\`${clean}\``;
  if (driver === "mssql") return `[${clean}]`;
  return `"${clean}"`;
}

export function mapColumnType(driver: DbDriver, rawType: string): string {
  const upper = rawType.trim().toUpperCase();

  if (upper.startsWith("INTEGER") || upper === "INT") {
    return driver === "postgres" || driver === "sqlite" ? "integer" : "int";
  }
  if (upper.startsWith("REAL") || upper.startsWith("DOUBLE") || upper.startsWith("FLOAT")) {
    if (driver === "sqlite") return "real";
    return driver === "postgres" ? "double precision" : "double";
  }
  if (upper.startsWith("BOOLEAN") || upper === "BOOL") {
    if (driver === "sqlite") return "integer";
    return driver === "mssql" ? "bit" : "boolean";
  }
  if (upper === "DATETIME" || upper === "TIMESTAMP") {
    if (driver === "postgres") return "timestamp";
    if (driver === "mssql") return "datetime2";
    return "datetime";
  }
  if (upper === "DATE") return "date";
  if (upper === "TEXT" || upper.startsWith("VARCHAR")) {
    if (driver === "mssql" && upper === "TEXT") return "nvarchar(max)";
    if (driver === "mssql" && upper.startsWith("VARCHAR")) {
      return rawType.trim().replace(/^varchar/i, "nvarchar");
    }
    return rawType.trim().toLowerCase();
  }
  return rawType.trim().toLowerCase();
}

export function formatLiteralDefault(driver: DbDriver, value: string | number | null): string {
  if (value === null) return "NULL";
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "NULL";
  const trimmed = String(value).trim();
  const upper = trimmed.toUpperCase();
  if (upper === "NULL") return "NULL";
  if (upper === "CURRENT_TIMESTAMP") {
    return driver === "mssql" ? "GETDATE()" : "CURRENT_TIMESTAMP";
  }
  if (trimmed.startsWith("'") && trimmed.endsWith("'")) {
    return trimmed;
  }
  if (trimmed !== "" && !Number.isNaN(Number(trimmed))) {
    return trimmed;
  }
  return `'${trimmed.replace(/'/g, "''")}'`;
}

export async function ensureVersionTable(db: Kysely<any>, driver: DbDriver): Promise<void> {
  const exists = await db.schema
    .createTable("_schema_version")
    .ifNotExists()
    .addColumn("schema", "integer", (col) => col.primaryKey())
    .addColumn(
      "applied_at",
      (driver === "mssql" ? "nvarchar(64)" : "varchar(64)") as any,
      (col) => col.notNull()
    )
    .addColumn(
      "description",
      (driver === "mssql" ? "nvarchar(1000)" : "text") as any,
      (col) => col.notNull()
    )
    .execute()
    .then(() => true)
    .catch(async (err) => {
      // MSSQL pre-2016 or dialect differences fallback
      if (driver === "mssql") {
        await sql
          .raw(
            `IF OBJECT_ID('_schema_version', 'U') IS NULL CREATE TABLE _schema_version ([schema] INT PRIMARY KEY, [applied_at] NVARCHAR(64) NOT NULL, [description] NVARCHAR(1000) NOT NULL)`
          )
          .execute(db);
        return true;
      }
      throw err;
    });

  void exists;
}

export function applySqlitePragmas(sqliteInstance: { exec: (sql: string) => unknown }): void {
  sqliteInstance.exec("PRAGMA journal_mode = WAL;");
  sqliteInstance.exec("PRAGMA foreign_keys = ON;");
}
