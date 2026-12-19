# TEMİN 360 — P2.1 Core Mimari Envanteri ve Bağımlılık Denetimi

**Tarih:** 2026-12-14  
**Branch:** `fix/p0-data-integrity-and-document-consistency`  
**Temel Commit'ler:** P0 (`40fb52de`) · P1 (`4106733a`)  
**Denetim Türü:** Salt-okunur, gerçek kaynak kod ve çağrı zinciri tabanlı mimari envanter (kod değişikliği/migration/commit içermez).

---

## 1. Yönetici Özeti — Mevcut Mimarinin Gerçek Durumu

Kod tabanında hedef mimariye (`@worksuite-360/core` → `@temin360/direct-procurement-core` → Main Application/IPC → SQLite Repositories → İnce React UI) geçiş **yarı yolda kalmış ve çift-hatlı (dual-track) bir yapı** oluşturmuştur:

| Ölçüm / Gerçek Durum | Kanıt |
|---|---|
| **Renderer'da doğrudan SQL IPC çağrısı** | **686 çağrı** (`db:query` / `db:run` / `db:transaction` / `db:get` / `db:all`) — **151 renderer dosyasına** yayılmış. |
| **Core IPC köprüsü (`procurement:*`) kullanımı** | `procurement.ipc.ts` içinde kayıtlı **19 kanaldan 12'si sıfır kez çağrılıyor**. Yalnızca **2 renderer dosyası** (`useIstekliFirmalarLogic.ts` ve `usePiyasaFiyatData.ts`) `getProcurementClient()` üzerinden `procurement:firms:*` kanallarını kullanıyor; 1 dosya (`yeni.hooks.ts:660`) `procurement:check-compliance` çağırıyor. |
| **Kullanılmayan `workflow:*` IPC katmanı** | `workflowHandlers.ts` (147 satır) + `workflowService.ts` (573 satır) 8 kanal kaydediyor; renderer'da **0 çağrı** var. |
| **Core içinde paralel iki mimari (Track A vs Track B)** | Track A (`DirectProcurementFile` aggregate, `InProcessEventBus`, `FileReactionManager`, `SqliteFileRepository`, `DirectProcurementService`) üretimde **hiç çalışmıyor**. Track B (`DirectProcurementFacade`, 7 ayrı servis/repo) içinden yalnızca `DossierFirmService` (Main IPC) ve `DossierItemService` (yanlışlıkla Renderer içinde!) çalışıyor. |
| **Core SQLite Repository şema kayması (KRİTİK)** | `packages/direct-procurement-core/src/infrastructure/persistence/repositories/` altındaki **7 SQLite repository'den 4'ü** (`SqliteProcurementFileRepository`, `SqlitePriceResearchRepository`, `SqliteCommissionRepository`, `SqliteApprovalRepository`) fiziksel `packages/database/src/tables/*.ts` tablolarında **var olmayan kolon adlarını** sorguluyor/ekliyor! |
| **Belge motoru split-brain & gizli hata** | `documentPreloadService.ts` `DocumentEngine.loadOrCreateDocument()` ve `smartMerge` akışını baypas ediyor; `documentContextResolver.ts` (1146 satır) paralel eski resolver olarak duruyor; `previewExportUtils.ts:L310,L337` salt-okunur `db:query` üzerinden `UPDATE` atarak sessizce başarısız oluyor. |

---

## 2. Core Paketleri Denetimi

### 2.1 `@worksuite-360/core` (`packages/core`)

- **Mevcut Yapılar (`packages/core/src/index.ts`):**
  - **Ortak Tipler & Hatalar:** `Result` (`src/common/types/Result.ts:31-69`), `EntityId` (`EntityId.ts:11-52`), `Pagination` (`Pagination.ts:11-92`), RFC 7807 `AppError` / `ValidationError` / `NotFoundError` / `ConflictError` (`src/common/errors/*`). *(Not: `ValueObject` taban sınıfı yok.)*
  - **Domain & Event Tabanı:** `AggregateRoot` (`src/domain/AggregateRoot.ts:12`), `DomainEvent` (`DomainEvent.ts:8`), `DomainError` (`DomainError.ts:8`), `EventPublisher`, `InProcessEventBus`, `CollectingEventPublisher` (`src/application/events/*`).
  - **Veritabanı & Kalıcılık Kontratları:** `ISqlExecutor` (`SqlExecutor`, `SqlStatement`), `IDatabaseConnection`, `IDatabaseTransaction`, `BetterSqliteExecutor`, `IpcSqlExecutor`, `SqliteTransaction`, `IReadRepository`/`IWriteRepository`/`IRepository`, `SQLiteRepositoryBase`, `PrismaRepositoryBase`. *(`IEntityMapper.ts` ve `IUnitOfWork.ts` `src/index.ts`'den re-export edilmemiş.)*
  - **Türkçe Metin / Biçimlendirme (`./text`):** `toTrDate`, `formatDateTR`, `formatCurrency`, `formatMoney`, `trCollator`, `trKey`, `registerSqliteTextFunctions`, `getDativeSuffix`, `toPossessiveSuffix`, `toLocativeSuffix`.
- **Kritik Sınır İhlali:**
  - `packages/core/src/database/temin/TeminPackage.ts:1-3` doğrudan `node:fs`, `node:path`, `node:os` ve dinamik `require('node:sqlite' | 'better-sqlite3')` (L35, L44) içeriyor ve `packages/core/src/index.ts:40` kök barrel'ından (ve geçişli olarak `direct-procurement-core/src/index.ts:19`'dan) **runtime olarak re-export ediliyor**. Hem generic `@worksuite-360/core` içine Temin'e özgü `.temin` arşiv mantığını karıştırıyor hem de Node yerleşik modüllerini browser/renderer paket zincirine sızdırıyor.
