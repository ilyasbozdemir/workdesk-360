import {
  Kysely,
  MssqlDialect,
  MysqlDialect,
  PostgresDialect,
  SqliteDialect,
} from "kysely";
import { applySqlitePragmas, type DbDriver } from "./dialect";
import type { GatewayDatabase } from "./types";

export interface SqliteDbConfig {
  driver: "sqlite";
  filename: string;
  readonly?: boolean;
  /** Var olan better-sqlite3 örneğini yeniden kullanmak için (Electron main / test). */
  sqliteInstance?: any;
  /** true ise close() çağrıldığında verilen sqliteInstance da kapatılır (varsayılan: false). */
  closeProvidedInstance?: boolean;
}

export interface PostgresDbConfig {
  driver: "postgres";
  connectionString?: string;
  host?: string;
  port?: number;
  user?: string;
  password?: string;
  database?: string;
  ssl?: boolean | Record<string, unknown>;
  max?: number;
}

export interface MysqlDbConfig {
  driver: "mysql";
  uri?: string;
  host?: string;
  port?: number;
  user?: string;
  password?: string;
  database?: string;
  connectionLimit?: number;
}

export interface MssqlDbConfig {
  driver: "mssql";
  server: string;
  port?: number;
  user: string;
  password: string;
  database: string;
  encrypt?: boolean;
  trustServerCertificate?: boolean;
}

export type DbConfig =
  | SqliteDbConfig
  | PostgresDbConfig
  | MysqlDbConfig
  | MssqlDbConfig;

export interface DbConnectionHandle {
  db: Kysely<GatewayDatabase>;
  driver: DbDriver;
  close: () => Promise<void>;
  /** Yalnızca sqlite sürücüsünde ham veritabanı nesnesi (geriye dönük uyumluluk için). */
  rawSqlite?: any;
}

async function openSqliteDatabase(cfg: SqliteDbConfig): Promise<{
  instance: any;
  shouldCloseOnDestroy: boolean;
}> {
  if (cfg.sqliteInstance) {
    applySqlitePragmas(cfg.sqliteInstance);
    return {
      instance: cfg.sqliteInstance,
      shouldCloseOnDestroy: Boolean(cfg.closeProvidedInstance),
    };
  }

  try {
    const mod = await import("better-sqlite3");
    const BetterSqlite3 = (mod.default ?? mod) as new (
      filename: string,
      options?: { readonly?: boolean }
    ) => any;
    const db = new BetterSqlite3(cfg.filename, cfg.readonly ? { readonly: true } : undefined);
    applySqlitePragmas(db);
    return { instance: db, shouldCloseOnDestroy: true };
  } catch (err: any) {
    if (!String(err?.message || "").includes("NODE_MODULE_VERSION")) {
      throw err;
    }
    // Node 22 built-in node:sqlite fallback when better-sqlite3 native addon targets Electron ABI
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { DatabaseSync } = require("node:sqlite");
    const syncDb = new DatabaseSync(cfg.filename);
    let isOpen = true;
    const adapter: any = {
      get open() {
        return isOpen;
      },
      exec(sqlText: string) {
        syncDb.exec(sqlText);
        return adapter;
      },
      prepare(sqlText: string) {
        const stmt = syncDb.prepare(sqlText);
        const upper = sqlText.trimStart().toUpperCase();
        const isReader =
          upper.startsWith("SELECT") ||
          upper.startsWith("PRAGMA") ||
          upper.includes("RETURNING");
        const flat = (params: any[]) =>
          params.length === 1 && Array.isArray(params[0]) ? params[0] : params;
        return {
          reader: isReader,
          all(...params: any[]) {
            return stmt.all(...flat(params));
          },
          get(...params: any[]) {
            return stmt.get(...flat(params));
          },
          run(...params: any[]) {
            return stmt.run(...flat(params));
          },
        };
      },
      close() {
        if (isOpen) {
          isOpen = false;
          syncDb.close();
        }
        return adapter;
      },
    };
    applySqlitePragmas(adapter);
    return { instance: adapter, shouldCloseOnDestroy: true };
  }
}

/**
 * Config'e göre dinamik import ile Kysely bağlantısı oluşturur.
 * pg / mysql2 / tedious yalnızca ilgili sürücü seçildiğinde yüklenir.
 */
export async function createDb(cfg: DbConfig): Promise<DbConnectionHandle> {
  if (cfg.driver === "sqlite") {
    const { instance, shouldCloseOnDestroy } = await openSqliteDatabase(cfg);
    const databaseProxy = shouldCloseOnDestroy
      ? instance
      : new Proxy(instance, {
          get(target, prop, receiver) {
            if (prop === "close") return () => target;
            const value = Reflect.get(target, prop, receiver);
            return typeof value === "function" ? value.bind(target) : value;
          },
        });

    const db = new Kysely<GatewayDatabase>({
      dialect: new SqliteDialect({ database: databaseProxy }),
    });

    return {
      db,
      driver: "sqlite",
      rawSqlite: instance,
      close: async () => {
        await db.destroy();
      },
    };
  }

  if (cfg.driver === "postgres") {
    const pgMod: any = await import("pg" as string);
    const Pool = pgMod.Pool ?? pgMod.default?.Pool;
    const pool = new Pool({
      connectionString: cfg.connectionString,
      host: cfg.host,
      port: cfg.port,
      user: cfg.user,
      password: cfg.password,
      database: cfg.database,
      ssl: cfg.ssl,
      max: cfg.max ?? 10,
    });
    const db = new Kysely<GatewayDatabase>({
      dialect: new PostgresDialect({ pool }),
    });
    return {
      db,
      driver: "postgres",
      close: async () => {
        await db.destroy();
      },
    };
  }

  if (cfg.driver === "mysql") {
    const mysqlMod: any = await import("mysql2" as string);
    const createPool = mysqlMod.createPool ?? mysqlMod.default?.createPool;
    const pool = cfg.uri
      ? createPool(cfg.uri)
      : createPool({
          host: cfg.host,
          port: cfg.port ?? 3306,
          user: cfg.user,
          password: cfg.password,
          database: cfg.database,
          connectionLimit: cfg.connectionLimit ?? 10,
        });
    const db = new Kysely<GatewayDatabase>({
      dialect: new MysqlDialect({ pool }),
    });
    return {
      db,
      driver: "mysql",
      close: async () => {
        await db.destroy();
      },
    };
  }

  // mssql
  const tediousMod: any = await import("tedious" as string);
  const tarnMod: any = await import("tarn" as string);
  const tedious = tediousMod.default ?? tediousMod;
  const tarn = tarnMod.default ?? tarnMod;

  const db = new Kysely<GatewayDatabase>({
    dialect: new MssqlDialect({
      tarn: {
        ...tarn,
        options: { min: 0, max: 10 },
      },
      tedious: {
        ...tedious,
        connectionFactory: () =>
          new tedious.Connection({
            server: cfg.server,
            authentication: {
              type: "default",
              options: {
                userName: cfg.user,
                password: cfg.password,
              },
            },
            options: {
              port: cfg.port ?? 1433,
              database: cfg.database,
              encrypt: cfg.encrypt ?? false,
              trustServerCertificate: cfg.trustServerCertificate ?? true,
            },
          }),
      },
    }),
  });

  return {
    db,
    driver: "mssql",
    close: async () => {
      await db.destroy();
    },
  };
}
