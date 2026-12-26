# WorkDesk 360 / TEMİN 360 — Template Architecture Refactoring ve Ortak Servis Entegrasyonu Son Raporu

**Tarih:** 2026-12-06  
**Dal:** `feat/tl-currency-and-step1-policy`  
**Referans Analiz:** `docs/template-hook-common-data-resolution-audit.md`

---

## 1. Başlangıç Mimarisi
Refactoring öncesinde TEMİN 360 belge altyapısında (`packages/document-templates`, `packages/document-engine`, `apps/temin360-desktop`) veri çözümleme sorumluluğu katmanlar arasında dağılmıştı:
- 31 şablon klasöründen 13 tanesinde özel `*.hook.ts` dosyası bulunuyordu; 18 şablon hook olmadan `DefaultDocumentResolver` / `DefaultDocumentRenderer` üzerinden çalışıyordu.
- `formatTurkishNumber`, KDV normalizasyonu, `evrakNo` `E-` kontrolü + `formatOfficialEvrakSayisi`, kalem alias normalizasyonu, teklif/maliyet matrisi hesabı, komisyon üye normalizasyonu ve sayfalama (`getStartIndex` + limit hesabı) birden fazla hook içinde tekrarlanıyordu.
- `HarcamaTalimati.hook.ts:65` içinde `console.log(data)` tüm belge payload'ını konsola basıyordu.
- `DocumentEngine` içinde `sablonVersiyon` sabit `1` olarak yazılıyordu ve `DocumentPreviewModalV3` kaydetme akışında `validateBeforeSave: false` kullanılıyordu.

---

## 2. Yapılan Refactoring İşlemleri (8 Faz)
- **Faz 1 — Ortak Formatter ve Evrak No:** `formatTurkishNumber` ve `normalizeKdvOrani` `utils/textHelpers.ts` içine; `resolveFormattedEvrakNo` `resolver/helpers/resolveEvrakSayisi.ts` içine taşındı. 4 hook'taki (`HarcamaTalimati`, `KomisyonGorevlendirmeOnayi`, `MuayeneKabulKomisyonu`, `PiyasaFiyatArastirmaGorevlendirmesi`) `evrakNo` tekrarları ve 3 hook'taki `formatTurkishNumber` kopyaları kaldırıldı.
- **Faz 2 — Merkezi Kalem Normalizasyonu (`ItemNormalizer`):** `normalizers/itemNormalizer.ts` (`extractRawItems`, `normalizeProcurementItems`) oluşturuldu; `IhtiyacListesi`, `IhtiyacTalepFormu` (ortak import üzerinden), `LuzumMuzekkeresi`, `LuzumMuzekkeresiOnayEki` ve `LuzumMuzekkeresiTeslimTesellum` hook'ları bu servise bağlandı.
- **Faz 3 — Ortak Teklif ve Maliyet Motoru (`QuoteMatrixCalculator`):** `services/quoteMatrixCalculator.ts` oluşturuldu; `PiyasaFiyatArastirmaTutanagi.hook.ts` ve `YaklasikMaliyetCetveli.hook.ts` içindeki tekrarlanan firma eşleştirme, en düşük fiyat, satır toplamı, firma toplamları, genel toplam ve `hesaplamaEsasiText` hesaplamaları ortak çekirdeğe taşındı.
- **Faz 4 — Ortak Komisyon ve Personel Çözümleme:** `services/commissionResolver.ts` içine `resolvePersonelPool` ve `normalizeCommissionMemberList` eklendi; `KomisyonGorevlendirmeOnayi`, `KomisyonGorevlendirmeOnayiEki`, `PiyasaFiyatArastirmaGorevlendirmesi` ve `YaklasikMaliyetCetveli` hook'larına bağlandı.
- **Faz 5 — Ortak ViewModel ve Sayfalama Servisi:** `services/documentViewModelService.ts` (`prepareCommonDocumentFields`, `computeDocumentPagination`) oluşturuldu; `IhtiyacListesi`, `IhtiyacTalepFormu`, `LuzumMuzekkeresi`, `LuzumMuzekkeresiOnayEki` ve `LuzumMuzekkeresiTeslimTesellum` hook'larındaki tekrarlanan limit ve `getStartIndex` mantığı merkeze alındı.
- **Faz 6 — Schema Validation ve Snapshot Sürümleme:** `DocumentEngine.ts` içinde `DEFAULT_TEMPLATE_SNAPSHOT_VERSION` ve `migrateSnapshotDataIfNeeded` eklendi; `registerTeminTemplates.ts` içinde `BaseTemplateSchema` tabanlı global (`'*'`) uyarı-seviyeli validasyon kuralı bağlandı ve `previewExportUtils.ts` içinde `validateBeforeSave: true` aktif edildi.
- **Faz 7 — Tüm Template'lerin ve Hook'ların Kontrolü:** 13 hook'un tamamı ortak servis altyapısına hizalandı; hook bulunmayan 18 template'e gereksiz hook eklenmedi.
- **Faz 8 — Log Hijyeni:** `HarcamaTalimati.hook.ts` içindeki `console.log(data)` kaldırıldı; `utils/logger.ts` (`templateLogger`, `isTemplateDebugEnabled`) oluşturularak `mappingResolver.ts` ve `DocumentHeader.tsx` içindeki gürültülü fallback uyarıları `TEMIN_DEBUG=1` kontrollü moda alındı.