- **Desktop Doğrudan Kullanımı:** `apps/temin360-desktop/src` içinde `@worksuite-360/core` için **0 doğrudan import** var; tamamı `@temin360/direct-procurement-core` üzerinden geçişli tüketiliyor.

### 2.2 `@temin360/direct-procurement-core` (`packages/direct-procurement-core`)

#### A. Domain Katmanı Envanteri (`src/domain/`)
- **Para & Matematik:** `Money` (BigInt kuruş + `decimal.js`, `src/domain/money.ts:14`), `lineTotal`, `withKdv`, `perMilleToFraction`, `roundQuantity` (`src/domain/numeric.ts:13-56`).
- **KİK & Mevzuat Kuralları:** `KIK_LIMIT_DONEMLERI`, `getKikLimitForDate`, `md22dLimiti`, `md21fLimiti` (`src/domain/kik/limits.ts`), `denetleYuzde10Siniri` (`src/domain/kik/yuzde10.ts:52`), `evaluateProcurementRule`, `getApplicableFiyatFarkiEsasi` (`src/domain/rules/fiyatFarkiRuleEngine.ts`), `Md22dLimitPolicy` (`src/domain/services/Md22dLimitPolicy.ts:22`), `DeductionCalculator` (`src/domain/services/DeductionCalculator.ts:11`).
- **Fiyatlandırma & Kazanan Seçimi:** `ApproximateCostCalculator`, `PricingBasis` (`AveragePricing`, `LowestPricing`, `MedianPricing`), `DossierPricingEvaluator` (`normalizePricingBasis`, `calculateMatrixEstimatedCost`, `findLowestTotalMatrixFirm` vb.), `marketComparison.ts`, `WinnerSelectionStrategy` / `LowestTotalStrategy`.
- **Track A (Aggregate & Event-Driven):** `DirectProcurementFile` (`AggregateRoot`), `NeedItem`, `Bidder`, `QuoteMatrix`, `AcceptanceRecord`, Event'ler (`QuoteChanged`, `WinnerSelected`, `ResultApproved`, `AcceptanceApproved`), `ProcurementStages`, `StageTransitionRules`, `ProcurementProfile` / `DeductionRule`.
- **Track B (Ayrı Entity Modelleri):** `ProcurementFile`, `ProcurementItem`, `ProcurementStageContext`, `ProcurementDocument`, `Commission`, `CommissionMember`, `ProcurementCommissionMember` *(hem `ProcurementCommission.ts:57` hem `ProcurementCommissionMember.ts:57` içinde mükerrer!)*, `PriceResearch`, `PriceOffer`, `RequirementReport`, `Supplier`, `ProcurementSupplier`.
- **Arşiv & Takvim:** `ArchiveChecklistRules`, `DossierCalendarExtractor`, `IcsGenerator`.
- **Kontratlar (`./contracts`):** `DOCUMENT_FIELDS`, `TemplateRouteDefinition`, `DOCUMENT_SOURCE_MAPPING`, `HeaderDefinition`, `ALIM_USULLERI`, `KANUN_MADDELERI`.

#### B. Application, Infrastructure & DI Envanteri
- **Track A Port/Use-Case/Reaction:** `FileRepository` → `SqliteFileRepository`, `RateProvider` → `SqliteMevzuatRateProvider`, `DocumentStatusPort`/`StageProgressPort`/`AuditLogPort` → `SqliteReactionAdapters`; Use-case'ler (`OpenFile`, `EnterQuote`, `SelectWinner`, `ApproveResult`, `RecordAcceptance`, `ApproveAcceptance`, `CalculateDeductions`, `CloneDossier`); `FileReactionManager` (`InProcessEventBus` dinleyicisi); `DirectProcurementService` (`Result<T, AppError>` sarmalayıcısı).
- **Track B Repo/Service/Facade:** `ProcurementFileService`, `ApprovalService`, `CommissionService`, `PriceResearchService`, `RequirementService`, `DossierFirmService`, `DossierItemService`, `DocumentService`, `PrinterService`, `CompliancePolicyService`, `DocumentExportService`, `DirectProcurementFacade`.
- **DI & Composition Root:**
  - `Container.ts:202-431` (`createDirectProcurementContainer`) — **Eksikler:** `SqliteDossierItemRepository`, `DossierItemService`, `OpenFileUseCase` ve `CloneDossier` container'da kayıtlı değil!
  - `composeDirectProcurement.ts:37` — İkinci, yalnızca Track A kuran ayrı bir composition root.
  - `apps/temin360-desktop/src/main/infrastructure/MainSqlExecutor.ts:33` + `src/main/ipc/procurement.ipc.ts:46-121` → 19 `IPC_PROCUREMENT_CHANNELS` + `procurement:check-compliance`.
- **Paket & Temizlik Kusurları:**
  - `package.json:13` `"./text": "./src/shared/text/index.ts"` → `src/shared/` dizini yok (kırık export).
  - `package.json:17` `"test": "node ../../apps/temin360-desktop/scripts/test-electron.js run"` → Core test betiği desktop uygulamasına bağımlı (ters bağımlılık).
  - `src/presentation/hooks/use*.ts` → Core paketinin içinde `react` import eden 5 hook var (desktop tarafından 0 kez kullanılıyor).
  - Eski refactor'dan kalma export edilmeyen yetim kopyalar (`src/domain/shared/*`, `src/application/events/InProcessEventBus.ts`, `src/infrastructure/{BetterSqliteExecutor,SqliteFileRepository,...}.ts`, `src/infrastructure/mappers/AcceptanceJsonMapper.ts`).

