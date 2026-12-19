import type { Insertable, Selectable, Updateable } from "kysely";
import type { KyselyDatabase } from "../kysely/schema";

export type { Selectable, Insertable, Updateable };

export interface SchemaVersionRow {
  schema: number;
  applied_at: string;
  description: string;
}

export interface LegacySettingsRow {
  key: string;
  value: string;
}

export interface LegacySchemaMigrationRow {
  version: number;
  applied_at: string;
}

export interface GatewayDatabase extends KyselyDatabase {
  _schema_version: SchemaVersionRow;
  settings: LegacySettingsRow;
  schema_migrations: LegacySchemaMigrationRow;
}

export type TableName = keyof GatewayDatabase;
export type SelectRow<T extends TableName> = Selectable<GatewayDatabase[T]>;
export type InsertRow<T extends TableName> = Insertable<GatewayDatabase[T]>;
export type UpdateRow<T extends TableName> = Updateable<GatewayDatabase[T]>;
