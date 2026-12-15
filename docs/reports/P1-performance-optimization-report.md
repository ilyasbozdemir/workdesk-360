# TEMİN 360 — P1 Performans Optimizasyonu Raporu

**Branch:** `fix/p0-data-integrity-and-document-consistency`  
**Önceki P0 Commit:** `40fb52de3fb109f0d364d07ca4580cc0193c2988` (`fix(temin360): ensure document data integrity and financial consistency`)  
**Tarih:** 2026-12-14  
**Kapsam:** Yalnızca TEMİN 360 belge üretim, önizleme ve veri erişim katmanları (P0 veri doğruluğu ve mimari kuralları korunarak).

---

## 1. Tespit Edilen Gerçek Darboğazlar

1. **N+1 IPC / SQL Sorgu Patlaması (`mappingResolver.ts` + `resolveSingleColumn.ts`):**
   - `resolveTemplateData` başlangıçta `DATA_TeminDosyasi` ve `TANIM_Kurum` tablolarını paralel pre-fetch etmesine rağmen sonucu belleğe bağlamıyordu.
   - `resolveSingleColumn` her mapping alanı için ayrı ayrı `SELECT <col> AS res_val FROM ...` ve `LEFT JOIN TANIM_Personel` sorguları çalıştırıyor; 25+ alanlı şablonlarda (örn. `dogrudan-temin-onay-belgesi`) tek bir belge açılışında **27–35+ ayrı IPC/SQL çağrısı** üretiyordu.
2. **Büyük Base64 Logo Dirty Check Maliyeti (`buildComparableSnapshot`):**
   - `useDocumentPreviewData.ts` içinde her React render'ında `buildComparableSnapshot` çağrılıyor ve `solLogo` / `sagLogo` (400 KB+ base64 PNG) doğrudan `JSON.stringify` içine gömülerek her render'da ~800 KB string tahsisi ve serileştirme yapılıyordu.
3. **Tekrarlanan Dosya Liste Sorguları (`loadDosyaLists`):**
   - Aynı dosya içinde şablon değiştirildiğinde veya `dosyaResolver.resolve` + `useDocumentMasterLookups` eşzamanlı çalıştığında `TANIM_Personel`, `TANIM_Birim`, `DATA_TeminFirma` ve `DATA_TeminKomisyon` için 4–5 IPC/SQL sorgusu her seferinde tekrar çalıştırılıyordu.
4. **Eksik SQLite İndeksi (`DATA_TeminBelge.temin_dosya_id`):**
   - `INDEX_REGISTRY` içinde `DATA_TeminKalem`, `DATA_TeminFirma`, `DATA_TeminKalemTeklif` ve `DATA_TeminBelgeSnapshot` için FK indeksleri mevcutken `DATA_TeminBelge.temin_dosya_id` üzerinde hiçbir indeks yoktu; dosya belgeleri sorgusu tam tablo taraması (`SCAN DATA_TeminBelge`) yapıyordu.

---

## 2. Yapılan Gerçek Kod Değişiklikleri