#### C. Gerçek Desktop Çağrı Zincirleri (Import Sayısı Değil, Gerçek Akış)
1. **Salt Tip / Sabit Import'ları (7 dosya):** `MainSqlExecutor.ts`, `IcsExportModal.tsx`, `DocumentPreviewRotaSection.tsx`, `StepGuardModal.tsx`, `kurulum/*`, `rota-yonetimi/*`, `rotaDefaultsService.ts`.
2. **Aktif Saf Domain Kural / Hesap Çağrıları (26 dosya):** `DtmWorkspace.ts` (`registerSqliteTextFunctions`), `icsExportHandlers.ts`, `invoiceFinancials.ts`, `bkmybsDataService.ts`, `yapimVePersonelUtils.ts`, `KabulFaturaHakedisCard.tsx`, `IhaleVeTeklifFinansalSection.tsx`, `useStepGuards.ts`, `KlasikDosyaDetay.screen.tsx`, `onayBelgesiChecklist.vm.ts`, `HazirlikVeIhtiyac`, `KabulVeOdeme`, `SiparisVeSozlesme`, `PiyasaFiyatArastirmasi` (`DossierPricingEvaluator` & `marketComparison`), `KlasorVeKapaklar` (`ArchiveChecklistRules`).
3. **Aktif Repository / Use-Case Çağrıları (Yalnızca 4 yol):**
   - `useIstekliFirmalarLogic.ts` & `usePiyasaFiyatData.ts` → `getProcurementClient()` → `procurement:firms:*` → Main `DirectProcurementFacade` → `DossierFirmService` → `SqliteDossierFirmRepository`.
   - `yeni.hooks.ts:660` → `ipcRenderer.invoke('procurement:check-compliance')` → Main `CompliancePolicyService` + `SqliteAuditLog`.
   - `malzemeListesiRepository.ts:35-62` → **Renderer içinde** `new DossierItemService(new SqliteDossierItemRepository(rendererSqlExecutor))` → `dbClient` (Main DI container baypas ediliyor!).
   - `cloneDosya.ts:1-65` → **Renderer içinde** `cloneDosyaWithDb` / `calculateNextTeminNoWithDb` → `db:query`/`db:run`.

---

## 3. 11 Alanlık İş Mantığı ve Veri Erişimi Envanteri

