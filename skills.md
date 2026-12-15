# TEMİN 360 — Agent Becerileri (Skills)

Bu dosya, WorkDesk 360 / TEMİN 360 monorepo'sunda çalışan AI ajanlarının ve geliştiricilerin **zorunlu** olarak uyması gereken operasyonel becerileri özetler. Kaynak skill dosyası: `.agents/skills/db-migration-and-rc/SKILL.md`.

---

## Skill: `db-migration-and-rc`

**Ne zaman uygulanır:** SQLite şemasında herhangi bir değişiklik (yeni sütun, yeni tablo, indeks) yapılacağında ya da `rc al` / `release al` istendiğinde.

### 1. Tabloya Yeni Sütun veya Yeni Tablo Eklerken (Zorunlu Adımlar)

Bir tabloya (`packages/database/src/tables/*.ts`) yeni sütun, indeks veya yeni tablo eklediğinde **asla yalnızca tablo tanım dosyasını güncelleyip bırakma**:

1. **Tablo Tanımını Güncelle** (`packages/database/src/tables/*.ts`)
   - Fiziksel sütunu/kısıtı tanımla; geriye dönük uyumlu alias varsa açıkça belirt.
2. **Migration Adımını Yaz** (`packages/database/src/index.ts` veya `packages/database/src/migrations/*.ts`)
   - Yeni şema sürümüyle (örn. `v54`) `PRAGMA table_info(...)` kontrolü yaparak güvenli `ALTER TABLE ... ADD COLUMN` / `CREATE TABLE IF NOT EXISTS` migration bloğunu ekle.
   - `CURRENT_SCHEMA_VERSION` / app sürüm sabitini artır.
   - Eski `.temin` dosyalarının otomatik göç ettiğini doğrula.
3. **Aktif Şema Manifestini Güncelle** (`packages/database/src/schema-manifest/apps/temin360/manifest.yaml`)
   - `schema_max` değerini yeni şema sürümüne çıkar ve `changes` altına `columns_added` / `tables_added` / `raw_sql` girdisini işle.
   - **Manuel olarak numaralı manifest (`rc.92.ts`) oluşturma** — hepsi `current.yaml` içinde birikir ve RC sırasında otomatik dondurulur.
   - `manifest.yaml` kaynaktır; `manifest.ts` `pnpm --filter @dt/database build` (sync-manifests) ile ondan üretilir. İkisini elle farklı düzenleme.

### 2. Sorgulardaki Hayalet Sütunları Önle (KRİTİK — `aciklama` hatası)

`data.mapping.ts`, Repository veya `resolveSingleColumn.ts` içinde veritabanında **olmayan** bir sütun adı (`SELECT <olmayan_sutun> AS res_val FROM ...`) kullanma. Bu, çalışma zamanında `no such column: <sutun>` hatası ve `schema auto-repair` uyarısı üretir.

**Gerçek olay (2026-12-15):**
```
[SEMA UYARISI / EKSIK SUTUN VEYA TABLO TESPIT EDILDI]
>> HATA DETAYI : no such column: aciklama
>> CALISAN SQL : SELECT aciklama AS res_val FROM DATA_TeminDosyasi WHERE id = ? LIMIT 1
```
`DATA_TeminDosyasi` için `aciklama` sütunu istendi; fiziksel şemada bu kolon yok (gerçek kolon `isin_aciklamasi`). Migration eklenmeden bırakılan mapping, uygulama açılırken hata verdi.

**Kural:** Bir şablona/repository'a yeni alan eklerken önce `packages/database/schema-snapshot.json` veya `packages/database/src/tables/*.ts` içinden **kolonun gerçekten var olduğunu doğrula**. Yoksa:
- ya doğru fiziksel kolon adını kullan (`aciklama` yerine `isin_aciklamasi`),
- ya da yukarıdaki adım 2/3 ile **migration + manifest** ekleyip kolonu gerçekten oluştur.

Hayalet sütun bırakmak **ASLA** kabul edilemez; "sonra eklerim" diye bırakma.

### 3. Derle ve Şemayı Doğrula

```bash
pnpm --filter @dt/database build
pnpm check:schema
```

Tutarsızlık varsa `pnpm fix:schema` ile `schema-snapshot.json`'ı güncelle.

---

## Skill: RC Alma (`rc al`)

Kullanıcı `rc al` veya yeni RC çıkılmasını istediğinde sırasıyla:

1. **Ön Kontroller**
   - Şema manifest senkronizasyonu & doğrulama: `pnpm manifest:sync` ve `pnpm check:schema`.
   - `@dt/database` derlemesi ve ilgili testler / typecheck'ler (`pnpm --filter temin360-desktop typecheck`).
   - Çalışma ağacındaki bekleyen geliştirmelerin kapsam dışı/geçici dosyalar içermediğinden emin ol.
2. **Release Scriptini Çalıştır** (`apps/temin360-desktop/scripts/release.js`)
   - Önizleme: `node apps/temin360-desktop/scripts/release.js --rc --patch --dry-run`
   - Yerel RC (commit + tag, push'suz): `node apps/temin360-desktop/scripts/release.js --rc --patch --no-push`
   - Uzak sunucuya push: yalnızca kullanıcı açıkça onay verdiğinde `--no-push` olmadan.
   - Script otomatik yapar:
     - `1.0.0-rc.N` → `1.0.0-rc.(N+1)` sürümünü hesaplar ve monorepo `package.json` dosyalarını günceller.
     - `current.yaml` içindeki değişiklikleri `versions/rc/rc.(N+1).ts` ve `manifests.rc.ts` içine dondurur.
     - `packages/database/src/schema-manifest/apps/temin360/manifest.{ts,yaml}` sürümünü günceller.
     - `chore: release v1.0.0-rc.(N+1)` commit'ini ve tag'ini oluşturur.

---

## Hatırlatma (bu oturumdan ders)

- FTS5 migration'ı (`v51`) eklerken `DROP TRIGGER`/`DROP TABLE` ile self-healing yapmak zorunluydu; yarım kalmış external-content tablosu `T.arama_norm` hatası verdi.
- `search:query` kanalını preload whitelist'ine eklemek gerekti (açıkça izin verilmediği için renderer erişimi engellendi).
- Her şema değişikliği → **tablo tanımı + migration + manifest** üçlüsü birlikte, yoksa RC alınca veya uygulama açılınca patlar.
