# WorkDesk 360 / Temin 360 — Paket ve Bağımlılık Analizi

> **Analiz Referansı:** Tüm paket bağımlılıkları ve kaynak dosya import'ları `feat/change-impact` (`d7ce6e02`) dalı üzerinde taranmış ve `vitest` / `tsc --noEmit` çıktılarıyla doğrulanmıştır.

---

## 1. Monorepo Paket Envanteri ve Bağımlılık Matrisi (Temin 360 Kapsamı)

| Paket Adı | Konum | Sürüm | `package.json` `dependencies` | Gerçek Kaynak Kod Workspace Import'ları | Kaynak Dosya Sayısı | Durum / Test & Derleme Kanıtı |
|---|---|---|---|---|---|---|
| `@worksuite-360/core` | [packages/core](file:///d:/Github/ilyas-bozdemir/workdesk-360/packages/core/package.json) | `1.0.0` | Yok (`0` çalışma zamanı bağımlılığı) | Kendi barrel'ı (`common/index.ts`) | `49` | `temin360-desktop` dışında `direct-procurement-core` ve `core-playground` tarafından kullanılır. |
| `@temin360/domain` | [packages/domain](file:///d:/Github/ilyas-bozdemir/workdesk-360/packages/domain/package.json) | `0.1.0` | `decimal.js` | Yok | `11` | `vitest run`: **3 dosya, 21 test PASSED**. |
| `@temin360/contracts` | [packages/contracts](file:///d:/Github/ilyas-bozdemir/workdesk-360/packages/contracts) | `1.0.0-rc.1` | Yok | Yok | Tip kontratları | `@temin360/document-templates` ve desktop `rota` modülü kullanır. |
| `@worksuite-360/contracts` | `packages/ecosystem-contracts` | `1.0.0-rc` | Yok | Yok | `13` | Ekosistem sözleşmeleri. |
| `@dt/database` | [packages/database](file:///d:/Github/ilyas-bozdemir/workdesk-360/packages/database/package.json) | `1.0.0-rc.52` | Yok | Yok | `223` | Masaüstü SQLite şema, tablo tanımları, `schema-manifest/versions/rc/rc.52.ts` ve `schema-sync.ts`. |
| `@worksuite-360/document-engine` | [packages/document-engine](file:///d:/Github/ilyas-bozdemir/workdesk-360/packages/document-engine/package.json) | `1.0.0-rc.52` | Yok | Yok | `17` | Doküman motoru çekirdeği (`DocumentEngine`, `smartMerge`). |
| `@temin360/document-templates` | [packages/document-templates](file:///d:/Github/ilyas-bozdemir/workdesk-360/packages/document-templates/package.json) | `1.0.0-rc.52` | `@temin360/contracts`, `@worksuite-360/document-engine` | İkisi de tam uyumlu (`51` import noktası) | `362` | Şablonlar, `InstitutionalHeaderProvider`, `commissionResolver`. |
| `@temin360/pdf-generator` | [packages/pdf-generator](file:///d:/Github/ilyas-bozdemir/workdesk-360/packages/pdf-generator) | `1.0.0` | Yok | Yok | `3` | A4 HTML -> PDF çıktı motoru. |
| `@workdesk-360/workflow-engine` | [packages/workflow-engine](file:///d:/Github/ilyas-bozdemir/workdesk-360/packages/workflow-engine/package.json) | `1.0.0` | Yok | Yok | `9` | `vitest run`: **1 dosya, 8 test PASSED**. Masaüstünde yalnızca `workflowService.ts` kullanır. |
| `@temin360/direct-procurement-core` | [packages/direct-procurement-core](file:///d:/Github/ilyas-bozdemir/workdesk-360/packages/direct-procurement-core/package.json) | `1.0.0` | `@temin360/domain`, `@worksuite-360/core` (+ dev: `better-sqlite3`, `js-yaml`) | `@worksuite-360/core` (39 dosya), `@temin360/domain` (7 dosya) | `149` | Electron `vitest`: **16 dosya, 100 test PASSED**; Node 22 `vitest`: `better-sqlite3` ABI 140 vs 127 sebebiyle 3 dosya FAIL; **`tsc --noEmit`: FAIL (`TS2345`)**. |
| `@temin360/change-impact-core` | [packages/change-impact-core](file:///d:/Github/ilyas-bozdemir/workdesk-360/packages/change-impact-core/package.json) | `0.1.0` | Yok (`0` çalışma zamanı bağımlılığı) | Yok (`0` dış workspace import'u) | `25` | `vitest run`: **5 dosya, 36 test PASSED**; **`tsc --noEmit`: 0 hata (PASS)**. |
| `@temin360/template-platform` | [packages/template-platform](file:///d:/Github/ilyas-bozdemir/workdesk-360/packages/template-platform/package.json) | `0.1.0` | `handlebars` | Yok | `36` | Bağımsız prototip paketi (`src/demo.ts`), uygulama bağlantısı yok. |

---

## 2. `@temin360/direct-procurement-core` Detaylı Analizi

### 2.1 İthalat / İhracat Akışı ve Tüketici Yüzeyi
- **İthal ettiği workspace paketleri:** `@worksuite-360/core` (domain base sınıfları, SQL executor sözleşmeleri, `IRepository`, `Result`) ve `@temin360/domain` (`Money`, KDV/satır toplamı, `Md22dLimitPolicy`).
- **Tüketicisi (`apps/temin360-desktop` içinde 23 dosya):**
  - **Main process (`5` dosya):** `DtmWorkspace.ts`, `MainSqlExecutor.ts`, `MainSqlExecutor.test.ts`, `procurement.ipc.ts`, `procurementIpc.test.ts`.
  - **Renderer UI & Servisler (`18` dosya):** `procurementClient.ts`, `useIstekliFirmalarLogic.ts`, `StepGuardModal.tsx`, `useStepGuards.ts`, `stages.ts`, `HazirlikVeIhtiyac`, `PiyasaFiyatArastirmasi`, `SiparisVeSozlesme`, `KabulVeOdeme`, `KlasorVeKapaklar` hook & bileşenleri.

### 2.2 Katman İhlalleri, Dışa Aktarım (Barrel) ve Derleme Bulguları
1. **`tsc --noEmit` Derleme Hatası (`TS2345`):**
   - [composeDirectProcurement.ts](file:///d:/Github/ilyas-bozdemir/workdesk-360/packages/direct-procurement-core/src/infrastructure/composeDirectProcurement.ts#L6-L40) içindeki `InProcessEventBus` yerel kopyadan (`../application/events/InProcessEventBus`) gelirken, `FileReactionManager.register(bus)` metodu `@worksuite-360/core` paketindeki `InProcessEventBus` sınıfını beklemektedir. Doğrudan `TS2345` hatası üretir.
2. **Renderer Bundle İçine Node/SQLite/Main Sızması ([src/index.ts](file:///d:/Github/ilyas-bozdemir/workdesk-360/packages/direct-procurement-core/src/index.ts#L18-L78)):**
   - Ana giriş dosyası (`"."`) aynı anda hem `export * from "@worksuite-360/core"` (içinde `node:fs`/`node:path`/`node:os` kullanan `TeminPackage.ts` ve `BetterSqliteExecutor` bulunur) hem de `export * from "./infrastructure"` (içinde `SqliteFileRepository`, `composeDirectProcurement`, `PrinterAdapter` bulunur) satırlarını re-export eder. Renderer saf domain yardımcılarını (`calculateKdvAmount`, `evaluateStageReadiness` vb.) root import ile aldığında Vite/Rollup browser ortamına Node modüllerini sızdırma riski doğar.
3. **Paket İçi 3 Ayrı Paralel Kalıcılık (Persistence) ve 2 Ayrı Domain Ağacı (Split-Brain):**
   - **Kalıcılık tekrarı:**
     1. Kök `src/infrastructure/` (`SqliteFileRepository.ts`, `composeDirectProcurement.ts`, `InMemoryFileRepository.ts`, `SqliteMevzuatRateProvider.ts`, `SqliteReactionAdapters.ts`, `TeminPreferencesStore.ts`)
     2. Alt `src/infrastructure/database/` (aynı isimli dosyaların güncel/farklılaşmış kopyaları — `git diff` arasında **+158/-61 satır** fark doğrulandı; `src/infrastructure/index.ts` bu klasörü export eder)
     3. Yeni katmanlı `src/infrastructure/persistence/repositories/` (`SqliteProcurementFileRepository.ts`, `SqliteDossierFirmRepository.ts`, `SqliteApprovalRepository.ts`, `SqliteCommissionRepository.ts`, `SqlitePriceResearchRepository.ts`, `SqliteRequirementRepository.ts`)
   - **Domain modeli tekrarı:**
     - `src/domain/file/` (`DirectProcurementFile.ts` AggregateRoot, `QuoteMatrix`, `NeedItem`, `Bidder`) **ile** `src/domain/procurement-file/` (`ProcurementFile.ts`, `ProcurementItem`, `ProcurementStageContext`) aynı gerçekliğe ait iki farklı nesne modelidir.
     - Benzer şekilde `src/domain/commission/` içinde `Commission.ts` vs `ProcurementCommission.ts` yan yanadır.
4. **Döngüsel Bağımlılıklar (Circular Dependencies — 2 adet doğrulandı):**
   - `presentation/mappers/ProcurementFileListMapper.ts <-> presentation/view-models/ProcurementFileListViewModel.ts`
   - `presentation/mappers/ProcurementFileDetailMapper.ts <-> presentation/view-models/ProcurementFileDetailViewModel.ts`

---

## 3. `@temin360/change-impact-core` Detaylı Analizi

- **Bağımlılıklar ve Katman Sağlığı:** Sıfır runtime bağımlılığı (`package.json` `dependencies: {}`), sıfır circular dependency. [package-boundaries.test.ts](file:///d:/Github/ilyas-bozdemir/workdesk-360/packages/change-impact-core/tests/architecture/package-boundaries.test.ts) mimari testi ile şunları garanti altına alır:
  1. Electron, React, SQLite veya herhangi bir uygulama paketi import edilmez.
  2. `domain/` katmanı `application/` veya `infrastructure/` katmanını import etmez.
  3. `ApplyProposalUseCase` ve `ports.ts` dışında hiçbir sınıf doğrudan `applyChanges` / `markStale` / `runInTransaction` çağırmaz.
- **Entegrasyon Durumu (%0 — Kasıtlı Aşama 2 İzolasyonu):**
  - Mimari test #5 açıkça `apps/temin360-desktop` ve `@temin360/direct-procurement-core`'un henüz `@temin360/change-impact-core` import **etmemesini** doğrular.
  - Dolayısıyla paket tasarım + çekirdek doğrulama aşamasını (`36/36` test, `tsc` temiz) tamamlamıştır; ancak uygulama entegrasyonu (**Aşama 3+**) henüz başlamamıştır.

---

## 4. Çakışan / Birden Fazla Pakete Dağılmış Domain Sorumlulukları

| Domain Sorumluluğu | 1. Yer | 2. Yer | 3. Yer | Sonuç |
|---|---|---|---|---|
| **Değişiklik Etkisi / Belge Bayatlatma (Stale)** | `apps/temin360-desktop/.../itemChangeGuard.ts` (aktif çalışan UI kural haritası) | `@temin360/direct-procurement-core` `FileReactionManager.ts` (`QuoteChanged -> beklemede`) | `@temin360/change-impact-core` (`TEMIN360_DEFAULT_CALCULATIONS`, `ImpactAnalyzer`) | Aynı sorumluluk 3 yerde; tek otorite kararlaştırılmalı. |
| **Para / KİK Limit / Hesaplama** | `@temin360/domain` (`Money`, `limits.ts`, `calculateVat.ts`) | `@temin360/direct-procurement-core` (`domain/money.ts`, `ApproximateCostCalculator`, `DossierPricingEvaluator`) | Masaüstü `dossierPriceSyncService.ts`, `winnerSyncService.ts` | `@temin360/domain` kısmen sarılmış ama masaüstünde imperatif senkronizasyon servisleri hâlâ aktif. |
| **Şema & Dosya Sözleşmeleri** | `@dt/database` (`DATA_TeminDosyasi`, `rc.52.ts`) | `@worksuite-360/core` (`LogicalTypes.ts`, `TeminPackage.ts`) | Masaüstü `apps/temin360-desktop/src/main/database/workspace/schemaIntegrity.ts` | Şema manifesti `@dt/database` içinde, ancak veritabanı orkestrasyonu `apps/temin360-desktop`'ta. |
| **Şablon Motoru** | `@worksuite-360/document-engine` + `@temin360/document-templates` (Üretim React/SSR) | `@temin360/template-platform` (Handlebars + Form/Doc Designer prototipi) | `apps/temin360-desktop/src/renderer/.../DocumentPreviewModalV3` | İki farklı şablon rendering yaklaşımı monorepoda yan yana duruyor. |
| **Süreç Aşamaları ve Kuralları** | `@temin360/direct-procurement-core` (`ProcurementStages.ts`, `StageTransitionRules.ts`, `ProcurementStageContext.ts`) | `@workdesk-360/workflow-engine` (`directProcurementWorkflow.ts`, `standardRules.ts`) | Masaüstü `ProcessStepper/useStepGuards.ts` | Süreç motoru (`workflow-engine`) Main IPC'de, aşama/hazırlık kuralları `direct-procurement-core`'da. |