| # | İş Alanı | İş Kuralları & Hesaplamalar | SQL / Veri Erişimi | Tekrar / Core Karşılığı |
|---|---|---|---|---|
| **1** | **Dosya Yaşam Döngüsü** | `dosyalar.hooks.ts` (404L: `temin_no` sıra/çakışma, default `konu`, `seedDossierCommission`), `yeni.hooks.ts` (932L), `useStepGuards.ts` (core `evaluateStageRules`), `useDosyaEvrakAkisi.ts` (1220L) | `dosyalar.hooks.ts` (10 SQL), `yeni.hooks.ts` (9 SQL), `useStepGuards.ts` (1 SQL), `useDosyaEvrakAkisi.ts` (11 SQL) | Core `ProcurementFileService`, `DirectProcurementFile`, `OpenFile`, `ApproveResult` ve Main `workflowService.ts` tamamen baypas; `temin_no` kontrolü 2 hook'ta tekrarlı. |
| **2** | **İhtiyaç Kalemleri** | `useMalzemeListesi.ts` (1028L: validasyon, KDV=%20, cascade silme, `sira_no` sıralama), `useMalzemeTablosuActions.ts` (589L), `malzemeListesiRepository.ts` (62L) | `useMalzemeListesi.ts` (10 SQL), `useMalzemeTablosuActions.ts` (11 SQL) + Renderer içi `SqliteDossierItemRepository` | Core `DossierItemService` + `SqliteDossierItemRepository` var ama Container'da kayıtlı değil; update/delete/reorder doğrudan hook SQL'i ile yapılıyor. |
| **3** | **Firma & Davet Yönetimi** | `useIstekliFirmalarLogic.ts` (311L: `kara_liste` onayı), `firmalar.hooks.ts` (295L: VKN/unvan mükerrer kontrolü) | `useIstekliFirmalarLogic.ts`: **0 SQL** (en temiz ekran!). `firmalar.hooks.ts`: **11 SQL**, `FirmaEslestirmeModal.tsx`: **8 SQL** | Dosya firmaları Main `procurement:firms:*` üzerinden çalışıyor; master havuz CRUD hâlâ hook SQL'inde. |
| **4** | **Teklif & Fiyat Araştırması** | `dossierPriceSyncService.ts` (1006L: `upsertKalemBidPrice`, `fetchCanonicalDossierPricing`, `recalculateDossierTotals`), `usePiyasaFiyatData.ts` (540L) | `usePiyasaFiyatData.ts` (6 SQL + 7 IPC), `usePiyasaFiyatCalculation.ts` (5 SQL), `dossierPriceSyncService.ts` (renderer `db:*`) | Core `EnterQuote`, `PriceResearchService`, `QuoteMatrix` ve `procurement:enter-quote` tamamen baypas (ayrıca `SqlitePriceResearchRepository` kırık şemalı!). |
| **5** | **Yaklaşık Maliyet** | `usePiyasaFiyatCalculation.ts` (core `DossierPricingEvaluator` + **yerel mükerrer** `calculateEstimatedCost` L16-34), `yaklasikMaliyetVeFiyatUtils.ts` (115L: medyan, aşırı düşük sınır), `quoteMatrixCalculator.ts` (`document-templates`) | `usePiyasaFiyatCalculation.ts` (4 ayrı non-transactional SQL ile `DATA_TeminDosyasi` + `DATA_TeminBelgeSnapshot` + `DATA_DosyaRevizyon` yazar) | **KRİTİK ÇELİŞKİ:** `quoteMatrixCalculator.ts` (L154-169, L224-342) varsayılanı `"en_dusuk"` alıyor ve `"ortalama"` seçilse bile hep `minPrice` hesaplıyor; Core `DossierPricingEvaluator` varsayılanı `"Ortalama"` ve gerçek ortalama alıyor! |
| **6** | **Komisyon İşlemleri** | `useKomisyonAtama.ts` (1111L), `commissionSeedService.ts` (1093L), `syncCommissionSnapshots.ts` (119L), `dossierPersonnelResolutionService.ts` (334L), `commissionResolver.ts` (`document-templates`, 1027L) | `useKomisyonAtama.ts` (20 SQL), `commissionSeedService.ts` (26 SQL), `syncCommissionSnapshots.ts` (3 SQL), `detay.screen.tsx` (8 SQL), `useHizliKadro.ts` (6 SQL) | Core `CommissionService`/`SqliteCommissionRepository` kullanılmıyor (şeması da kırık). 4734 rol izolasyonu/filtreleme kuralları `document-templates/commissionResolver.ts` içinde ve 6 farklı şablon hook'unda kısmen kopyalanmış! |
| **7** | **Kazanan Firma & Karar** | `winnerSyncService.ts` (474L: `executeSetWinnerTransaction`, `inspectWinnerIntegrity`, `resolveResenWinner`), `usePiyasaFiyatCalculation.ts` (auto-winner `useEffect` L70-123) | `winnerSyncService.ts` (renderer `db:query` + `db:transaction`), `usePiyasaFiyatCalculation.ts` (`db:run` L265) | Core `SelectWinner`, `WinnerSelectionStrategy` ve `procurement:select-winner` tamamen baypas. |
| **8** | **Belge Üretimi & ViewModel** | `DocumentPreviewModalV3` (`useDocumentPreviewData.ts`, `sourceResolvers.ts`, `previewExportUtils.ts`), `InstitutionalHeaderProvider.ts`, `documentViewModelService.ts` | `sourceResolvers.ts:loadDosyaLists` (cached `db:query`), `previewExportUtils.ts:L310,L337` (**kırık `UPDATE` via read-only `db:query`**), `documentContextResolver.ts` (1146L paralel Main SQL) | `CiktiMerkezi.hooks.ts:46` hâlâ paralel `belge:get-all-cikti-data` (`documentCiktiResolver.ts` / `documentContextResolver.ts`) çağırıyor. Şablon içi inline hesaplar: `SozlesmeyeDavet.template.tsx:20-34` (damga vergisi `0.00948`), `DogrudanTeminDosyasi.template.tsx:149-166` (KDV %20), `HarcamaPusulasi.template.tsx:427-445` (satır toplamı IIFE). |
| **9** | **Para Birimi & Finansal Hesaplar** | 3 ayrı aritmetik motor: (1) Core `Money` (`invoiceFinancials.ts`, `bkmybsDataService.ts`, `yapimVePersonelUtils.ts`), (2) `decimal.js` (`faturaHesaplama.ts`), (3) IEEE-754 float (`paraVeYuvarlamaUtils.ts`, `yaklasikMaliyetVeFiyatUtils.ts`, `quoteMatrixCalculator.ts`) | `bkmybsDataService.ts` (4 SQL), `DosyalarVeFaturalariTab.tsx` (11 SQL), `financeServiceHandlers.ts` (5 IPC kanalı) | `invoiceFinancials.ts` içindeki `948/100000` damga & `569/100000` karar pulu oranları sabit kodlu; Core `DeductionCalculator` + `SqliteMevzuatRateProvider` + `procurement:calculate-deductions` baypas ediliyor. |
| **10** | **Belge Verisi & Snapshot** | `electronDocumentStorageAdapter.ts` → `document.ipc.ts` (`belge:get/save/reset/delete-document`), `DocumentEngine` + `smartMerge` | `documentPreloadService.ts` (312L: `belge:get-document` + raw `db:query` ile `DocumentEngine` & `smartMerge` baypası), `syncCommissionSnapshots.ts:109` & `usePiyasaFiyatCalculation.ts:189` (doğrudan `db:run` ile `DATA_TeminBelgeSnapshot` yazımı) | `document.ipc.ts:458-483` (`belge:delete-document`) yalnızca 2 anahtar varyantını siliyor (`get/save/reset` tüm tire/altçizgi varyantlarını kapsıyor). |
| **11** | **Master Data & Ayarlar** | `birimler.hooks.ts` (183L), `personel.hooks.ts` (518L: tarihsel unvan geçmişi), `kurum.hooks.ts` (440L), `kurumService.ts` (73L: `kurum_anteti` manuel ayrıştırma) | `birimler.hooks.ts` (9 SQL), `personel.hooks.ts` (15 SQL), `kurum.hooks.ts` (16 SQL), `dashboard.hooks.ts` (27 SQL), `ambar.hooks.ts` (20 SQL) | `kurumService.ts:37-55` antet ayrıştırması `InstitutionalHeaderProvider` ile mükerrer. |

---

## 4. Veritabanı Şema Kayması ve Alias Kolon Envanteri

### 4.1 Core SQLite Repository Şema Uyumsuzluğu (KRİTİK BLOKER)