| Alan | Değiştirilen Dosya | Mimari Etki |
|---|---|---|
| N+1 Toplu Prefetch | `packages/document-templates/src/resolver/mappingResolver.ts` | `DATA_TeminDosyasi` + `TANIM_Kurum` + toplu `TANIM_Personel WHERE id IN (...)`, `TANIM_Firma`, `TANIM_Birim` satırları `PrefetchedTableContext` içinde tek seferde yüklenir; logo ve dosya tarihi fallback'leri de aynı bağlamdan okunur. |
| N+1 Tekil Kolon Çözümleme | `packages/document-templates/src/resolver/helpers/resolveSingleColumn.ts` | Önceden yüklenen satırlarda kolon/FK varsa doğrudan bellekten çözer; mock/eksik satır durumunda eski `queryExecutor` yoluna geri düşer. |
| Base64 Logo Dirty Check | `apps/temin360-desktop/src/renderer/src/screens/dosya/components/DocumentPreviewModalV3/hooks/useDocumentPreviewData.ts` | `solLogo`/`sagLogo`/`ortaLogo` için 24 girdilik sınırlı önbellekli **64-bit çift şeritli parmak izi** (`__media:<len>:<16-hex>`) eklendi; `currentSnapshot` `useMemo` ile sarıldı. Modal kapanışında hem `storeDosyaId` hem `propDosyaId` önbelleği temizlenir. Gerçek `formData` base64 verisi hiç değiştirilmez; 1 baytlık logo değişimi dahi algılanır. |
| Dosya İçi Liste Cache & Master Emit | `sourceResolvers.ts`, `birimler.hooks.ts`, `firmalar.hooks.ts` | `loadDosyaLists` için dosya bazlı (`dosyaId`), 30 sn TTL ve maksimum 16 dosya sınırında in-flight deduplication önbelleği + `invalidateDosyaListsCache` eklendi; birim ve firma mutasyonlarında `settings:changed` yayınlanarak master data tutarlılığı sağlandı. |
| SQLite İndeks, Göç & Test Uyumu | `packages/database/src/schema/registry/indexRegistry.ts`, `manifest.yaml`, `manifest.ts`, `schemaManifest.test.ts`, `workspaceSecurity.test.ts` | `idx_teminbelge_dosya_id` indeksi `INDEX_REGISTRY` ve idempotent `v52` şema göçüne eklendi; manifest sürümü `1.0.0-rc.91` ile eşitlendi ve şema/workspace testleri `v52`'ye uyarlandı. |

---

## 3. Optimizasyon Öncesi ve Sonrası Benchmark & Sorgu Karşılaştırması

| Senaryo / Metrik | Öncesi | Sonrası | İyileşme |
|---|---|---|---|
| **25+ Mapping Alanlı Belge (`dogrudan-temin-onay-belgesi`) — Toplam SQL/IPC** | 27–32 sorgu | **≤ 10 sorgu** (tekil N+1 `SELECT ... AS res_val`: **0**) | **~%65–70 sorgu azalması** |
| **25+ Mapping Alanlı Belge — Çözümleme Süresi** | Çoklu IPC gidiş-dönüş | **~17–27 ms** (test koşumu) | Tekil kolon N+1 sıfırlandı |
| **400 KB + 400 KB Base64 Logo Dirty Check (100 iterasyon, 50 kalem, 64-bit hash)** | Ort. `1.4441 ms` / Med. `1.4407 ms` / p95 `1.6640 ms` | **Ort. `0.0471 ms` / Med. `0.0113 ms` / p95 `0.0186 ms`** | **30.7x (ort.) / 127.5x (medyan)** |
| **Dirty Check Serileştirilmiş JSON Boyutu** | `803,249 bayt` (~803 KB) | **`3,267 bayt`** (~3.2 KB) | **%99.6 bellek/serialization azalması** |
| **Aynı Dosyada 4 Eşzamanlı/Ardışık `loadDosyaLists` Çağrısı** | 16 IPC/SQL sorgusu | **4 IPC/SQL sorgusu** (1 toplu tur) | **%75 IPC azalması** |
| **SQLite `DATA_TeminBelge WHERE temin_dosya_id = ?` Planı (2.000 satır, 200 sorgu)** | `SCAN DATA_TeminBelge` (Ort. `0.1141 ms`) | **`SEARCH DATA_TeminBelge USING INDEX idx_teminbelge_dosya_id`** (Ort. `0.0141 ms`) | **8.1x hızlanma** (O(N) → O(log N)) |

---

## 4. Cache Invalidation Tasarımı ve Doğrulaması

