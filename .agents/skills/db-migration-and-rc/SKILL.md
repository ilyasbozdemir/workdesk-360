---
name: db-migration-and-rc
description: >-
  WorkDesk 360 / TEMİN 360 SQLite şema değişikliği, migration ekleme, schema manifest
  senkronizasyonu ve RC (Release Candidate) alma kuralları. Tablolara sütun veya yeni tablo
  eklenirken ya da "rc al" / "release al" istendiğinde ZORUNLU olarak uygulanır.
---

# Veritabanı Migration ve RC Alma Yönergesi (TEMİN 360)

Bu skill, veritabanında yapılan **herhangi bir sütun veya tablo değişikliğinin** mutlaka migration ve şema manifesti üzerinden yönetilmesini ve RC (`v1.0.0-rc.*`) alınırken tutarlı biçimde dondurulmasını garanti eder.

---

## 1. Tabloya Yeni Sütun veya Yeni Tablo Eklerken (Zorunlu Adımlar)

Bir tabloya (`packages/database/src/tables/*.ts`) yeni sütun, indeks veya yeni tablo eklediğinde **asla yalnızca tablo tanım dosyasını güncelleyip bırakma**:

1. **Tablo Tanımını Güncelle (`packages/database/src/tables/*.ts`)**:
   - Fiziksel sütunu/kısıtı tanımla; geriye dönük uyumlu alias varsa açıkça belirt.
2. **Migration Adımını Yaz (`packages/database/src/index.ts` veya `packages/database/src/migrations/*.ts`)**:
   - `initializeDatabase()` içinde yeni şema sürümüyle (örn. `v54`) `PRAGMA table_info(...)` kontrolü yaparak güvenli `ALTER TABLE ... ADD COLUMN` / `CREATE TABLE IF NOT EXISTS` migration bloğunu ekle.
   - `CURRENT_SCHEMA_VERSION` / app sürüm sabitini artır.
   - Eski `.temin` dosyalarının otomatik göç ettiğini doğrula (`schemaIntegrity.test.ts` veya yeni migration testi).
3. **Aktif Şema Manifestini Güncelle (`packages/database/src/schema-manifest/1.0.0-beta.current.yaml`)**:
   - `schema_max` değerini yeni şema sürümüne çıkar ve `changes` altına `columns_added` / `tables_added` / `raw_sql` girdisini işle.
   - **Manuel olarak numaralı manifest (`rc.92.ts`, `beta.235.ts`) oluşturma** — hepsi `1.0.0-beta.current.yaml` içinde birikir ve RC sırasında otomatik dondurulur.
4. **Sorgulardaki Hayalet Sütunları Önle (KRİTİK — aciklama hatası)**:
   - `data.mapping.ts`, Repository veya `resolveSingleColumn.ts` içinde veritabanında **olmayan** bir sütun adı (`SELECT <olmayan_sutun> AS res_val FROM ...`) kullanma. Bu, çalışma zamanında `no such column: <sutun>` hatası ve `schema auto-repair` uyarısı üretir.
   - **Gerçek olay (2026-12):** `DATA_TeminDosyasi` için `aciklama` sütunu istendi; fiziksel şemada bu kolon yok (gerçek kolon `isin_aciklamasi`). Migration eklenmeden bırakılan mapping, uygulama açılırken `no such column: aciklama` hatası verdi.
   - **Kural:** Bir şablona/repository'a yeni alan eklerken önce `packages/database/schema-snapshot.json` veya `packages/database/src/tables/*.ts` içinden **kolonun gerçekten var olduğunu doğrula**. Yoksa:
     - ya doğru fiziksel kolon adını kullan (`aciklama` yerine `isin_aciklamasi`),
     - ya da yukarıdaki adım 2/3 ile **migration + manifest** ekleyip kolonu gerçekten oluştur.
   - Hayalet sütun bırakmak **ASLA** kabul edilemez; "sonra eklerim" diye bırakma.
5. **Derle ve Şemayı Doğrula**:
   ```bash
   pnpm --filter @dt/database build
   pnpm check:schema
   ```
   - Tutarsızlık varsa `pnpm fix:schema` ile `schema-snapshot.json`'ı güncelle.

---

## 2. RC Alma (`rc al`) Süreci

Kullanıcı `rc al` veya yeni RC çıkılmasını istediğinde sırasıyla şunları uygula:

1. **Ön Kontroller**:
   - Şema manifest senkronizasyonu & doğrulama: `pnpm manifest:sync` ve `pnpm check:schema`.
   - `@dt/database` derlemesi ve ilgili testler / typecheck'ler (`pnpm --filter temin360-desktop typecheck`).
   - Çalışma ağacındaki bekleyen geliştirmelerin kapsam dışı/geçici dosyalar içermediğinden emin ol.
2. **Release Scriptini Çalıştır (`apps/temin360-desktop/scripts/release.js`)**:
   - Kullanım:
     - Önizleme için: `node apps/temin360-desktop/scripts/release.js --rc --patch --dry-run`
     - Yerel RC (commit + tag, push'suz): `node apps/temin360-desktop/scripts/release.js --rc --patch --no-push`
     - Uzak sunucuya push ile: yalnızca kullanıcı açıkça onay verdiğinde `--no-push` olmadan çalıştır.
   - Script şunları otomatik yapar:
     - `1.0.0-rc.N` → `1.0.0-rc.(N+1)` sürümünü hesaplar ve monorepo `package.json` dosyalarını günceller.
     - `1.0.0-beta.current.yaml` içindeki değişiklikleri `versions/rc/rc.(N+1).ts` ve `manifests.rc.ts` içine dondurur (`beta.current` bozulmadan korunur).
     - `packages/database/src/schema-manifest/apps/temin360/manifest.{ts,yaml}` sürümünü günceller.
     - `chore: release v1.0.0-rc.(N+1)` commit'ini ve `v1.0.0-rc.(N+1)` tag'ini oluşturur.