`packages/direct-procurement-core/src/infrastructure/persistence/repositories/` altındaki 7 repository'den **4'ü fiziksel `packages/database/src/tables/*.ts` şemasıyla uyumsuzdur** ve üretimde çalıştırıldığında SQLite hatası üretir:

| Repository | Hedef Tablo | Repository'nin Kullandığı Olmayan Kolonlar | Fiziksel Tablodaki Gerçek Kolonlar | Durum |
|---|---|---|---|---|
| `SqliteProcurementFileRepository.ts` (L22-37, L130-133) | `DATA_TeminDosyasi` | `dosya_no`, `durum`, `butce_turu`, `birim_adi`, `sozlesme_turu`, `teslim_suresi_gun` | `temin_no`, `status`, `butce_tipi`, `birim`/`harcama_birimi`, `teklif_sozlesme_turu`, `teslim_gun`, `tur` | **KIRIK** |
| `SqlitePriceResearchRepository.ts` (L13-21, L174-195) | `DATA_TeminKalemTeklif` | `kalem_id`, `firma_id`, `teklif_var_mi` (`NOT NULL` `temin_*` kolonlarını atlar) | `temin_dosya_id`, `temin_kalem_id`, `temin_firma_id`, `teklif_verildi_mi` | **KIRIK** |
| `SqliteCommissionRepository.ts` (L22-34, L197-207) | `DATA_TeminKomisyon` | `komisyon_gorevi`, `birim_adi` (`NOT NULL` `temin_dosya_id`, `komisyon_id` atlar) | `temin_dosya_id`, `komisyon_id`, `rol`/`asli_yedek`, `birim` | **KIRIK** |
| `SqliteApprovalRepository.ts` (L13-24, L110-188) | `DATA_TeminBelge` | `imzalandi_mi`, `imza_tarihi`, `snapshot_data_json`, `kanban_durumu` (`NOT NULL` `temin_dosya_id` atlar) | `temin_dosya_id`, `is_signed`, `belge_tarihi`, `veri_json`, `durum` | **KIRIK** |
| `SqliteDossierItemRepository.ts` | `DATA_TeminKalem` | — | Tam uyumlu (`dosya_id` / `olcu_birimi` ikili yazımı yok) | **UYUMLU** |
| `SqliteDossierFirmRepository.ts` | `DATA_TeminFirma` + `TANIM_Firma` | — | Tam uyumlu (`kazandi_mi`+`kazanan_mi`, `ilgili_kisi`+`ilgili_adi` yönetiyor) | **UYUMLU** |
| `SqliteFileRepository.ts` (Track A) | `DATA_TeminDosyasi` + alt tablolar | — | Gerçek şema testleriyle (`sqlite.integration.test.ts`, 14/14) doğrulanmış | **UYUMLU (Kullanılmıyor)** |

*(Ek: `packages/database/src/kysely/schema.ts` de `kurum_id`, `birim_adi`, `toplam_teklif`, `kalem_id`, `tc_kimlik` gibi fiziksel tabloda olmayan kolonlar içeriyor.)*

### 4.2 Duplicate / Alias Kolonlar ve Geriye Dönük Uyumluluk Kısıtları

| Tablo | Kanonik Kolon | Alias / Tekrarlı Kolonlar | Uyumluluk Gereksinimi |
|---|---|---|---|
| `DATA_TeminDosyasi` | `birim_id` | `birim`, `harcama_birimi` | Eski `.temin` dosyalarında `birim_id` NULL olabilir; `InstitutionalHeaderProvider:771-783` üçünü de okur. |
| `DATA_TeminDosyasi` | `tur` | `ihale_tipi`, `ihale_sekli`, `ihale_usulu`, `tedarik_sekli`, view: `alim_turu` | İhale 360 `ensureIhaleCompatibilityViews` (`index.ts:980-1120`) `tur` ↔ `alim_turu` senkronize eder. |
| `DATA_TeminDosyasi` | `yaklasik_maliyet_hesaplamasi` | `hesaplama_esasi` | Her ikisi de fiziksel tabloda mevcut ve okunuyor. |
| `DATA_TeminKalem` | `temin_dosya_id` (NOT NULL) | `dosya_id`, view: `ihale_dosya_id`; `birim` ↔ `olcu_birimi`; `aciklama` ↔ `poz_tanimi` | Geriye dönük uyumluluk + İhale 360 view projeksiyonu. |
| `DATA_TeminFirma` | `temin_dosya_id`, `kazandi_mi`, `teklif_toplami`, `ilgili_kisi` | `dosya_id`, `kazanan_mi`, view: `teklif_tutari`/`toplam_teklif_tutari`/`kdv_haric_toplam`/`toplam_teklif`, `TANIM_Firma.ilgili_adi`, `teklif_verdi_mi` ↔ `teklif_durumu` | `SqliteDossierFirmRepository` ve `winnerSyncService` ikili kolonları korumalı; İhale 360 view 4 tutar alias'ını bekler. |
| `DATA_TeminKalemTeklif` / `DATA_TeminKomisyon` / `DATA_TeminBelge` | `temin_dosya_id` (NOT NULL) | `dosya_id` (nullable); `DATA_TeminKomisyon`: `rol` ↔ `asli_yedek`, `birim_id` ↔ `birim` | Eski sorgular ve dışa aktarımlar `dosya_id` okuyabilir. |
| `DATA_TeminBelgeSnapshot` | `dosya_id` (NOT NULL) | *(tekil FK adı `dosya_id`, `temin_dosya_id` yok!)* | Diğer `DATA_Temin*` tablolarından farklı FK adı; kırılmaması için korunmalı. |
| `TANIM_Birim` | `birim_adi` (NOT NULL UNIQUE) | `ad` (NOT NULL), `gerceklestirme_gorevlisi_id` ↔ `ilgili_personel_id` | **Her iki isim kolonu da `NOT NULL`**; her `INSERT` ikisini birden doldurmalı. |
| `TANIM_Personel` / `TANIM_Firma` | `eposta` / `email`, `birim_id` / `birim` | Türkçe/İngilizce çapraz tablo adlandırma tutarsızlığı | Mevcut `.temin` arşivleriyle uyumluluk için kolon yeniden adlandırma yerine repository mapper katmanında normalize edilmeli. |