`loadDosyaLists` önbelleği deterministik olarak şu kurallarla temizlenir:
- **Dosya kapsamlı olaylar** (`items:changed`, `bids:changed`, `commissions:changed`, `documents:changed`, `dossier:updated`, `dossier:created`, `dossier:deleted`, `status:changed`): Yalnızca `payload.dosyaId` eşleşen dosyanın önbelleği silinir; diğer dosyalar etkilenmez.
- **Master data / çalışma alanı olayları** (`settings:changed`, `workspace:changed`, `workspace:refreshed`): Tüm dosya önbellekleri temizlenir (`TANIM_Personel`, `TANIM_Birim`, `TANIM_Firma` değişimlerinde bayat veri riski sıfır).
- **Dosya kapat/aç ve manuel yenileme:** Modal kapanışında hem `storeDosyaId` hem `propDosyaId` için `invalidateDosyaListsCache` çağrılır; `handleRefreshFromDb` her zaman `{ forceRefresh: true }` ile önbelleği atlar.
- **Doğrulama:** `p1DirtyCheckAndListCache.test.ts` içinde eşzamanlı tekilleştirme, dosya izolasyonu (`101` vs `202`), tekil dosya invalidation, master data invalidation, eksik/string `dosyaId` fail-safe temizliği, kapat/aç ve `forceRefresh` senaryoları test edildi.

---

## 5. SQLite İndeks ve Migration Değerlendirmesi

- **İndeks:** `CREATE INDEX IF NOT EXISTS idx_teminbelge_dosya_id ON DATA_TeminBelge(temin_dosya_id);`
- **Duplicate Kontrolü:** `DATA_TeminBelge` üzerinde önceden başka indeks yoktu; duplicate indeks oluşmadı.
- **Yazma ve Boyut Etkisi:** Yalnızca tekil `INTEGER` yabancı anahtar kolonu indekslendiğinden yazma maliyeti ihmal edilebilir düzeydedir (belge başına 1 B-tree integer girişi; binlerce belgede dahi birkaç KB).
- **Uyumluluk:** `v51 -> v52` göçü 200 satırlı örnek veritabanında 2 kez üst üste idempotent olarak çalıştırıldı; yeni `.temin` veritabanlarında (`initializeDatabase`) indeks otomatik kurulu geldi.

---

## 6. Test, Typecheck ve P0 Regresyon Sonuçları

| Paket / Test Paketi | Sonuç |
|---|---|
| `packages/document-templates` — `p1MappingPerformance.test.ts` | **GEÇTİ (1/1)** |
| `packages/document-templates` — `mappingResolver.test.ts`, `p0TemplateMappingCoverage.test.ts`, `stage5DocumentLifecycle.test.ts` | **GEÇTİ (42/42)** |
| `packages/document-engine` — Tüm test paketi (`p0DataIntegrity.test.ts` dahil) | **GEÇTİ (5/5 dosya, 29/29 test)** |
| `apps/temin360-desktop` — P0, P1, `schemaManifest`, `workspaceSecurity` (Electron ABI 140) | **GEÇTİ (7/7 dosya, 56/56 test)** |
| `packages/database` — `p1TeminBelgeIndex.test.ts` (Electron ABI 140, gerçek `better-sqlite3`) | **GEÇTİ (1/1 dosya, 2/2 test)** |
| `tsc --noEmit` (`document-engine` + `document-templates` + `database` + desktop web) | **GEÇTİ (0 yeni hata)** |

---

## 7. Kalan Riskler ve Optimize Edilmemiş Alanlar

- `resolveEvrakSayisi` içindeki ikincil `settings` / fallback sorguları ve `DATA_TeminKomisyon` rol çözümlemesi mevcut davranış uyumluluğu korunarak bırakılmıştır; 25+ alanlı şablonda toplam sorgu sayısı 27–32'den ≤10'a inmiştir.
- `apps/temin360-desktop` içindeki önceden mevcut proje-referansı `TS6307` uyarıları P1 kapsamı dışındadır.
- **Commit Hazırlık Durumu:** P1 optimizasyonları, benchmark doğrulaması ve P0 regresyon testleri tamamlanmıştır; **P1 değişiklikleri commit için hazırdır** (henüz commit/push yapılmadı).
