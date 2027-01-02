# Release, Uygulama Sürümü ve Veritabanı Şema Yönetimi (WorkDesk 360 / TEMİN 360)

> Bu doküman, WorkDesk 360 monorepo'sunda her release sürümü (`alpha`, `beta`, `rc`, `stable`) alındığında **uygulama sürümlerinin** ve **SQLite veritabanı şema/migration sürümlerinin** programatik olarak nasıl yönetildiğini, hangi script'lerin hangi sırayla çalıştığını ve CI/CD hattıyla nasıl birleştiğini uçtan uca açıklar.

- **Mevcut Uygulama Sürümü:** `1.0.0-rc.127` (Kaynak: [package.json](file:///d:/Github/ilyas-bozdemir/workdesk-360/package.json))
- **Mevcut Veritabanı Şema Sürümü (`schema_max`):** `57` (Kaynak: [manifest.yaml](file:///d:/Github/ilyas-bozdemir/workdesk-360/packages/database/src/schema-manifest/apps/temin360/manifest.yaml))
- **Temel Prensip:** *Uygulama sürümü (SemVer)* ile *veritabanı şema sürümü (monotonic integer)* birbirinden ayrılmıştır; her uygulama sürümü bir **şema manifesti** üzerinden desteklediği şema aralığını (`schema_min`..`schema_max`) beyan eder.

---

## 1. Genel Mimari Özet

```mermaid
flowchart TD
    subgraph SSOT ["Tek Gerçeklik Kaynakları (SSOT)"]
        VP["version-policy.yaml<br/>(Kanal & SemVer Kuralları)"]
        TB["packages/database/src/tables/*.ts<br/>(Fiziksel Tablo Tanımları)"]
        YM["schema-manifest/*.yaml<br/>(Deklaratif Şema Geçmişi)"]
        PM["migrations/schema-v53..v57.ts<br/>(Prosedürel Karmaşık Göçler)"]
    end

    subgraph BUILD ["Release Öncesi Otomasyon (Node Scriptleri)"]
        SM["scripts/sync-manifests.mjs<br/>YAML → TS Derleyici"]
        CS["scripts/check-schema.mjs<br/>tables/*.ts ↔ schema-snapshot.json"]
        VM["versionManager.ts<br/>SemVer Hesaplama & Doğrulama"]
        RJ["release.js<br/>Sürüm Bump, Manifest Dondurma, Commit & Tag"]
        GN["generate-release-notes.js<br/>Git Log → Changelog"]
    end

    subgraph CI ["CI/CD (GitHub Actions)"]
        WF["release.yml / release-temin360.yml<br/>Build, Check, Package (.exe/.yml/.blockmap)"]
        GH["GitHub Release<br/>(prerelease / make_latest)"]
    end

    subgraph RUNTIME ["Çalışma Zamanı (Kullanıcı Makinesi / .temin Dosyası)"]
        RM["migrate.ts → runMigrations()<br/>v_old → schema_max (Transaction)"]
        SY["schema-sync.ts → syncDatabaseSchema()<br/>Eksik Tablo/Kolon Tamamlama"]
        DB[("SQLite .temin<br/>settings.dbSchemaVersion<br/>schema_migrations")]
    end

    VP --> VM --> RJ
    YM --> SM --> RJ
    TB --> CS --> RJ
    RJ --> GN --> WF --> GH
    PM --> RM
    SM -. "Derlenmiş TS Manifestler" .-> RM
    RM --> DB
    SY --> DB
```

---

## 2. Uygulama Sürümleme (SemVer & Kanal Politikası)

Uygulama sürümleri **merkezi bir politika dosyası** ve **merkezi bir yöneticiden** yönetilir:

- Politika: [version-policy.yaml](file:///d:/Github/ilyas-bozdemir/workdesk-360/apps/temin360-desktop/resources/version-policy.yaml)
- Motor: [versionManager.ts](file:///d:/Github/ilyas-bozdemir/workdesk-360/apps/temin360-desktop/src/shared/version/versionManager.ts)

### 2.1 Kanal Hiyerarşisi ve Politikalar

| Kanal | Sıra (`channelOrder`) | Prerelease mi? | Açıklama | GitHub Release Davranışı |
|---|---:|---|---|---|
| `alpha` | `1` | Evet | Geliştirici / deneysel sürüm | `prerelease: true`, `make_latest: false` |
| `beta` | `2` | Evet | Erken erişim (Early Access) | `prerelease: true`, `make_latest: false` |
| `rc` *(varsayılan)* | `3` | Evet | Sürüm adayı (Release Candidate) | `prerelease: true`, `make_latest: false` |
| `stable` | `4` | Hayır | Kararlı sürüm | `prerelease: false`, `make_latest: true` |

**Geçiş ve güncelleme kuralları (`version-policy.yaml`):**
- `scheme: semver` — yalnızca SemVer ayrıştırma/karşılaştırma desteklenir.
- `tagPrefix: 'v'` — Git tag öneki `v` (örn: `v1.0.0-rc.127`).
- `allowAutoUpdate: true` — otomatik güncelleyici prerelease kanallarını kontrol edebilir.
- `allowChannelUpgrade: true` — kanal yükseltmesine izin verilir (`alpha → beta → rc → stable`).
- `allowChannelDowngrade: false` — kanal düşürmesi engellenir (`rc → beta`, `stable → rc` yasak).

### 2.2 `versionManager.ts` Sorumlulukları

- `loadVersionPolicy()`: `version-policy.yaml` dosyasını okur ve `validateVersionPolicy()` ile tüm zorunlu alanları doğrular. Dosya eksik veya bozuksa sessizce varsayılana dönmez; açık hata fırlatır (`fallbackToDefault: true` verilmedikçe).
- `computeNextVersion(currentVersion, { channel, rc, patch })`: Hedef kanala ve `--patch` bayrağına göre bir sonraki SemVer sürümünü hesaplar (örn: `1.0.0-rc.127` → `1.0.0-rc.128` veya `1.0.0-rc.127` → `1.0.0`).
- `checkTagExists(tag, gitRoot)`: Aynı Git tag'inin repoda daha önce oluşturulup oluşturulmadığını dosya değiştirmeden önce kontrol eder.
- `findPreviousTag(tag, gitRoot)` & `getReleaseHeader(tag, policy)`: Changelog üretimi için önceki tag'i ve kanal bazlı başlığı döndürür.

### 2.3 Sürüm Numarası Güncellenen Paketler

`release.js` çalıştığında sürüm (`version`) şu `package.json` dosyalarına yazılır:
1. Kök `package.json`
2. `packages/database/package.json`
3. `packages/document-templates/package.json`
4. `packages/document-engine/package.json`

CI/CD aşamasında ise (`release.yml` ve `release-temin360.yml`), Git tag'inden okunan sürüm ilgili masaüstü uygulamasının `package.json` dosyasına doğrudan senkronlanır:
```bash
npm pkg set version=$VERSION
```

---

## 3. Veritabanı Şema ve Migration Yönetimi

Veritabanı sürüm yönetimi **3 katmanlı** bir mimariyle yürütülür:

### 3.1 Katman 1 — Fiziksel Şema Tanımları ve Snapshot Kontrolü

- Tüm tablo, kolon, varsayılan değer ve kısıt tanımları `packages/database/src/tables/*.ts` altında tutulur.
- [schema-snapshot.json](file:///d:/Github/ilyas-bozdemir/workdesk-360/packages/database/schema-snapshot.json) son onaylanmış tablo/kolon haritasını saklar.
- [check-schema.mjs](file:///d:/Github/ilyas-bozdemir/workdesk-360/scripts/check-schema.mjs) sıfır bağımlılıklı bir doğrulayıcıdır:
  - `pnpm check:schema`: `tables/*.ts` ile `schema-snapshot.json` arasındaki yeni/silinen tablo ve kolonları kıyaslar. Uyuşmazlık varsa exit code `1` döner ve **release'i durdurur**.
  - `pnpm fix:schema` (`--fix`): Şema değişikliğini onaylayıp `schema-snapshot.json`'ı günceller.

### 3.2 Katman 2 — YAML → TypeScript Şema Manifest Hattı

YAML dosyaları **Tek Gerçeklik Kaynağı (SSOT)** kabul edilir. [sync-manifests.mjs](file:///d:/Github/ilyas-bozdemir/workdesk-360/scripts/sync-manifests.mjs) bunları TypeScript modüllerine derler:

```text
packages/database/src/schema-manifest/
├── 1.0.0-current.yaml              # Aktif geliştirme değişiklikleri (fallback: 1.0.0-beta.current.yaml)
├── 1.0.0-beta.current.yaml         # Uyumluluk kopyası
├── yaml/
│   ├── rc/1.0.0-rc.N.yaml          # Dondurulmuş RC şema manifestleri
│   └── beta-XXX-YYY/               # Dondurulmuş Beta şema manifestleri
├── versions/
│   ├── current.version.ts          # 1.0.0-current.yaml'dan otomatik derlenir
│   ├── beta.current.ts             # Uyumluluk için otomatik derlenir
│   ├── alpha/alpha.N.ts
│   ├── beta-001-100/ .. beta-201-300/
│   └── rc/rc.N.ts                  # yaml/rc/1.0.0-rc.N.yaml'dan otomatik derlenir
├── manifests.alpha.ts              # Alpha kanal dizisi
├── manifests.beta.ts               # Beta kanal dizisi
├── manifests.rc.ts                 # RC kanal dizisi
├── manifests.ts                    # Tüm kanalları birleştiren export ([...alpha, ...beta, ...rc, current])
└── apps/
    ├── temin360/manifest.{yaml,ts}
    ├── ihale360/manifest.{yaml,ts}
    └── devlet-ihale-2886/manifest.{yaml,ts}
```

**`sync-manifests.mjs` modları:**
- `pnpm manifest:sync` — Tüm YAML dosyalarını TS'ye derler.
- `pnpm manifest:check` (`--check`) — YAML ile TS arasında fark varsa CI'da hata verir.
- `node scripts/sync-manifests.mjs --propagate` — `current` YAML'daki `schema_max`, `release_date` ve `changes` alanlarını aktif RC YAML'ına ve `apps/temin360/manifest.yaml` dosyasına yayar.

#### Uygulama Bazlı Şema Ayrımı (Suite Desteği)

`packages/database/src/migrate.ts` içindeki `resolveMigrationChanges(fromVersion, options)` fonksiyonu:
1. Uygulamanın manifestosunda `inheritsHistoricalSuiteManifests: true` ise (örn. `temin360-desktop`) tarihsel ortak manifestleri (`v1..v45`) yükler.
2. Ardından uygulamaya özel manifestteki değişiklikleri (`v46..v57`) ekler.
3. Yalnızca `change.schema > fromVersion && change.schema <= maxSchema` aralığındaki bekleyen adımları sıralayıp döndürür.

### 3.3 Katman 3 — Çalışma Zamanı Göç Motoru (`migrate.ts` & `schema-sync.ts`)

Kullanıcı uygulamayı güncellediğinde ve eski bir `.temin` (SQLite) dosyası açıldığında şu mekanizma çalışır:

#### A. Versiyonlu Migration Motoru ([migrate.ts](file:///d:/Github/ilyas-bozdemir/workdesk-360/packages/database/src/migrate.ts))

1. Veritabanında iki meta yapı garanti edilir:
   - `settings (key PRIMARY KEY, value)` → aktif şema sürümü `dbSchemaVersion` anahtarında tutulur.
   - `schema_migrations (version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL)` → uygulanan her şema adımı zaman damgasıyla kaydedilir.
2. **Transaction ve FK Yönetimi:**
   - Tüm bekleyen migration adımları `db.transaction(...)` içinde atomik olarak çalışır.
   - Tablo yeniden inşası (table recreation) içeren prosedürel göçlerde (`v53`, `v54`, `v57`), SQLite kuralı gereği `PRAGMA foreign_keys = OFF` transaction **dışından** ayarlanır ve `finally` bloğunda önceki durumuna geri döndürülür.
3. **Adım Çalıştırma Önceliği:**
   - **Özel prosedürel göçler (`packages/database/src/migrations/`):**
     - `v53`: `runV53FirmaExpansionMigration()` — Firma modülü genişletmesi ve `DATA_TeminFirma` sadeleştirmesi.
     - `v54`: `runV54DocumentInstanceMigration()` — `DATA_TeminBelgeSnapshot` (`document_id`, `scope_*`, `version`, `is_locked`) ve `DATA_TeminBelgeRevizyon`.
     - `v55`: `runV55SablonDogrulamaMigration()` — `DATA_SablonDogrulama` tablosu.
     - `v57`: `runV57FieldEncryptionMigration()` — AES-256-GCM alan şifreleme ve HMAC-SHA256 `*_bidx` blind index kolon/indeksleri.
   - **Deklaratif manifest adımları:**
     - `tables_added`: `CREATE TABLE IF NOT EXISTS ...` + varsa `initialData` seed kayıtları (`INSERT OR IGNORE`).
     - `columns_added`: `ALTER TABLE ... ADD COLUMN ...` (SQLite'ın izin vermediği dinamik `CURRENT_TIMESTAMP` / `CURRENT_DATE` / `CURRENT_TIME` default'ları filtrelenir; `duplicate column` hataları idempotent biçimde atlanır).
     - `raw_sql`: Özel DDL, indeks, FTS5 sanal tablo ve trigger ifadeleri çalıştırılır.
4. Her adımdan sonra `settings.dbSchemaVersion` ve `schema_migrations` güncellenir.
5. `appManifest?.app` varsa `settings.appId` yazılır.

#### B. Bildirime Dayalı Otomatik Şema Eşitleyici ([schema-sync.ts](file:///d:/Github/ilyas-bozdemir/workdesk-360/packages/database/src/schema-sync.ts))

- `syncDatabaseSchema(db, schemaDef)`: Canlı SQLite şemasını `tables/*.ts` ile `PRAGMA table_info` üzerinden kıyaslar; eksik tablo ve eksik kolonları güvenle tamamlar.
- `recreateTableSafely(db, tableName, newTableDef)`: Kolon tipi değişimi, kolon silme veya kısıt (CHECK/UNIQUE/FK) değişikliklerinde veriyi kaybetmeden **geçici tablo → ortak kolonları kopyala → eski tabloyu sil → yeniden adlandır** adımlarını transaction içinde yürütür.

---

## 4. `release.js` Programatik Akışı (Adım Adım)

Release işlemi [release.js](file:///d:/Github/ilyas-bozdemir/workdesk-360/apps/temin360-desktop/scripts/release.js) tarafından yürütülür:

```mermaid
sequenceDiagram
    participant Dev as Geliştirici / Agent
    participant RJ as release.js
    participant SM as sync-manifests.mjs
    participant CS as check-schema.mjs
    participant VM as versionManager.ts
    participant FS as Git & Dosya Sistemi
    participant GN as generate-release-notes.js

    Dev->>RJ: node release.js --rc --patch [--dry-run | --no-push]
    RJ->>FS: 0. git status --porcelain (Temiz çalışma alanı kontrolü)
    RJ->>SM: 0.0 YAML → TS manifest senkronizasyonu
    RJ->>CS: 0.1 tables/*.ts ↔ schema-snapshot.json doğrulaması
    alt Şema uyuşmazlığı varsa
        CS-->>RJ: exit(1) — Release durdurulur!
    end
    RJ->>VM: 1. computeNextVersion() & checkTagExists()
    RJ->>FS: 1.2 Mevcut dal kontrolü (otomatik release/* dalı açılmaz)
    RJ->>FS: 2. package.json dosyalarına yeni version yazılır
    RJ->>FS: 3. finalizeCurrentSchemaManifest(version)
    Note over RJ,FS: RC ise beta.current korunur (kopyalanır)<br/>Beta/Alpha/Stable ise taşınır ve sıfırlanır
    RJ->>FS: 4. stageReleaseFiles()
    RJ->>FS: 5. git commit -m "chore: release vX.Y.Z"
    RJ->>GN: 6. Commit geçmişinden kategorize Changelog üret
    RJ->>FS: git tag -a vX.Y.Z -m "Release vX.Y.Z"
    opt --no-push verilmediyse
        RJ->>FS: 7. git push -u origin HEAD && git push origin vX.Y.Z
    end
```

### 4.1 `finalizeCurrentSchemaManifest(version, dryRun)` Ne Yapar?

1. Aktif manifesti (`versions/current.version.ts` veya `versions/beta.current.ts`) ve YAML kaynağını okur.
2. Sürüm kanalına göre hedef klasörü ve dosya adını belirler:
   - `-rc.N` → `versions/rc/rc.N.ts` ve `yaml/rc/1.0.0-rc.N.yaml`
   - `-alpha.N` → `versions/alpha/alpha.N.ts` ve `yaml/alpha/1.0.0-alpha.N.yaml`
   - `-beta.N` → `versions/beta-XXX-YYY/beta.N.ts` ve `yaml/beta-XXX-YYY/1.0.0-beta.N.yaml`
   - kararlı (`1.0.0`) → `versions/stable/stable.1_0_0.ts` ve `yaml/stable/1.0.0.yaml`
3. **`app` ve tarih damgasını** yeni sürüme göre günceller ve hedefe yazar.
4. **Kanal bazlı aktif dosya davranışı:**
   - **RC sürümünde (`isRc === true`):** `beta.current.ts` ve YAML kaynağı **bozulmadan korunur** (kopyası alınır), böylece beta geliştirme akışı kesintiye uğramaz.
   - **Beta / Alpha / Stable sürümünde:** aktif `current` dosyası taşınır ve `changes: []` ile taze bir `1.0.0-beta.current` oluşturulur.
5. İlgili kanal dizinine (`manifests.rc.ts`, `manifests.beta.ts` veya `manifests.alpha.ts`) otomatik `import` ve array kaydı ekler.
6. `packages/database/src/schema-manifest/apps/temin360/manifest.{ts,yaml}` dosyalarında `version` ve `release_date` alanlarını günceller.

### 4.2 Stage Edilen Release Hedefleri (`releaseTargets`)

`release.js` çalışma ağacındaki ilgisiz dosyaları yanlışlıkla commit etmez; yalnızca şu hedefleri stage eder:
- `package.json`, `apps/temin360-desktop/package.json`, `apps/ihale360-desktop/package.json`
- `packages/database/package.json`, `packages/document-templates/package.json`, `packages/document-engine/package.json`
- `packages/database/schema-snapshot.json`, `packages/database/src/schema-snapshot`
- `packages/database/src/schema-manifest`
- `apps/temin360-desktop/src/renderer/src/generated-loc.json`
- `apps/temin360-desktop/scripts/release.js`

---

## 5. CI/CD ve GitHub Release Süreci

Tag push edildiğinde GitHub Actions iş akışları tetiklenir:

- **Genel Suite Release:** [release.yml](file:///d:/Github/ilyas-bozdemir/workdesk-360/.github/workflows/release.yml) → `v*`, `workdesk-v*` tag'lerinde tetiklenir.
- **TEMİN 360 Özel Release:** [release-temin360.yml](file:///d:/Github/ilyas-bozdemir/workdesk-360/.github/workflows/release-temin360.yml) → `temin360-v*` tag'lerinde tetiklenir.

### Pipeline Adımları

1. **Tag → `package.json` senkronizasyonu:** Tag adından sürüm çıkarılır ve ilgili app `package.json` dosyasına yazılır.
2. **Bağımlılık kurulumu:** `pnpm install --frozen-lockfile` (`node-version: 22`, `pnpm: 10`).
3. **Çekirdek paket derlemesi (zorunlu sıra):**
   ```bash
   pnpm --filter @worksuite-360/core build
   pnpm --filter @worksuite-360/export build
   pnpm --filter @worksuite-360/telemetry-node... build
   pnpm --filter @dt/database build
   ```
4. **Release öncesi kalite kapıları:**
   ```bash
   pnpm check:schema
   pnpm --filter @temin360/document-templates typecheck
   pnpm --filter temin360-desktop typecheck:node
   pnpm --filter temin360-desktop typecheck:web
   pnpm --filter @temin360/document-templates test
   pnpm --filter temin360-desktop test:electron
   ```
5. **Paketleme:** `pnpm build && npx electron-builder --win --x64 -p never` ile `.exe`, `.exe.blockmap` ve `latest.yml` üretilir.
6. **Release Notları:** [generate-release-notes.js](file:///d:/Github/ilyas-bozdemir/workdesk-360/apps/temin360-desktop/scripts/generate-release-notes.js) önceki tag ile yeni tag arasındaki commit'leri kategorize eder (`feat`, `fix`, `refactor`/`perf`/`style`, `test`, `docs`, `other`).
7. **Yayınlama:** `softprops/action-gh-release@v2` ile dosyalar GitHub Release'e eklenir (`rc`/`beta`/`alpha` için `prerelease: true`, `stable` için `make_latest: true`).

---

## 6. Zorunlu Geliştirici Kuralları

### 6.1 Tabloya Yeni Sütun veya Yeni Tablo Eklerken

1. **Tablo tanımını güncelle:** `packages/database/src/tables/*.ts`
2. **Migration adımını yaz:** `packages/database/src/index.ts` veya `packages/database/src/migrations/schema-vXX-*.ts` içine `PRAGMA table_info(...)` kontrollü, idempotent migration ekle.
3. **Aktif şema manifestini güncelle:** `packages/database/src/schema-manifest/1.0.0-current.yaml` (veya `1.0.0-beta.current.yaml`) içinde `schema_max` değerini artırıp `changes` altına ekle. **Manuel olarak numaralı `rc.N.ts` / `beta.N.ts` oluşturma.**
4. **Hayalet sütun bırakma:** `data.mapping.ts` veya repository sorgularında fiziksel şemada olmayan kolon adı kullanma (örn. gerçek olay: `DATA_TeminDosyasi` için `aciklama` yerine fiziksel kolon `isin_aciklamasi` kullanılmalıdır; aksi halde `no such column` hatası oluşur).
5. **Doğrula ve derle:**
   ```bash
   pnpm manifest:sync
   pnpm --filter @dt/database build
   pnpm check:schema
   ```
   Yeni şema değişikliği bilinçliyse `pnpm fix:schema` ile `schema-snapshot.json`'ı güncelle.

### 6.2 RC (`v1.0.0-rc.*`) Alırken

1. Ön kontroller: `pnpm manifest:sync`, `pnpm check:schema`, `pnpm --filter temin360-desktop typecheck`.
2. Önizleme: `node apps/temin360-desktop/scripts/release.js --rc --patch --dry-run`
3. Yerel RC (commit + tag, push'suz): `node apps/temin360-desktop/scripts/release.js --rc --patch --no-push`
4. Uzak sunucuya push (yalnızca açık onay ile): `node apps/temin360-desktop/scripts/release.js --rc --patch`

---

## 7. Komut Referans Tablosu

| Komut | Açıklama |
|---|---|
| `pnpm check:schema` | `tables/*.ts` ile `schema-snapshot.json` tutarlılığını kontrol eder |
| `pnpm fix:schema` | `schema-snapshot.json` dosyasını güncel tablo tanımlarıyla eşitler |
| `pnpm manifest:sync` | YAML şema manifestlerini TypeScript dosyalarına derler |
| `pnpm manifest:check` | YAML ve TS manifestlerinin senkron olup olmadığını kontrol eder |
| `pnpm release:rc:dry` | RC sürüm geçişini hiçbir değişiklik yapmadan önizler |
| `pnpm release:rc:patch:local` | Yeni RC sürümünü yerel commit + tag olarak oluşturur (push'suz) |
| `pnpm release:rc:patch` | Yeni RC sürümünü oluşturur ve remote'a push eder |
| `pnpm release:rc:publish` | RC release + `temin360-desktop build:win` paketlemesi |
| `node .../release.js --channel stable` | RC'den kararlı sürüme (`1.0.0`) geçiş |
| `node .../release.js --skip-manifest` | Şema manifest dondurma adımını atlar |
| `node .../release.js --fix-schema` | Release sırasında şema snapshot'ı otomatik eşitler |
| `node .../release.js --allow-dirty` | Kirli git çalışma alanını yok sayarak release almayı zorlar |

---

## 8. Kod İncelemesinde Tespit Edilen İnce Noktalar

1. **`release.js` → `monorepoPkgs` listesi:** [release.js](file:///d:/Github/ilyas-bozdemir/workdesk-360/apps/temin360-desktop/scripts/release.js#L525-L530) içinde `package.json` yolu kök olarak iki kez yazılıyor; `apps/temin360-desktop/package.json` bu listede açıkça yer almıyor. (Not: Kök `ROOT` üzerinden `writeJSON('package.json', pkg)` `apps/temin360-desktop/package.json`'ı zaten güncellediği için pratikte çalışıyor; yine de okunabilirlik açısından sadeleştirilebilir.)
2. **`1.0.0-current.yaml` vs `apps/temin360/manifest.yaml`:** `1.0.0-current.yaml` içinde `schema_max: 50` görünürken `apps/temin360/manifest.yaml` içinde `schema_max: 57` bulunuyor. Yeni şema değişikliği eklendiğinde önce aktif YAML kaynağı güncellenip `pnpm manifest:sync` çalıştırılmalıdır; aksi halde `release.js` eski `current` YAML kopyasını dondurabilir.
3. **`getDesktopAppVersions()` fallback değeri:** `migrate.ts` içinde `current.apps` yoksa sabit `'1.0.0-rc.7'` fallback'i tanımlıdır; aktif akışta bu değer her zaman manifestten gelir.

---

## 9. Tam Dosya ve Dizin Yapısı

Aşağıdaki ağaç, release ve veritabanı sürüm yönetiminde doğrudan rol oynayan **gerçek monorepo dizin yapısını** gösterir.

### 9.1 Release, Sürümleme ve CI/CD Dosya Yapısı

```text
workdesk-360/
├── package.json                                  # Kök sürüm (1.0.0-rc.127) ve pnpm release:* / check:schema script'leri
├── .agents/skills/db-migration-and-rc/
│   └── SKILL.md                                  # AI ajanları ve geliştiriciler için zorunlu migration/RC kuralları
├── .github/workflows/
│   ├── release.yml                               # Genel monorepo release pipeline (v*, workdesk-v*)
│   ├── release-temin360.yml                      # TEMİN 360 özel release pipeline (temin360-v*)
│   ├── release-ihale360.yml                      # İhale 360 release pipeline
│   ├── release-flowdesk.yml                      # FlowDesk release pipeline
│   └── ci*.yml                                   # PR ve branch doğrulama workflow'ları
├── scripts/
│   ├── check-schema.mjs                          # tables/*.ts ↔ schema-snapshot.json tutarlılık kontrolü (--fix)
│   ├── sync-manifests.mjs                        # YAML → TS şema manifest derleyici (--check, --propagate)
│   ├── check-sql-refs.mjs                        # SQL referans doğrulayıcı
│   ├── check-db.mjs                              # Veritabanı sağlık kontrolü
│   ├── generate-db-types.mjs                     # DB tiplerini üretir (pnpm db:types)
│   └── make-test-db.mjs                          # Test .temin veritabanı üretici
└── apps/temin360-desktop/
    ├── package.json                              # Masaüstü uygulama sürümü (CI'da tag'den senkronlanır)
    ├── resources/
    │   └── version-policy.yaml                   # SemVer kanalları, öncelik ve auto-update politikası (SSOT)
    ├── src/shared/version/
    │   └── versionManager.ts                     # Sürüm ayrıştırma, doğrulama, hesaplama ve tag kontrol motoru
    └── scripts/
        ├── release.js                            # Ana release orchestrator (bump, manifest freeze, commit, tag, push)
        ├── generate-release-notes.js             # Git log → kategorize Markdown changelog üretici
        ├── db-reset.js                           # Geliştirme veritabanı sıfırlama yardımcısı
        └── __tests__/
            ├── releaseRc.test.ts                 # RC release ve manifest dondurma testleri
            ├── versionManager.test.ts            # SemVer/kanal politikası birim testleri
            └── installerIsolation.test.ts        # Kurulum izolasyonu testi
```

### 9.2 Veritabanı ve Şema Manifesti Dosya Yapısı (`packages/database/`)

```text
packages/database/
├── package.json                                  # @dt/database sürümü (release.js tarafından güncellenir)
├── schema-snapshot.json                          # Son onaylanmış tablo/kolon haritası (check-schema.mjs kaynağı)
└── src/
    ├── index.ts                                  # Ana giriş, rawTables[], initializeDatabase(), compatibility views
    ├── BaseTable.ts                              # Tablo DDL tanım yardımcısı (defineTable)
    ├── audit.ts / audit-trail.ts                 # Audit kolonları ve trigger kayıtları
    ├── migrate.ts                                # Versiyonlu göç motoru (resolveMigrationChanges, runMigrations)
    ├── schema-sync.ts                            # Declarative eşitleyici (syncDatabaseSchema, recreateTableSafely)
    ├── types.ts                                  # Ortak veritabanı tipleri
    ├── crypto/
    │   ├── blindIndex.ts                         # HMAC-SHA256 blind index yardımcısı
    │   └── fieldCryptoCodec.ts                   # AES-256-GCM alan şifreleme codec'i
    ├── gateway/                                  # Merkezi veri erişim katmanı
    ├── kysely/                                   # Tip-güvenli Kysely client ve üretilmiş şema tipleri
    ├── schema/                                   # Logical index registry (INDEX_REGISTRY) ve DDL üretici
    ├── seed/                                     # Başlangıç (seed) verileri
    ├── migrations/                               # Prosedürel / karmaşık göç scriptleri (4 adet)
    │   ├── schema-v53-firma-expansion.ts         # v53: Firma modülü genişletmesi + DATA_TeminFirma sadeleştirme
    │   ├── schema-v54-document-instance.ts       # v54: DATA_TeminBelgeSnapshot & DATA_TeminBelgeRevizyon
    │   ├── schema-v55-sablon-dogrulama.ts        # v55: DATA_SablonDogrulama
    │   └── schema-v57-field-encryption.ts        # v57: AES-256-GCM şifreleme ve *_bidx kolon/indeksleri
    ├── tables/                                   # Fiziksel tablo tanımları (61 dosya: 60 tablo + templateVariables.ts)
    ├── __tests__/                                # Şema ve migration doğrulama testleri (3 dosya)
    └── schema-manifest/                          # Çok kanallı ve çok uygulamalı şema geçmişi
        ├── index.ts                              # manifests + appManifests merkezi export
        ├── 1.0.0-current.yaml                    # Aktif geliştirme değişiklikleri (SSOT)
        ├── 1.0.0-beta.current.yaml               # Uyumluluk kopyası
        ├── manifests.ts                          # [...alpha, ...beta, ...rc, currentVersion]
        ├── manifests.alpha.ts                    # Alpha kanal manifest listesi
        ├── manifests.beta.ts                     # Beta kanal manifest listesi
        ├── manifests.rc.ts                       # RC kanal manifest listesi
        ├── apps/                                 # Uygulama bazlı manifestler (Suite ayrımı)
        │   ├── index.ts
        │   ├── temin360/manifest.{yaml,ts}       # Doğrudan Temin (schema_max: 57, inheritsHistoricalSuiteManifests: true)
        │   ├── ihale360/manifest.{yaml,ts}       # İhale 360 (4734 Md. 19/21)
        │   └── devlet-ihale-2886/manifest.{yaml,ts}  # Devlet İhale (2886)
        ├── yaml/                                 # Dondurulmuş YAML manifest kaynakları
        │   ├── alpha/
        │   ├── beta-001-100/
        │   ├── beta-101-200/
        │   ├── beta-201-300/
        │   └── rc/                               # 122 adet (1.0.0-rc.*.yaml)
        └── versions/                             # Derlenmiş TS manifest modülleri
            ├── current.version.ts                # 1.0.0-current.yaml'dan üretilir
            ├── beta.current.ts                   # Uyumluluk dosyası
            ├── alpha/                            # 18 adet (alpha.*.ts)
            ├── beta-001-100/                     # 11 adet (beta.*.ts)
            ├── beta-101-200/                     # 24 adet (beta.*.ts)
            ├── beta-201-300/                     # 33 adet (beta.*.ts)
            └── rc/                               # 122 adet (rc.*.ts)
```

### 9.3 Tablo Dosyaları Gruplaması (`packages/database/src/tables/` — 61 Dosya)

| Grup / Önek | Dosya Sayısı | Örnek / Kapsam |
|---|---:|---|
| `tanim-*.table.ts` (`TANIM_*`) | 32 | Kurum, birim, personel, roller, mevzuat, aşama, alım türü, KİK limitleri, firma/kişi/banka/iletişim, kalem, poz, taşınır/OKAS/bütçe kodları, komisyon, ambar, şablon ve yer tutucular |
| `data-*.table.ts` (`DATA_*`) | 25 | Temin/ihale dosyası, kalem, firma, teklif, komisyon, belge, snapshot, revizyon, şablon doğrulama, ihtiyaç raporu, TİF, ambar stok/hareket, not/görev, kütüphane belgeleri |
| `sablon-*.table.ts` (`SABLON_*`) | 1 | `sablon-placeholder.table.ts` |
| `faturalar.table.ts` | 1 | Tedarikçi faturaları (seri-yıl-sıra ve VKN bazlı tekilleştirilmiş) |
| `log-*.table.ts` (`LOG_*`) | 1 | `log-system-log.table.ts` (sistem denetim ve günlük kayıtları) |
| `templateVariables.ts` | 1 | Şablon değişken tanımları (fiziksel tablo değildir) |

### 9.4 Çalışma Zamanında Kullanıcı Dosyası Yapısı (`.temin` SQLite)

Her kullanıcı/idare verisi tek bir SQLite `.temin` dosyasında taşınır. Release sonrasında yeni uygulama bu dosyayı açtığında içindeki sürüm izleme tabloları şu şekilde çalışır:

| SQLite Tablosu / Anahtar | Rolü |
|---|---|
| `settings` → `dbSchemaVersion` | Dosyanın en son hangi şema sürümüne (`1`..`57`) göç edildiğini tutar |
| `settings` → `appId` | Dosyanın ait olduğu uygulama kimliğini (`temin360-desktop` vb.) tutar |
| `schema_migrations` (`version`, `applied_at`) | Uygulanan her migration adımının tarihçesini kayıt altında tutar |
| `TANIM_*`, `DATA_*`, `SABLON_*`, `faturalar`, `LOG_*` | Uygulamanın iş verileri ve denetim logları |
| `fts_dosya` *(virtual table)* | `DATA_TeminDosyasi` için Türkçe normalize edilmiş FTS5 tam metin arama indeksi |