---

## 5. Bağımlılık, Ters Bağımlılık ve Tekrar Analizi

1. **Ters Bağımlılık & Çekirdek Sızıntıları:**
   - `packages/core/src/database/temin/TeminPackage.ts:1-44` → `@worksuite-360/core` kök barrel'ından `node:fs`/`node:path`/`node:os` ve Temin'e özel paket kodu sızıyor.
   - `packages/direct-procurement-core/package.json:17` → Core test script'i `apps/temin360-desktop/scripts/test-electron.js`'ye bağlı.
   - `packages/direct-procurement-core/src/presentation/hooks/use*.ts` → Core paketi içinde `react` bağımlılığı (desktop'ta kullanılmıyor).
   - `apps/temin360-desktop/src/renderer/src/services/dossier/malzemeListesiRepository.ts:35-62` → Renderer içinde `SqliteDossierItemRepository` + `DossierItemService` örneklenip `dbClient` üzerinden SQL çalıştırılıyor.
2. **Hook İçi SQL (151 dosya / 686 çağrı):** En ağır noktalar: `dashboard.hooks.ts` (27), `commissionSeedService.ts` (26), `useKomisyonAtama.ts` (20), `ambar.hooks.ts` (20), `sablonlar.hooks.ts` (17), `kurum.hooks.ts` (16), `personel.hooks.ts` (15), `useMalzemeTablosuActions.ts` (11), `firmalar.hooks.ts` (11), `useDosyaEvrakAkisi.ts` (11), `DosyalarVeFaturalariTab.tsx` (11), `dosyalar.hooks.ts` (10), `useMalzemeListesi.ts` (10).
3. **Şablon İçi İş Kuralları & Hesaplamalar:**
   - `SozlesmeyeDavet.template.tsx:20-34` (sabit `0.00948` damga vergisi hesabı)
   - `DogrudanTeminDosyasi.template.tsx:149-166` (sabit `%20` KDV hesabı)
   - `HarcamaPusulasi.template.tsx:427-445` (JSX IIFE içinde satır toplamı)
   - `quoteMatrixCalculator.ts:154-342` (Core `DossierPricingEvaluator` ile çelişen varsayılan esas & ortalama hesabı)
   - 6 şablon hook'unda (`DogrudanTeminOnayBelgesi`, `KomisyonGorevlendirmeOnayi`, `MuayeneKabulKomisyonu`, `PiyasaFiyatArastirmaGorevlendirmesi`, `YaklasikMaliyetCetveli`, `PiyasaFiyatArastirmaTutanagi`) `commissionResolver.ts` kurallarının tekrarı ve boş komisyonda `personelListesi.slice(0, 2)` tehlikeli fallback'i.
4. **Kırık / Ölü / Kaldırılabilir Yapılar:**
   - `previewExportUtils.ts:L310,L337`: Salt-okunur `db:query` ile `UPDATE` çağrısı (sessizce hep hata veriyor).
   - `documentPreloadService.ts`: `DocumentEngine` + `smartMerge` baypası.
   - `documentContextResolver.ts` (1146L) & `documentCiktiResolver.ts` (215L): Yalnızca `CiktiMerkezi.hooks.ts:46` bağımlı.
   - `workflowHandlers.ts` (147L) + `workflowService.ts` (573L): 0 renderer çağrısı.
   - `packages/direct-procurement-core` yetim dosyaları (`src/domain/shared/*`, `src/infrastructure/*.ts` kök kopyaları, mükerrer `ProcurementCommissionMember.ts`).

---

## 6. Hedef Mimariye Geçiş Sınıflandırması (8 Kategori)

1. **Core'da zaten doğru konumda:** `Money`, `numeric.ts`, `KIK_LIMIT_DONEMLERI` / `md22dLimiti` / `denetleYuzde10Siniri`, `fiyatFarkiRuleEngine`, `ProcurementStages`, `StageTransitionRules`, `DossierPricingEvaluator`, `ArchiveChecklistRules`, `DossierCalendarExtractor`/`IcsGenerator`, `HeaderDefinition`/`DocumentRoute` kontratları, `DossierFirmService` + `SqliteDossierFirmRepository` (Main IPC üzerinden aktif).
2. **Core'da var fakat uygulamaya tam bağlanmamış:** `DirectProcurementFile` (Track A), `SqliteFileRepository`, `FileReactionManager`, `EnterQuote`, `SelectWinner`, `ApproveResult`, `RecordAcceptance`/`ApproveAcceptance`, `CalculateDeductions` + `DeductionCalculator` + `SqliteMevzuatRateProvider`, `DossierItemService` + `SqliteDossierItemRepository` (Container'a ve Main IPC'ye bağlanmalı), `CloneDossier` (Main IPC'ye taşınmalı), `CompliancePolicyService` (`getProcurementClient()` üzerinden çağrılmalı).
3. **Core'a taşınması gereken iş mantığı:**
   - `commissionResolver.ts` içindeki 4734 rol izolasyonu, komisyon kategorisi ve görev uygunluk kuralları (`document-templates` → `direct-procurement-core`).
   - `winnerSyncService.ts` içindeki `resolveResenWinner` / `inspectWinnerIntegrity` karar kuralları (Core `WinnerSelectionStrategy` ile birleştirilmeli).
   - `invoiceFinancials.ts` KDV dahil/hariç + tevkifat + 488 S.K. kesinti hesabı (Core `DeductionCalculator` + `Money` çatısında tekilleştirilmeli).
   - `yaklasikMaliyetVeFiyatUtils.ts` medyan/aşırı düşük sınır analizi (Core `pricing/` altına).
