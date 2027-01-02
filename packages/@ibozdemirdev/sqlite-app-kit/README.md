# `@ibozdemirdev/sqlite-app-kit`

WorkDesk 360 / TEMİN 360 içindeki **dosya yaşam döngüsü, SQLite şema/migration motoru, YAML → TS manifest derleyicisi ve SemVer release otomasyonunun** sıfır domain bağımlılığıyla çıkarılmış bağımsız paket şablonudur.

Bu klasörü kopyalayıp herhangi bir Node.js / Electron + SQLite projesine doğrudan yapıştırabilirsiniz.

## Dizin Yapısı

```text
sqlite-app-kit/
├── package.json                         # Bağımsız paket tanımı
├── tsconfig.json                        # Strict TypeScript derleme ayarları
├── config/
│   └── version-policy.yaml              # alpha < beta < rc < stable SemVer kuralları
├── src/
│   ├── index.ts                         # Merkezi export
│   ├── file/
│   │   ├── fileFormats.ts               # Uzantı, MIME, dialog filtresi, legacy & izolasyon
│   │   └── recentFiles.ts               # Electron bağımsız RecentFilesStore
│   ├── db/
│   │   ├── types.ts                     # Tablo, manifest ve SqliteLikeDatabase kontratları
│   │   ├── schemaSync.ts                # Declarative syncDatabaseSchema() & recreateTableSafely()
│   │   ├── migrationEngine.ts           # Transaction-korumalı runMigrations() & meta tablolar
│   │   └── projectFileManager.ts        # create / open / backup / close / meta yaşam döngüsü
│   └── version/
│       └── versionManager.ts            # SemVer parse / compare / bump / policy doğrulama
├── cli/
│   ├── check-schema.mjs                 # tables/*.ts ↔ schema-snapshot.json kontrolü (--fix)
│   ├── sync-manifests.mjs               # YAML → TS manifest derleyici (--check)
│   ├── generate-release-notes.mjs       # Git log → kategorize Markdown changelog
│   └── release.mjs                      # Sürüm bump + manifest freeze + commit & tag
├── templates/
│   ├── schema-manifest/1.0.0-current.yaml
│   └── github-workflows/release.yml
└── tests/
    └── kit.smoke.test.mjs               # Sıfır dış bağımlılıklı smoke test
```

## Hızlı Başlangıç

```ts
import Database from 'better-sqlite3'
import {
  createFileFormatRegistry,
  RecentFilesStore,
  ProjectFileManager
} from '@ibozdemirdev/sqlite-app-kit'

const fileFormats = createFileFormatRegistry({
  primaryExtension: 'myapp',
  legacyExtensions: ['oldapp'],
  rejectedExtensions: ['otherapp'],
  formats: [
    {
      ext: 'myapp',
      mimeType: 'application/x-myapp',
      progId: 'MyApp.Document',
      label: 'MyApp Proje Dosyası',
      dialogName: 'MyApp Proje Dosyası (*.myapp)',
      isDefault: true
    }
  ]
})

const manager = new ProjectFileManager({
  appId: 'my-app',
  appVersion: '1.0.0-rc.1',
  openSqlite: (filePath) => new Database(filePath),
  fileFormats,
  recentFiles: new RecentFilesStore({ storageDir: './user-data' }),
  backupDir: './backups',
  schemaDef: {
    tables: [
      {
        name: 'projects',
        columns: [
          { name: 'id', type: 'INTEGER', primaryKey: true, autoIncrement: true },
          { name: 'name', type: 'TEXT', notNull: true }
        ]
      }
    ]
  },
  manifests: [/* 1.0.0-current.yaml'dan derlenen manifestler */]
})

const created = manager.createProjectFile('./data/ornek.myapp')
console.log(created.meta) // { appId: 'my-app', appVersion: '1.0.0-rc.1', schemaVersion: 1, ... }
```

## CLI Araçları

```bash
# Şema bütünlük kontrolü / snapshot güncelleme
node cli/check-schema.mjs --tables src/tables --snapshot schema-snapshot.json
node cli/check-schema.mjs --tables src/tables --snapshot schema-snapshot.json --fix

# YAML -> TS manifest derleme / CI kontrolü
node cli/sync-manifests.mjs --manifest-dir src/schema-manifest
node cli/sync-manifests.mjs --manifest-dir src/schema-manifest --check

# Release alma
node cli/release.mjs --rc --patch --dry-run
node cli/release.mjs --rc --patch --no-push
node cli/release.mjs --channel stable
```

## Test

```bash
node --test tests/kit.smoke.test.mjs
```
