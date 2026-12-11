# `@dt/database` — Kysely + YAML Sürüm Manifestli Çoklu DB Gateway Katmanı

Bu paket, WorkDesk 360 masaüstü (Electron + SQLite `.temin`) ve sunucu (SQLite / PostgreSQL / MySQL / MSSQL) uygulamaları için ortak şema tanımlarını, sürüm tabanlı migration motorunu ve dialect'ten bağımsız Kysely gateway katmanını sağlar.

## Desteklenen Veritabanları

| Sürücü (`driver`) | Hedef Ortam | Bağlantı Yükleme |
|---|---|---|
| `sqlite` | Electron `.temin` dosyaları & yerel test | `better-sqlite3` (Node 22 ABI uyuşmazlığında `node:sqlite` yedeği) |
| `postgres` | Sunucu / Gateway | Dinamik `import('pg')` |
| `mysql` | Sunucu / Gateway | Dinamik `import('mysql2')` |
| `mssql` | Sunucu / Kurumsal SQL Server | Dinamik `import('tedious')` + `tarn` |

> Sürücüler dinamik `import()` ile yüklendiği için Electron masaüstü paketine `pg`/`mysql2`/`tedious` girmez.

## Yeni Bir Şema Sürümü Nasıl Eklenir?

1. `src/schema-manifest/apps/temin360/manifest.yaml` (veya ilgili uygulama manifesti) içine bir sonraki tam sayı `schema` numarasıyla yeni kayıt ekleyin ve `schema_max` değerini güncelleyin:

```yaml
changes:
  - schema: 51
    type: update
    description: "DATA_TeminDosyasi tablosuna örnek çoklu-DB kolon eklemesi"
    columns_added:
      - table: DATA_TeminDosyasi
        column: yeni_alan
        type: TEXT
        default: null
    sql:
      sqlite:
        - "ALTER TABLE DATA_TeminDosyasi ADD COLUMN yeni_alan TEXT DEFAULT NULL;"
      postgres:
        - "ALTER TABLE \"DATA_TeminDosyasi\" ADD COLUMN IF NOT EXISTS yeni_alan TEXT DEFAULT NULL;"
```

### Zorunlu Alanlar ve Öncelik Sırası
- Zorunlu alanlar: `schema` (benzersiz tam sayı), `type` (`init | create | update`), `description`.
- Yürütme önceliği:
  1. Yapısal `tables_added` ve `columns_added` (`type` varsa Kysely Schema Builder ile tüm dialect'lerde üretilir; kolon zaten varsa `introspection.getTables()` ile atlanır)
  2. `sql[driver]` (dialect'e özel ham SQL dizisi)
  3. `raw_sql` (geriye dönük uyumluluk için **yalnızca `sqlite`** üzerinde çalışır)

2. Manifest ve şema tutarlılığını senkronize edin:
```bash
pnpm --filter @dt/database manifest:sync
pnpm db:types
```

## Bilinen SQLite → Diğer DB Farkları ve Kalan Riskler
1. **Tarihsel v1–v50 `raw_sql` ifadeleri:** Mevcut v1–v50 manifestlerindeki `raw_sql` satırları SQLite sözdizimindedir (`AUTOINCREMENT`, `DATETIME DEFAULT CURRENT_TIMESTAMP`, `WHERE durum = 'AKTIF'` partial index). Sıfırdan PostgreSQL/MySQL/MSSQL kurulumu için yeni sürümlerde yapısal `columns_added` veya `sql.{postgres,mysql,mssql}` kullanılmalıdır.
2. **Eski `AUTOINCREMENT` ID'ler:** Mevcut tablolardaki `INTEGER PRIMARY KEY AUTOINCREMENT` alanları geriye dönük uyumluluk için korunmuştur; yeni tablolarda ID'nin uygulama katmanında UUID olarak üretilmesi önerilir. Gateway repository'leri `RETURNING` yerine `insert` + `select` kullanır ve sayfalamada MSSQL uyumu için `orderBy` zorunlu tutar.