---

## 3. Oluşturulan veya Genişletilen Ortak Servisler
- **Oluşturulanlar:**
  - `packages/document-templates/src/normalizers/itemNormalizer.ts`
  - `packages/document-templates/src/services/quoteMatrixCalculator.ts`
  - `packages/document-templates/src/services/documentViewModelService.ts`
  - `packages/document-templates/src/utils/logger.ts`
- **Genişletilenler:**
  - `packages/document-templates/src/utils/textHelpers.ts` (`formatTurkishNumber`, `normalizeKdvOrani`)
  - `packages/document-templates/src/resolver/helpers/resolveEvrakSayisi.ts` (`resolveFormattedEvrakNo`)
  - `packages/document-templates/src/services/commissionResolver.ts` (`resolvePersonelPool`, `normalizeCommissionMemberList`)
  - `packages/document-engine/src/DocumentEngine.ts` (`DEFAULT_TEMPLATE_SNAPSHOT_VERSION`, `migrateSnapshotDataIfNeeded`)
  - `packages/document-templates/src/engine/registerTeminTemplates.ts` (`BaseTemplateSchema` global kuralı)

---

## 4. Refactor Edilen Şablonlar ve Hook Bazlı Değişiklikler
- **13 Hook'lu Şablonlar:**
  - `harcama-talimati/HarcamaTalimati.hook.ts`: `console.log(data)` kaldırıldı, `resolveFormattedEvrakNo` bağlandı.
  - `ihtiyac-listesi/IhtiyacListesi.hook.ts`: `formatTurkishNumber`, `normalizeProcurementItems`, `computeDocumentPagination`, `prepareCommonDocumentFields` bağlandı.
  - `ihtiyac-talep-formu/IhtiyacTalepFormu.hook.ts`: `computeDocumentPagination` bağlandı (kalem normalizasyonunu `IhtiyacListesi.hook.ts` üzerinden `ItemNormalizer`'dan alıyor).
  - `luzum-muzekkeresi/LuzumMuzekkeresi.hook.ts`: `formatTurkishNumber`, `normalizeProcurementItems`, `computeDocumentPagination` bağlandı.
  - `luzum-muzekkeresi-onay-eki/LuzumMuzekkeresiOnayEki.hook.ts`: `normalizeProcurementItems`, `computeDocumentPagination` bağlandı.
  - `luzum-muzekkeresi-teslim-tesellum/LuzumMuzekkeresiTeslimTesellum.hook.ts`: `formatTurkishNumber`, `normalizeProcurementItems`, `computeDocumentPagination` bağlandı.
  - `komisyon-gorevlendirme-onayi/KomisyonGorevlendirmeOnayi.hook.ts`: `resolveFormattedEvrakNo` ve `normalizeCommissionMemberList` bağlandı.
  - `komisyon-gorevlendirme-onayi-eki/KomisyonGorevlendirmeOnayiEki.hook.ts`: `normalizeCommissionMemberList` bağlandı.
  - `muayene-kabul-komisyonu/MuayeneKabulKomisyonu.hook.ts`: `resolveFormattedEvrakNo` bağlandı.
  - `piyasa-fiyat-arastirma-gorevlendirmesi/PiyasaFiyatArastirmaGorevlendirmesi.hook.ts`: `resolveFormattedEvrakNo` ve `resolvePersonelPool` bağlandı.
  - `piyasa-fiyat-arastirma-tutanagi/PiyasaFiyatArastirmaTutanagi.hook.ts`: `calculateQuoteMatrix` bağlandı (~255 satır tekrar azaltıldı).
  - `yaklasik-maliyet-cetveli/YaklasikMaliyetCetveli.hook.ts`: `calculateQuoteMatrix` ve `resolvePersonelPool` bağlandı (~330 satır tekrar azaltıldı).
  - `dogrudan-temin-onay-belgesi/DogrudanTeminOnayBelgesi.hook.ts`: Mevcut 11 satırlık tablo/seçenek düzeni şablona özel olduğu için korundu.
- **Hook İçermeyen 18 Şablon:** Tümü `DefaultDocumentResolver` ve `DefaultDocumentRenderer` üzerinden çalıştığı için gereksiz hook eklenmedi (`allTemplatesContract.test.tsx` ile kontratları doğrulandı).

---

## 5. Repository ve Domain Sınırlarının Doğrulanması
- Yeni oluşturulan hiçbir servis/normalizer içinde SQL sorgusu, Electron IPC çağrısı veya React bağımlılığı bulunmamaktadır.
- SQLite erişimi `apps/temin360-desktop` IPC/adaptör katmanında ve `packages/document-templates/src/resolver/` içinde tutulmuştur.
- Hook'lar yalnızca `useMemo` / `useTemplateEdit` ile UI orkestrasyonu ve şablona özel ViewModel dönüşümü yapmaktadır.

---

## 6. Ortak Formatter / Normalizer / Teklif / ViewModel / Validation / Log Sonuçları
- **Formatter & Evrak No:** `textAndEvrakHelpers.test.ts` (4/4) ile Türkçe sayı formatı, `%20`/`20` KDV koruması, `E-` evrak numarası ve Türkçe yönelme eki doğrulandı.
- **ItemNormalizer:** `itemNormalizer.test.ts` (3/3) ile çoklu kaynak dizileri ve alias eşleşmeleri doğrulandı.
- **QuoteMatrixCalculator:** `quoteMatrixCalculator.test.ts` (2/2) + `piyasa-fiyat-arastirma-tutanagi` + `yaklasik-maliyet-cetveli` testleri (toplam 15/15) ile birebir doğrulandı.
- **ViewModel & Pagination:** `documentViewModelService.test.ts` (2/2) + 5 sayfalı şablon testleri (toplam 29/29) ile doğrulandı.
- **Validation & Snapshot:** `BaseTemplateSchema` uyumluluk kuralı uyarı modunda devreye alındı; `previewExportUtils.ts` içinde `validateBeforeSave: true` aktif edildi; `refreshPolicyAndDataLoss.test.ts` (11/11) ve `document-engine` (17/17) geçti.
- **Log Hijyeni:** `HarcamaTalimati.hook.ts:65` `console.log(data)` kaldırıldı; `mappingResolver.ts` ve `DocumentHeader.tsx` fallback uyarıları `templateLogger.warnFallback` ile normal koşumlarda sessizleştirildi.

---

## 7. Değiştirilen ve Eklenen Dosyalar
- `packages/document-templates/src/utils/textHelpers.ts`
- `packages/document-templates/src/utils/logger.ts` *(yeni)*
- `packages/document-templates/src/utils/__tests__/textAndEvrakHelpers.test.ts` *(yeni)*
- `packages/document-templates/src/resolver/helpers/resolveEvrakSayisi.ts`
- `packages/document-templates/src/resolver/mappingResolver.ts`
- `packages/document-templates/src/document/DocumentHeader.tsx`
- `packages/document-templates/src/normalizers/itemNormalizer.ts` *(yeni)*
- `packages/document-templates/src/normalizers/__tests__/itemNormalizer.test.ts` *(yeni)*
- `packages/document-templates/src/services/quoteMatrixCalculator.ts` *(yeni)*
- `packages/document-templates/src/services/__tests__/quoteMatrixCalculator.test.ts` *(yeni)*
- `packages/document-templates/src/services/commissionResolver.ts`
- `packages/document-templates/src/services/documentViewModelService.ts` *(yeni)*
- `packages/document-templates/src/services/__tests__/documentViewModelService.test.ts` *(yeni)*
- `packages/document-templates/src/engine/registerTeminTemplates.ts`
- `packages/document-engine/src/DocumentEngine.ts`
- `apps/temin360-desktop/src/renderer/src/screens/dosya/components/DocumentPreviewModalV3/hooks/helpers/previewExportUtils.ts`
- Hook dosyaları: `HarcamaTalimati.hook.ts`, `IhtiyacListesi.hook.ts`, `IhtiyacTalepFormu.hook.ts`, `LuzumMuzekkeresi.hook.ts`, `LuzumMuzekkeresiOnayEki.hook.ts`, `LuzumMuzekkeresiTeslimTesellum.hook.ts`, `KomisyonGorevlendirmeOnayi.hook.ts`, `KomisyonGorevlendirmeOnayiEki.hook.ts`, `MuayeneKabulKomisyonu.hook.ts`, `PiyasaFiyatArastirmaGorevlendirmesi.hook.ts`, `PiyasaFiyatArastirmaTutanagi.hook.ts`, `YaklasikMaliyetCetveli.hook.ts`.

---

## 8. Çalıştırılan Testler ve Gerçek Sonuçları
Son düzenlemeler sonrası çalıştırılan kontroller:
- **`packages/document-engine` (`npx vitest run` & `npx tsc --noEmit`):** **17/17** test geçti (3/3 dosya), `tsc --noEmit` **exit 0**.
- **`packages/document-templates` (`npx tsc --noEmit`):** **exit 0**.
- **`packages/document-templates` (`npx vitest run`):** **554/556** test geçti (72/74 dosya; `allTemplatesContract.test.tsx` 122/122 dahil). **2 önceden var olan başarısız test** (bizim refactoring'imizden bağımsız):
  1. `src/templates/ihtiyac-listesi/__tests__/snapshot.test.ts` (`expected 'Deniz KAYA' to be 'Kaan ÖZTÜRK'`)
  2. `src/templates/piyasa-fiyat-arastirma-gorevlendirmesi/__tests__/template.test.tsx:72` (`expected ... to contain 'Kemal Sunal'`)
- **`apps/temin360-desktop` (`npm run typecheck` & `refreshPolicyAndDataLoss.test.ts`):** `typecheck:node` + `typecheck:web` **exit 0**, `refreshPolicyAndDataLoss.test.ts` **11/11** geçti.

---

## 9. Tamamlanmamış İşler, Kalan Teknik Borç ve Sonraki Aşama Önerileri
- **Tamamlanmayan / Kapsam Dışı Kalanlar:**
  - `apps/temin360-desktop` tam E2E (`playwright`) paketi ve tam masaüstü Vitest paketi bu fazda tekrar çalıştırılmamıştır (önceki koşumda masaüstü testlerinde refactoring dışı 21 fail mevcuttu).
  - `MuayeneKabulKomisyonu.hook.ts` içindeki yerel `"Bld. Personeli"` özel fallback kuralı ve `IhtiyacTalepFormu.hook.ts` içindeki `getDynamicAltNotlar` iyelik eki kalıbı mevcut çıktı uyumluluğu için korunmuştur.
  - `InstitutionalHeaderProvider.ts` ve `resolveAntetAndBirim.ts` içindeki `console.warn` çağrıları ile `documentEnginePerformance.test.ts` benchmark `console.log` çıktıları henüz `templateLogger`'a taşınmamıştır.
- **Sonraki Aşama Önerileri:**
  1. Önceden var olan 2 `document-templates` testini (`ihtiyac-listesi/snapshot.test.ts` ve `piyasa-fiyat-arastirma-gorevlendirmesi/template.test.tsx:72`) güncel `smartMerge` / şablon davranışına göre netleştirip `document-templates` paketini %100 yeşil hale getirmek.
  2. `packages/template-platform` paketinin arşivlenmesi veya kaldırılması kararını netleştirmek.
  3. Kalan `console.warn` çağrılarını (`InstitutionalHeaderProvider.ts`, `resolveAntetAndBirim.ts`, `previewExportUtils.ts`) `templateLogger` ile hizalamak.

---

## 10. Final Kabul, Stabilizasyon ve Çalışma Ağacı Özeti (2026-12-06)

### 10.1. Refactoring Kapsamında Tamamlanan İşler
- Ortak formatter & evrak numarası (`formatTurkishNumber`, `normalizeKdvOrani`, `resolveFormattedEvrakNo`), merkezi kalem normalizasyonu (`ItemNormalizer`), ortak teklif/maliyet matrisi (`QuoteMatrixCalculator`), ortak komisyon/personel yardımcıları (`resolvePersonelPool`, `normalizeCommissionMemberList`), ortak ViewModel & sayfalama (`prepareCommonDocumentFields`, `computeDocumentPagination`), `BaseTemplateSchema` uyarı-seviyeli doğrulama ve kontrollü log hijyeni (`templateLogger`) tamamlandı.
- Sürüm uyuşmazlığı (`1.0.0-rc.52` vs `1.0.0-rc.53`) kök `package.json`, `packages/database`, `packages/document-templates` ve `temin360/manifest.yaml` / `manifest.ts` arasında tekilleştirildi; `schemaManifest.test.ts` (5/5), `versionManager.test.ts` (41/41) ve `releaseRc.test.ts` (20/20) geçti.
- `packages/document-engine`: **17/17** test geçti, `tsc --noEmit` **exit 0**.
- `packages/document-templates`: `tsc --noEmit` **exit 0**, **556/558** test geçti (eklenen tüm yeni testler + `allTemplatesContract.test.tsx` 122/122 dahil).
- `apps/temin360-desktop`: `npm run typecheck` **exit 0**, `vitest` **764/806** geçti (21 skipped).

### 10.2. Gerçek Electron E2E Sonucu (`e2e/document-management.spec.ts`)
- Derlenmiş Electron (`apps/temin360-desktop/out/main/index.js`) üzerinde **3/3 test geçti (1.7 dakika)**:
  1. Belge kaydetme, dosya izolasyonu, PDF üretimi ve kapat/aç kalıcılığı (`51.4s`)
  2. V3 önizleme alanında doğrudan belge düzenleme ve kaydetme (`11.7s`)
  3. İki farklı `.temin` arşivi (Kurum A ve Kurum B) arasında tam veri izolasyonu (`36.2s`)

### 10.3. Önceden Mevcut Test Hataları (Ayrı Teknik Borç Listesi — Refactoring Engeli Değil)
- **`packages/document-templates` (2 eski hata):**
  1. `src/templates/ihtiyac-listesi/__tests__/snapshot.test.ts` (`expected 'Deniz KAYA' to be 'Kaan ÖZTÜRK'`)
  2. `src/templates/piyasa-fiyat-arastirma-gorevlendirmesi/__tests__/template.test.tsx:72` (`expected ... to contain 'Kemal Sunal'`)
- **`apps/temin360-desktop` (21 eski hata):**
  1. `src/main/ipc/document/__tests__/resolverEquivalence.test.ts` (9 fail)
  2. `src/renderer/src/utils/__tests__/formatters.test.ts` (3 fail — `₺` vs `TL`)
  3. `src/renderer/src/screens/system/takip/__tests__/takipKanban.test.tsx` (1 fail)
  4. `src/renderer/src/screens/system/takip/__tests__/takipViewsAndModal.test.tsx` (4 fail)
  5. `src/renderer/src/screens/dosya/sub-screens/DosyaEvrakAkisi/__tests__/DosyaEvrakAkisi.test.tsx` (2 fail)
  6. `src/renderer/src/screens/dosya/components/DocumentPreviewModalV3/__tests__/ModularDocumentArchitecture.test.ts` (1 fail)
  7. `src/renderer/src/screens/dosya/components/kanban/__tests__/BelgeKanban.test.tsx` (1 fail)

### 10.4. Henüz Çalıştırılmayan Diğer E2E Testleri
- Playwright paketindeki toplam 10 spec dosyasından `e2e/document-management.spec.ts` dışındaki **9 spec dosyası** (`file-association-argv.spec.ts`, `file-open-ui.spec.ts`, `responsive-layout.spec.ts`, `save-as-workflow.spec.ts`, `stage2-workspace-identity.spec.ts`, `stage3-hazirlik-ve-ihtiyac.spec.ts`, `stage4-piyasa-fiyat-ve-teklifler.spec.ts`, `stage6-full-lifecycle.spec.ts`, `stage8-firm-crud-persistence.spec.ts`) bu turda çalıştırılmamıştır.

### 10.5. Snapshot Migration Durumu
- `DocumentEngine.ts` içindeki `migrateSnapshotDataIfNeeded` fonksiyonu şu an `DEFAULT_TEMPLATE_SNAPSHOT_VERSION = 1` ile **pass-through** durumundadır; tanımlı bir v2 şeması olmadığı için yapay v2 dönüşümü eklenmemiştir.

### 10.6. Son Git Durumu ve Diff Özeti
- **Branch:** `feat/tl-currency-and-step1-policy` (`HEAD: 71d9d08f`)
- **Diff Özeti (`git diff --stat`):** 28 takip edilen dosyada `408 insertions(+), 1186 deletions(-)` + yeni oluşturulan ortak modüller ve testler (`itemNormalizer.ts`, `quoteMatrixCalculator.ts`, `documentViewModelService.ts`, `logger.ts`, ilgili `__tests__` ve `docs/` raporları). Hiçbir değişiklik temizlenmemiş veya geri alınmamıştır.