4. **Application/Service katmanına alınması gerekenler:**
   - `dosyalar.hooks.ts` / `yeni.hooks.ts` içindeki dosya açılış, `temin_no` sıra üretimi ve post-insert komisyon seed orkestrasyonu.
   - `useMalzemeListesi.ts` & `useMalzemeTablosuActions.ts` içindeki kalem CRUD / cascade silme / sıralama / toplam yeniden hesaplama orkestrasyonu.
   - `usePiyasaFiyatCalculation.ts` & `dossierPriceSyncService.ts` içindeki fiyat/esas/revizyon güncelleme orkestrasyonu.
   - `useKomisyonAtama.ts` & `commissionSeedService.ts` & `syncCommissionSnapshots.ts` komisyon yaşam döngüsü orkestrasyonu.
5. **Repository/Infrastructure katmanına alınması gerekenler:**
   - `birimler.hooks.ts`, `personel.hooks.ts` (unvan geçmişi dahil), `firmalar.hooks.ts`, `kurum.hooks.ts` içindeki tüm SQL işlemleri.
   - `bkmybsDataService.ts` ve `DosyalarVeFaturalariTab.tsx` içindeki finansal SQL sorguları (`financeServiceHandlers.ts` altına).
   - `packages/core/src/database/temin/TeminPackage.ts` (generic `@worksuite-360/core` kök barrel'ından çıkarılıp Node-only infrastructure/workspace katmanına alınmalı).
6. **UI'da kalması gereken sunum mantığı:**
   - `DocumentPreviewModalV3` zoom/scale/orientation/edit-mode/dirty-check UI state, `DocumentRenderer` A4 düzen/sayfalama, `itemNormalizer.ts` görünüm adaptörü, `documentViewModelService.ts` sayfalama yardımcıları, modal/form etkileşim state'leri ve `kara_liste` kullanıcı onay diyalogları.
7. **Önce veri bütünlüğü veya uyumluluk çalışması gerektirenler:**
   - **4 kırık Core SQLite repository'sinin** (`SqliteProcurementFileRepository`, `SqlitePriceResearchRepository`, `SqliteCommissionRepository`, `SqliteApprovalRepository`) fiziksel `packages/database` şemasına hizalanması ve Track A vs Track B tekilleştirme kararı!
   - `quoteMatrixCalculator.ts` içindeki `"ortalama"` vs `"en_dusuk"` çelişkisinin Core `DossierPricingEvaluator` ile eşitlenmesi.
   - `previewExportUtils.ts:L310,L337` kırık `db:query(UPDATE)` çağrılarının temizlenmesi ve `documentPreloadService.ts`'nin `DocumentEngine.loadOrCreateDocument()`'a bağlanması.
   - `DATA_TeminFirma` / `DATA_TeminKalem` / `TANIM_Birim` alias kolonlarının `ensureIhaleCompatibilityViews` ve eski `.temin` dosyalarıyla uyumluluk kontratına bağlanması.
8. **Tekrar olduğu doğrulanan ve ileride kaldırılabilecek yapılar:**
   - `packages/direct-procurement-core` yetim dosyaları (`src/domain/shared/*`, kök `src/infrastructure/*.ts` kopyaları, mükerrer `ProcurementCommissionMember.ts`, kırık `./text` export'u, kullanılmayan `src/presentation/hooks/`).
   - `usePiyasaFiyatCalculation.ts:calculateEstimatedCost` (Core `calculateMatrixEstimatedCost` varken).
   - `documentContextResolver.ts` (1146L) & `documentCiktiResolver.ts` (215L) (`CiktiMerkezi` `DocumentEngine`'e taşındıktan sonra).
   - `workflowHandlers.ts` & `workflowService.ts` (0 çağrı — ya `procurement:*` ile birleştirilmeli ya kaldırılmalı).
   - `IhtiyacListesiResolver.ts` / `LuzumMuzekkeresiResolver.ts` / `IhtiyacTalepFormuResolver.ts` boş sarmalayıcıları.

---

## 7. Önceliklendirilmiş Geçiş Fazları ve İlk Uygulanabilir İş Paketi (P2.2)

> **Strangler-Fig Doğrulama Kuralı:** Hiçbir eski desktop implementasyonu (`dossierPriceSyncService`, `winnerSyncService`, `documentContextResolver`, hook SQL'leri vb.), yeni Core/IPC karşılığı aynı gerçek SQLite fixture üzerinde **çift-koşum eşdeğerlik testi (shadow/parity test)** + tam P0/P1 regresyonlarından geçmeden kaldırılmaz.

### Önerilen Bağımlılık Sırası

| Faz | İş Paketi | Kapsam | Kabul Kriterleri & Test Gereksinimleri |
|---|---|---|---|
| **P2.2 (İLK İŞ PAKETİ)** | **Core Temizlik, Şema Hizalama & Track Tekilleştirme** | 1) `@worksuite-360/core` kök barrel'ından `TeminPackage` Node sızıntısını ayır (Node-only subpath).<br>2) `direct-procurement-core` içindeki kırık `./text` export'unu, yetim kopyaları ve 4 kırık Track B SQLite repo'sunun (`ProcurementFile`, `PriceResearch`, `Commission`, `Approval`) fiziksel şema uyuşmazlığını gider; Track A vs Track B sınırını netleştir.<br>3) `DossierItemService` + `SqliteDossierItemRepository`'yi Main DI `Container.ts` ve `procurement:items:*` IPC'sine kaydet (`malzemeListesiRepository.ts` renderer SQL'ini Main IPC'ye taşı).<br>4) `previewExportUtils.ts:L310,L337` kırık `db:query(UPDATE)` çağrılarını temizle. | • `@worksuite-360/core` kök import'u browser/renderer bundle'da 0 `node:*` uyarısı verir.<br>• Tüm Core SQLite repo'ları gerçek `initializeDatabase` (`packages/database`) şeması üzerinde Electron ABI 140'ta CRUD + FK + alias kolon testlerinden geçer.<br>• `malzemeListesiRepository` çağrıları Main `MainSqlExecutor` + `sqlGuard` üzerinden geçer; P0/P1 regresyonları %100 yeşil. |
| **P2.3** | **Fiyat Araştırması, Yaklaşık Maliyet & Kazanan Seçimi Core Geçişi** | `quoteMatrixCalculator.ts` ortalama/en düşük çelişkisini Core `DossierPricingEvaluator`'a bağla; `usePiyasaFiyatCalculation.ts:calculateEstimatedCost` tekrarını kaldır; `upsertKalemBidPrice` ve `winnerSyncService.ts` yazma yollarını `procurement:enter-quote` ve `procurement:select-winner` Main IPC + `FileReactionManager` hattına geçir. | • Ortalama ve En Düşük esaslarında `PiyasaFiyatArastirmasi` UI, `quoteMatrixCalculator` ve Core `DossierPricingEvaluator` kuruşu kuruşuna eşit sonuç verir.<br>• Gerçek SQLite üzerinde teklif girişi → kazanan seçimi → `DATA_TeminFirma` (`kazandi_mi`+`kazanan_mi`) + `DATA_TeminDosyasi.firma_id` tutarlılığı doğrulanır. |
| **P2.4** | **Belge Split-Brain Kapanışı & Şablon Saf Sunum Temizliği** | `documentPreloadService.ts`'yi `DocumentEngine.loadOrCreateDocument()`'a yönlendir; `SozlesmeyeDavet`, `DogrudanTeminDosyasi` ve `HarcamaPusulasi` şablonlarındaki inline damga/KDV/toplam hesaplarını ViewModel/Core'a taşı; `CiktiMerkezi`'ni `DocumentEngine`'e geçirip `documentContextResolver.ts`'yi emekliye ayır. | • Preview / Preload / PDF / DOCX / Çıktı Merkezi aynı `DocumentEngine` projeksiyonunu üretir.<br>• Şablonlarda 0 inline vergi/KDV hesabı kalır; tüm `document-templates` (564+) ve P0 parity testleri yeşil. |
| **P2.5** | **Komisyon Domain Taşıması & Finansal Kesinti Tekilleştirmesi** | 4734 komisyon rol izolasyonunu (`commissionResolver.ts`) `direct-procurement-core`'a taşı; 6 şablon hook'undaki mükerrer komisyon filtrelerini ve `personelListesi.slice(0, 2)` fallback'ini temizle; `invoiceFinancials.ts` oranlarını Core `DeductionCalculator` + `SqliteMevzuatRateProvider` ile birleştir. | • Tüm komisyon şablonları tek otoriteden beslenir; boş komisyonda rastgele personel enjekte edilmez.<br>• Kesinti hesapları Core `Money` ile %100 tutarlı. |
| **P2.6** | **Dosya Yaşam Döngüsü & Master Data Repository Geçişi** | `dosyalar.hooks.ts`, `yeni.hooks.ts`, `birimler.hooks.ts`, `personel.hooks.ts`, `firmalar.hooks.ts`, `kurum.hooks.ts` içindeki doğrudan SQL çağrılarını Main IPC repository'lerine taşı; kullanılmayan `workflow:*` katmanını netleştir/temizle. | • Renderer'daki `db:query`/`db:run` çağrısı çekirdek ekranlarda sıfırlanır; tüm E2E ve unit testler yeşil. |

---

### En Kritik 5 Mimari Borç (Özet)
1. **4 Kırık Core SQLite Repository'si:** `SqliteProcurementFileRepository`, `SqlitePriceResearchRepository`, `SqliteCommissionRepository`, `SqliteApprovalRepository` fiziksel tabloda olmayan kolonlara yazıyor — P2.2'de düzeltilmeden UI bu servislere bağlanamaz.
2. **Renderer'da 686 Doğrudan SQL Çağrısı (151 dosya):** İş kuralları, transaction'lar ve `DATA_TeminBelgeSnapshot` yazımları React hook'larına dağılmış; Main `procurement:*` kanallarının %63'ü (12/19) hiç çağrılmıyor.
3. **`quoteMatrixCalculator.ts` vs Core `DossierPricingEvaluator` Çelişkisi:** Şablon matrisi ortalama esasında dahi en düşük fiyatı hesaplıyor ve varsayılan esası Core ile ters.
4. **Belge Önyükleme & Çıktı Merkezi Split-Brain'i:** `documentPreloadService.ts` `smartMerge`'i atlıyor; `documentContextResolver.ts` (1146L) paralel resolver olarak yaşıyor.
5. **`@worksuite-360/core` Node Sızıntısı:** `TeminPackage.ts` (`node:fs`/`path`/`os`) kök barrel'dan re-export ediliyor.
