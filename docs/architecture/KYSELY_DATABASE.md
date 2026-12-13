# Kysely Tip Güvenli SQLite Erişim Katmanı (`@dt/database`)

Issue #103 kapsamında `@dt/database` paketine `better-sqlite3` bağlantısını saran tip güvenli Kysely erişim katmanı eklenmiştir.

## Mimari

- **Şema Tanımları (`packages/database/src/kysely/schema.ts`):** `KyselyDatabase` arayüzü ile temel SQLite tabloları ve kolon tipleri (`Generated<number>`, `ColumnType`, vb.) TypeScript derleme zamanında doğrulanır.
- **İstemci Adaptörü (`packages/database/src/kysely/client.ts`):**
  - `createKyselyClient(sqliteDb, options?)`: Mevcut `better-sqlite3` bağlantısını `SqliteDialect` ile sarar; ikinci bir bağlantı açmaz ve varsayılan olarak (`closeOnDestroy: false`) ana süreçteki veritabanı bağlantısını kapatmaz.
  - `withKyselyTransaction(db, callback)`: Atomik SQLite transaction yürütmesi sağlar.

## Kullanım

```ts
import Database from "better-sqlite3";
import { createKyselyClient, withKyselyTransaction } from "@dt/database";

const rawDb = new Database("workspace.sqlite");
const db = createKyselyClient(rawDb);

const activeFirms = await db
  .selectFrom("TANIM_Firma")
  .select(["id", "unvan", "vergi_no"])
  .where("aktif_mi", "=", 1)
  .execute();

await withKyselyTransaction(db, async (trx) => {
  await trx
    .insertInto("TANIM_Firma")
    .values({ unvan: "Örnek Ltd.", vergi_no: "1234567890", aktif_mi: 1 })
    .execute();
});
```

## Geriye Dönük Uyumluluk

Mevcut `better-sqlite3` sorguları ve migration mekanizması olduğu gibi çalışmaya devam eder; modüller kademeli olarak `createKyselyClient` üzerinden tip güvenli sorgulara geçirilebilir.
