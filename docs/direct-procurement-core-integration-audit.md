# TEMİN 360 — `@temin360/direct-procurement-core` Mimari Keşif ve Entegrasyon Analizi

> **Denetim Kapsamı:** `packages/direct-procurement-core` ve `apps/temin360-desktop` (Main, Preload, Renderer, Store, Hook, Context, Service katmanları)  
> **Denetim Türü:** Salt okunur mimari keşif ve çağrı zinciri analizi (kod değişikliği yapılmamıştır)  
> **Tarih:** 2026-12-06

---

## 1. Mevcut Mimari Özeti

TEMİN 360 masaüstü uygulamasında (`apps/temin360-desktop`) şu anda **hibrit / iki merkezli (split-brain)** bir doğrudan temin iş mantığı dağılımı gözlemlenmektedir:

1. **Çekirdek Paket (`@temin360/direct-procurement-core`)** Clean Architecture / DDD prensipleriyle oldukça olgun bir katman yapısına sahiptir: `domain/` (entity, aggregate, policy, hesaplayıcılar), `application/` (use-case, port, servis, facade), `infrastructure/` (SQLite repository'ler, DI container, IPC bridge), `presentation/` (ViewModel, Mapper, opsiyonel `./hooks`) ve `contracts/`.
2. **Main Process Köprüsü (`procurement.ipc.ts`):** `createDirectProcurementContainer(MainSqlExecutor)` üzerinden 19 adet `procurement:*` IPC kanalı kaydedilmiştir ve `preload/index.ts` whitelist'inde tümü açıktır.
3. **Gerçek Kullanım Boşluğu (Entegrasyon Asimetrisi):**
   - **İstekli firma havuzu ve dosyaya firma daveti (`procurement:firms:*`)** gerçekten UI -> Preload -> IPC -> Main -> Core zincirinden akmaktadır.
   - **Ancak** geriye kalan kritik doğrudan temin iş mantığının büyük bölümü (teklif girişi, yaklaşık maliyet hesaplama ve DB güncelleme, kazanan firma seçimi/resen çözümleme, fatura/kesinti/KDV tevkifatı, dosya oluşturma ve `temin_no` çakışma kontrolü, aşama geçişleri ve kabul işlemleri) hâlâ Renderer tarafındaki `services/dossier/*`, `store/workspaceStore.ts`, `hooks/*` ve ekran hook'ları üzerinden doğrudan `db:query` / `db:run` / `db:transaction` IPC çağrılarıyla yürütülmektedir.
   - Core'daki `get-file`, `enter-quote`, `select-winner`, `approve-result`, `record-acceptance`, `approve-acceptance`, `calculate-deductions`, `check-compliance`, `generate-ekap-form` IPC kanalları Main ve Preload'da hazır olmasına rağmen UI tarafından **henüz çağrılmamaktadır**.

---

## 2. Core Paketinin Mevcut Sorumlulukları

`packages/direct-procurement-core/package.json` giriş noktaları: `.` (`src/index.ts`), `./contracts`, `./hooks`, `./text`. Paket ayrıca `src/index.ts:19` üzerinden `@worksuite-360/core` altyapısını dışa aktarır.

| Katman | Mevcut Yapılar (Dosya & Sembol) | Sorumluluk |
|---|---|---|
| **Domain — Entity & Aggregate** | `DirectProcurementFile` (`domain/file/DirectProcurementFile.ts:101`), `NeedItem`, `Bidder`, `QuoteMatrix`, `AcceptanceRecord`, `ProcurementFile` (`domain/procurement-file/ProcurementFile.ts:180`), `ProcurementItem`, `Supplier`, `PriceResearch`, `PriceOffer`, `Commission`, `RequirementReport`, `ProcurementDocument`, `Money` (`domain/money.ts:23`) | Doğrudan temin dosyası, kalem, istekli, teklif matrisi, kabul ve komisyon domain modelleri |
| **Domain — Hesaplama & Politika** | `ApproximateCostCalculator`, `PricingBasis` (`AveragePricing`, `LowestPricing`, `MedianPricing`), `DossierPricingEvaluator` (`calculateMatrixEstimatedCost`, `findLowestTotalMatrixFirm`, `getAverageMatrixBid`, `getLowestMatrixBidInfo`), `LowestTotalStrategy`, `DeductionCalculator`, `Md22dLimitPolicy`, `kik/limits.ts` (`md22dLimiti`, `md21fLimiti`), `kik/yuzde10.ts` (`denetleYuzde10Siniri`), `numeric.ts`, `calculateLineTotal.ts` | Yaklaşık maliyet, teklif matrisi değerlendirmesi, kazanan stratejisi, KİK 22/d & 21/f limitleri, %10 sınırı, damga/karar pulu/kesinti hesaplamaları |
| **Domain — Süreç & Kurallar** | `ProcurementStages.ts`, `StageTransitionRules.ts` (`evaluateStageRules`), `ProcurementStageContext.ts` (`resolveProcurementKind`, `resolveDirectProcurementContractEligibility`, `computeDeliveryDateFromDays`), `ArchiveChecklistRules.ts`, `domain/calendar/` (`extractDossierCalendarEvents`, `generateIcsCalendar`), `domain/file/events.ts` (`QuoteChanged`, `WinnerSelected`, `ResultApproved`, `AcceptanceApproved`) | Aşama tanımları, belge bazlı geçiş kuralları, alım türü tespiti, arşiv kontrol listesi, takvim etkinlik çıkarımı ve domain event'leri |
| **Application — Use Cases & Servisler** | `OpenFileUseCase`, `EnterQuoteUseCase`, `SelectWinnerUseCase`, `ApproveResultUseCase`, `RecordAcceptanceUseCase`, `ApproveAcceptanceUseCase`, `CalculateDeductionsUseCase`, `FileReactionManager`, `ProcurementFileService`, `CommissionService`, `ApprovalService`, `RequirementService`, `PriceResearchService`, `DossierFirmService`, `DocumentService`, `PrinterService`, `CompliancePolicyService`, `DocumentExportService`, `DirectProcurementFacade` | Orkestrasyon, reaksiyon yönetimi (olay dinleyicileriyle belge/aşama durumu güncelleme), port/contract tanımları (`FileRepository`, `RateProvider`, `DocumentStatusPort`, `StageProgressPort`, `AuditLogPort`, `IPrinterPort`) |
| **Infrastructure & DI** | `Sqlite*Repository` (6 adet), `SqliteFileRepository`, `SqliteMevzuatRateProvider`, `SqliteDocumentStatus`, `SqliteStageProgress`, `SqliteAuditLog`, `TeminPreferencesStore`, `DocumentTemplateAdapter`, `SystemPrinterAdapter`, `DirectProcurementContainer` (`Container.ts:115`), `DirectProcurementService`, `IpcProcurementBridge.ts` (19 `procurement:*` kanalı) | SQLite kalıcılığı (`SqlExecutor` portu üzerinden), DI konteyneri, Electron/IPC köprüsü |
| **Presentation & Contracts** | `ProcurementFileMapper`, `CommissionMapper`, `ApprovalMapper`, `RequirementMapper`, `PriceResearchMapper`, ViewModel'ler, opsiyonel `./hooks` (`useProcurementFile`, `useCommission`, `useApproval`, `useRequirement`, `usePriceResearch`), `contracts/` (ortak belge alanları, rota sözleşmeleri, antet tanımları, `ALIM_USULLERI`, `KANUN_MADDELERI`) | UI bağımsız dönüştürücüler, opsiyonel React hook'ları, paketler arası sözleşmeler |

---

## 3. Uygulamada Kalan Doğrudan Temin İş Mantıkları

Aşağıdaki sorumluluklar şu anda `apps/temin360-desktop` içinde yürütülmektedir:

| Sorumluluk | Şu Anda Nerede? | Core'da Karşılığı Var mı? | İkinci / Paralel Yapı Var mı? | Core Üzerinden Çağrılıyor mu? | Core'a Taşınmalı mı? | Gerekçe |
|---|---|---|---|---|---|---|
| **Doğrudan temin dosyası oluşturma & `temin_no` çakışma çözümü** | `screens/dosyalar/dosyalar.hooks.ts` (`useDosyalarHooks`), `screens/dosyalar/yeni.hooks.ts` (`useYeniDosyaScreen`), `hooks/useTeminNoChecker.ts`, `store/workspaceStore.ts:202-252` | Kısmen (`ProcurementFileService`, `OpenFileUseCase`) | Evet (`yeni.hooks.ts`, `dosyalar.hooks.ts`, `useTeminNoChecker`, `workspaceStore` içinde dağınık `temin_no` / `evrak_sayisi` kontrolü) | **Hayır** (Doğrudan `db:query` / `db:run`) | **Evet** | `temin_no` üretimi, yıl öneki tutarlılığı, `evrak_sayisi` senkronizasyonu ve KİK limit kontrolü saf iş kuralıdır. |
| **İhtiyaç ve kalem yönetimi** | `screens/dosya/sub-screens/components/MalzemeListesi/useMalzemeListesi.ts`, `useMalzemeTablosuActions.ts`, `yeni.hooks.ts:697-703` | Kısmen (`NeedItem`, `RequirementService`, `IRequirementRepository`) | Evet (Kalem CRUD ve KDV hariç maliyet hesabı ekran hook'larında) | **Hayır** (19+11 doğrudan `db:*` çağrısı) | **Evet** | Kalem ekleme/güncelleme, miktar/birim/KDV hesaplamaları ve ihtiyaç raporu bağlantısı Core use-case'ine alınmalıdır. |
| **İstekli firma yönetimi** | `useIstekliFirmalarLogic.ts`, `usePiyasaFiyatData.ts` | Evet (`DossierFirmService`, `SqliteDossierFirmRepository`) | Kısmen (`dossierPriceSyncService.ts` içinde firma toplamı güncellemesi) | **Evet** (`procurement:firms:*` kanalları aktif kullanılıyor) | **Tamamlanmalı** | Davet/çıkarma/güncelleme Core'a bağlı; yalnızca fiyat senkronizasyonu sırasındaki `DATA_TeminFirma` güncellemeleri de Core'a çekilmelidir. |
| **Teklif girişi & matris yönetimi** | `services/dossier/dossierPriceSyncService.ts:194-358` (`upsertKalemBidPrice`), `usePiyasaFiyatData.ts` | Evet (`EnterQuoteUseCase`, `QuoteMatrix`, `PriceResearchService`) | **Evet** (`upsertKalemBidPrice` Core'daki `EnterQuoteUseCase`'i tamamen baypas eder) | **Hayır** (`procurement:enter-quote` çağrılmıyor) | **Evet** | İki ayrı teklif kaydetme motoru mevcuttur; tek merkez `EnterQuoteUseCase` / `PriceResearchService` olmalıdır. |
| **Piyasa fiyat araştırması & Yaklaşık maliyet** | `services/dossier/dossierPriceSyncService.ts:366-785` (`fetchCanonicalDossierPricing`), `usePiyasaFiyatCalculation.ts:16-34,89-93,135-139` | Evet (`ApproximateCostCalculator`, `DossierPricingEvaluator`, `PricingBasis`) | **Evet** (`normalizeHesaplamaEsasi`, `calculateEstimatedCost`, `isDogrudanTeminDosyasi`) | **Kısmen** (Sadece `DossierPricingEvaluator` saf fonksiyonları import ediliyor; kalıcılık `db:run` ile yapılıyor) | **Evet** | Hesaplama esasının uygulanması ve `yaklasik_maliyet` değerinin `DATA_TeminDosyasi`'na yazılması Core'dan yürütülmelidir. |
| **Kazanan firma seçimi & resen çözümleme** | `services/dossier/winnerSyncService.ts:57-514` (`executeSetWinnerTransaction`, `inspectWinnerIntegrity`, `resolveResenWinner`) | Evet (`SelectWinnerUseCase`, `LowestTotalStrategy`) | **Evet** (Resen kazanan çözümleme + çift kazanan bütünlük denetimi sadece uygulamada) | **Hayır** (`procurement:select-winner` çağrılmıyor) | **Evet** | Çift kazanan tutarsızlığı tespiti, snapshot koruması ve atomik kazanan güncellemesi kritik domain kuralıdır. |
| **Fatura, KDV tevkifatı, Damga Vergisi & Karar Pulu** | `services/dossier/dossierPriceSyncService.ts:790-826` (`calculateDogrudanTeminInvoiceFinancials`), `KabulVeOdeme/hooks/useKabulVeOdemeData.ts` | Evet (`DeductionCalculator`, `CalculateDeductionsUseCase`) | **Evet** (`0.00948` Damga Vergisi ve `0.00569` Karar Pulu katsayıları Renderer servisinde tekrarlanıyor) | **Hayır** (`procurement:calculate-deductions` çağrılmıyor) | **Evet** | Vergi/kesinti oranları ve KDV tevkifat hesabı Core'daki `DeductionCalculator` üzerinden tek noktadan verilmelidir. |
| **Komisyon atama & yaşam döngüsü** | `services/commission/commissionSeedService.ts` (26 `db:*` çağrısı), `useKomisyonAtama.ts` (21 `db:*` çağrısı) | Kısmen (`CommissionService`, `SqliteCommissionRepository`, `Commission`) | Evet (`seedDossierCommission` ve `deliberatelyCleared` bayrakları sadece uygulamada) | **Hayır** | **Evet** | Mevzuat 40666 görev ayrılığı (separation of duties) ve komisyon şablon ataması Core'a taşınmalıdır. |
| **Kabul, teslimat ve ödeme süreçleri** | `KabulVeOdeme/hooks/useKabulVeOdemeData.ts` (13 `db:*`), `SiparisVeSozlesme/hooks/useSiparisVeSozlesmeData.ts` | Evet (`RecordAcceptanceUseCase`, `ApproveAcceptanceUseCase`, `ApproveResultUseCase`) | Evet | **Kısmen** (Sadece `resolveProcurementKind` ve `computeDeliveryDateFromDays` yardımcıları kullanılıyor) | **Evet** | Kabul ve sonuç onayı geçişleri `db:run` yerine Core use-case'leri üzerinden yapılmalıdır. |
| **Süreç aşaması, belge durumu & takip** | `useTakip.ts`, `useStepGuards.ts`, `useDosyaEvrakAkisi.ts`, `useDosyaAsamasiSablons.ts`, `main/ipc/workflow/*` | Kısmen (`StageTransitionRules`, `FileReactionManager`, `SqliteDocumentStatus`, `SqliteStageProgress`) | Evet (`useTakip.ts` doğrudan `DATA_TeminDosyasi.status` ve `DATA_TeminBelge.is_signed` güncelliyor) | **Kısmen** (`useStepGuards` sadece `evaluateStageRules` saf fonksiyonunu kullanıyor) | **Evet** (Durum geçişleri Core'da birleştirilmeli) | Süreç durumu ve belge imzalı/üretildi bayrakları tek bir durum makinesine bağlanmalıdır. |
| **Snapshot, belge önizleme & arşiv** | `useCiktiMerkeziScreen.ts`, `electronDocumentStorageAdapter.ts`, `useKlasorVeKapaklar.ts`, `main/ipc/document/*` | Kısmen (`ArchiveChecklistRules`, `DocumentService`) | Hayır (`@worksuite-360/document-engine` ana otorite) | **Kısmen** (`ArchiveChecklistRules` kullanılıyor) | **Kısmen** | Belge snapshot/merge sorumluluğu `@worksuite-360/document-engine` paketinde kalmalıdır (`AGENTS.md` kural 3-5). |

---

## 4. Hook, Context ve Zustand Sorumluluk Analizi

### 4.1 React Context'ler
- `apps/temin360-desktop/src/renderer/src/context/` dizini **boştur**.
- Yalnızca 2 adet saf UI Context mevcuttur: `ThemeProviderContext` (`components/providers/ThemeProvider.tsx:22`) ve `AlertDialogContext` (`components/ui/alertDialogContext.ts:26`). İkisi de doğrudan temin iş mantığı taşımaz.

### 4.2 Zustand Store'lar (`src/renderer/src/store/`)
9 store'un 8'i UI/uygulama durumunu yönetmektedir; **1 tanesi doğrudan Temin iş mantığı ve DB mutasyonu içermektedir**:

| Store | Sınıflandırma | Doğrudan Temin İş Mantığı / DB Erişimi |
|---|---|---|
| `globalDocumentPreviewStore.ts` | Saf UI Durumu | Yok (modal, sekme, URL hash senkronizasyonu) |
| `moduleStore.ts` | Saf UI Durumu | Yok (`localStorage` modül/sürüm görünürlüğü) |
| `newFeaturesStore.ts` | Saf UI + Presentation | Yok (sürüm rozeti gün hesabı) |
| `printQueueStore.ts` | UI Durumu | Yok (`localStorage` yazdırma kuyruğu) |
| `settingsStore.ts` | Ayarlar + IPC | Yok (yalnızca `db:get-settings` / `db:save-settings`) |
| `syncStore.ts` | Sync UI + IPC | Yok (`sync:*`, `workspace:*`) |
| `tabStore.ts` | Saf UI + Presentation | Yok (sekme ve rota etiketleri) |
| `workspaceContextStore.ts` | UI Durumu | Yok (rol görünürlük bayrakları) |
| **`workspaceStore.ts:148-275`** | **UI + İş Kuralı + Doğrudan DB** | `setActiveDosyaId` içinde `DATA_TeminDosyasi` üzerinde `db:query`/`db:run` çalıştırır; `temin_no` ile `evrak_sayisi` sıra numarasını ayrıştırıp uyumsuzlukta veritabanını günceller (`L202-252`). |

### 4.3 Hook ve Servislerin Katman Ayrımı
- **Saf UI Durumu:** `useSetSelection.ts` (`hooks/useSetSelection.ts:14`).
- **Presentation + UI + İş Kuralı + DB Karışık (Ayrıştırılması Gerekenler):**
  - `useYeniDosyaScreen` (`yeni.hooks.ts`): form state'i yanında KİK 22/d limit aşım kontrolü, KDV hariç yaklaşık maliyet hesabı, `temin_no` çakışma çözümü ve 7 adet doğrudan `db:query`/`db:run` içerir.
  - `useTakip` (`useTakip.ts`): takip ekranı UI durumu yanında `DATA_TeminDosyasi.status` ve `DATA_TeminBelge.is_signed` güncellemeleri, `fetchCanonicalDossierPricing` çağrısı ve masaüstü bildirim mantığı içerir.
  - `useKabulVeOdemeData`, `usePiyasaFiyatCalculation`, `usePiyasaFiyatData`, `useSiparisVeSozlesmeData`, `useMalzemeListesi`, `useKomisyonAtama`: React state + iş kuralları + toplam 80+ doğrudan `db:query`/`db:run` çağrısı barındırır.
- **Doğrudan İş Mantığı / Orkestrasyon Taşıyan Renderer Servisleri (Core Dışında Kalanlar):**
  - `services/dossier/dossierPriceSyncService.ts` (826 satır)
  - `services/dossier/winnerSyncService.ts` (514 satır)
  - `services/commission/commissionSeedService.ts`
  - `hooks/useTeminNoChecker.ts` & `hooks/useProjeHooks.ts` (`kalan_butce`, `harcama_yuzdesi` hesabı).

---

## 5. Gerçek Çağrı Zincirleri ve Entegrasyon Durumu

### 5.1 Aktif Uçtan Uca Zincir 1: İstekli Firma İşlemleri (`procurement:firms:*`)
```text
useIstekliFirmalarLogic.ts / usePiyasaFiyatData.ts
  └─► procurementClient.ts (createProcurementIpcClient)
        └─► preload/index.ts (allowedChannels whitelist)
              └─► procurement.ipc.ts (validateIpcSender + registerAllProcurementIpcHandlers)
                    └─► IpcProcurementBridge -> DirectProcurementFacade -> DossierFirmService
                          └─► SqliteDossierFirmRepository -> MainSqlExecutor -> workspaceManager.getDb()
```
*Durum:* **Aktif ve çalışan tek Core IPC zinciridir.**

### 5.2 Aktif Uçtan Uca Zincir 2: Takvim `.ics` Dışa Aktarma (`calendar:*`)
```text
IcsExportModal.tsx
  └─► preload/index.ts (calendar:list-dossiers / build-ics-preview / export-ics)
        └─► main/ipc/calendar/icsExportHandlers.ts
              └─► @temin360/direct-procurement-core (extractDossierCalendarEvents, filterCalendarEvents, generateIcsCalendar)
```
*Not:* Ayrıca `packages/export` tarafında genel `ICalendarExporter` da oluşturulduğu için ileride `icsExportHandlers.ts` yalnızca `extractDossierCalendarEvents` (Mapper) çağırıp serileştirmeyi `@worksuite-360/export`'a devredebilir.

### 5.3 Kopuk / Bypass Edilen Zincirler
- **Main'de hazır ama UI'dan çağrılmayan 13 kanal:** `procurement:get-file`, `procurement:enter-quote`, `procurement:select-winner`, `procurement:approve-result`, `procurement:record-acceptance`, `procurement:approve-acceptance`, `procurement:calculate-deductions`, `procurement:get-printers`, `procurement:print-document`, `procurement:get-file-list-item`, `procurement:get-file-detail-view`, `procurement:check-compliance`, `procurement:generate-ekap-form`.
- **Renderer'dan doğrudan DB'ye giden paralel yol:**
```text
PiyasaFiyat / Takip / KabulVeOdeme / YeniDosya hook'ları
  └─► dossierPriceSyncService.ts / winnerSyncService.ts / commissionSeedService.ts
        └─► window.electron.ipcRenderer.invoke('db:query' | 'db:run' | 'db:transaction')
              └─► main/ipc/db/dbCoreHandlers.ts -> workspaceManager.getDb()
```

---

## 6. Tekrarlanan veya Çakışan İş Mantıkları

1. **İki Paralel Domain Modeli (Core İçinde):**
   - `DirectProcurementFile` (`AggregateRoot`, `domain/file/`) + `FileRepository` + Use-case'ler (`EnterQuoteUseCase`, `SelectWinnerUseCase`, `ApproveResultUseCase`)
   - `ProcurementFile` (`domain/procurement-file/ProcurementFile.ts:180`) + `IProcurementFileRepository` + `ProcurementFileService`
   - İki model aynı kavramı ("Doğrudan Temin Dosyası") farklı repository sözleşmeleriyle temsil etmektedir.
2. **İki Paralel Teklif / Yaklaşık Maliyet / Kazanan Motoru (Core vs Renderer):**
   - Core: `EnterQuoteUseCase` + `ApproximateCostCalculator` + `SelectWinnerUseCase` + `LowestTotalStrategy`
   - Renderer: `dossierPriceSyncService.ts` (`upsertKalemBidPrice`, `fetchCanonicalDossierPricing`) + `winnerSyncService.ts` (`executeSetWinnerTransaction`, `resolveResenWinner`) + `usePiyasaFiyatCalculation.ts` (`calculateEstimatedCost`).
3. **İki Paralel Kesinti / Vergi Hesaplayıcı:**
   - Core: `DeductionCalculator` / `CalculateDeductionsUseCase`
   - Renderer: `dossierPriceSyncService.ts:790-826` (`calculateDogrudanTeminInvoiceFinancials` içinde sabit `0.00948` ve `0.00569`).
4. **Tekrarlanan `normalizeHesaplamaEsasi` & Alım Türü Tespiti:**
   - Core: `normalizePricingBasis`, `resolveProcurementKind`
   - Renderer: `dossierPriceSyncService.ts` (`normalizeHesaplamaEsasi`, `isDogrudanTeminDosyasi`).
5. **Üç Noktaya Dağılmış `temin_no` Üretimi/Doğrulaması:**
   - `yeni.hooks.ts`, `dosyalar.hooks.ts`, `useTeminNoChecker.ts` ve `workspaceStore.ts`.

---

## 7. Bağımlılık ve Mimari Riskler

### Güçlü Yönler
- `packages/direct-procurement-core/src` içinde **hiçbir `electron` veya `node:fs` importu yoktur**.
- `react` bağımlılığı yalnızca `src/presentation/hooks/*.ts` içinde (ve `package.json` `peerDependenciesMeta.react.optional: true` olarak) izole edilmiştir; domain/application/infrastructure tamamen framework-agnostiktir.
- `MainSqlExecutor` + `createDirectProcurementContainer` ile Electron Main Composition Root altyapısı zaten kuruludur.
- `packages/direct-procurement-core` -> `apps/temin360-desktop` yönünde ters bağımlılık veya circular dependency **yoktur**.

### Riskler ve Zayıf Yönler
1. **Split-Brain Veri Bütünlüğü Riski:** Teklif veya kazanan firma `dossierPriceSyncService` / `winnerSyncService` üzerinden güncellendiğinde Core'daki `InProcessEventBus` ve `FileReactionManager` (otomatik belge/aşama durumu güncelleme, audit log) **tetiklenmez**.
2. **Transaction Sınırının Renderer'da Kurulması:** `winnerSyncService.ts` ve `dossierPriceSyncService.ts` SQL sorgularını ve transaction payload'larını Renderer'da üretip IPC üzerinden `db:transaction`'a yollamaktadır. Bu hem güvenlik/SQL yüzeyi hem de iş kuralı bütünlüğü açısından zayıftır.
3. **Core İçi İkili Model Riski:** `DirectProcurementFile` (use-case hattı) ile `ProcurementFile` (service/facade hattı) birleştirilmezse, yeni taşınacak kodların hangi modele bağlanacağı belirsizleşir.
4. **Hatalı UI Kapanış Riski:** `workspaceStore.ts:148-275` gibi store içindeki sessiz DB mutasyonları, dosya açılışında beklenmedik yan etkiler oluşturabilir.

---

## 8. Core'a Taşınması Önerilen Sorumluluklar

| # | Mevcut Dosya & Yapı | Hedef Paket / Dizin | Gerekli Yeni/Mevcut Sınıf/Servis | Değişecek Çağrı Zinciri | Bağımlılık Etkisi | Risk & Test İhtiyacı |
|---|---|---|---|---|---|---|
| 1 | `dossierPriceSyncService.ts` (`upsertKalemBidPrice`, `fetchCanonicalDossierPricing`) & `usePiyasaFiyatCalculation.ts` (`calculateEstimatedCost`) | `packages/direct-procurement-core/src/application/` | Mevcut `EnterQuoteUseCase` + `PriceResearchService` (eksik `upsertBidAndSyncTotals`, `getCanonicalPricing` metotları) | `usePiyasaFiyatData` -> `procurementClient.enterQuote` -> IPC -> `EnterQuoteUseCase` | Sıfır yeni bağımlılık | Yüksek — mevcut `DossierPricing` matris testleriyle eşdeğerlik testi şart |
| 2 | `winnerSyncService.ts` (`executeSetWinnerTransaction`, `inspectWinnerIntegrity`, `resolveResenWinner`) | `packages/direct-procurement-core/src/application/` & `domain/winner/` | Mevcut `SelectWinnerUseCase` + `WinnerIntegrityService` | `KazananKararPaneli` / `usePiyasaFiyatCalculation` -> `procurementClient.selectWinner` -> IPC -> `SelectWinnerUseCase` | Sıfır yeni bağımlılık | Yüksek — çift kazanan & snapshot korumalı resen seçim unit testleri |
| 3 | `dossierPriceSyncService.ts:790-826` (`calculateDogrudanTeminInvoiceFinancials`) | `packages/direct-procurement-core/src/domain/services/` | Mevcut `DeductionCalculator` & `CalculateDeductionsUseCase` (KDV tevkifat oranları eklenerek) | `useKabulVeOdemeData` -> `procurementClient.calculateDeductions` | Sıfır yeni bağımlılık | Orta — kuruş yuvarlama (`Decimal`) regresyon testleri |
| 4 | `commissionSeedService.ts` & `useKomisyonAtama.ts` DB/iş mantığı | `packages/direct-procurement-core/src/application/services/` | Mevcut `CommissionService` + `CommissionSeedPolicy` | `dosyalar.hooks.ts` & `useKomisyonAtama` -> `procurement:commission:*` IPC | Sıfır yeni bağımlılık | Orta — Mevzuat 40666 rol izolasyonu testleri |
| 5 | `workspaceStore.ts:202-252`, `useTeminNoChecker.ts`, `yeni.hooks.ts` (`getNextTeminNo`, limit aşım) | `packages/direct-procurement-core/src/domain/services/` & `application/` | `DossierNumberingService` + `CreateProcurementFileUseCase` | `workspaceStore.setActiveDosyaId` / `useYeniDosyaScreen` -> `procurement:create-file` / `procurement:check-number` | Sıfır yeni bağımlılık | Orta — yıl değişimi ve çakışma testleri |
| 6 | `useTakip.ts` (`status` geçişleri) & `useKabulVeOdemeData.ts` (kabul kayıt/onay) | `packages/direct-procurement-core/src/application/usecases/` | Mevcut `RecordAcceptanceUseCase`, `ApproveAcceptanceUseCase`, `ApproveResultUseCase`, `TransitionFileStatusUseCase` | `useTakip` / `useKabulVeOdemeData` -> `procurement:*` IPC | Sıfır yeni bağımlılık | Yüksek — `FileReactionManager` event yan etkileri doğrulanmalı |

---

## 9. Uygulamada Kalması Gereken Sorumluluklar

Aşağıdaki yapılar doğrudan UI/platform/Electron sınırına ait olduğu için `apps/temin360-desktop` içinde **kalmalıdır**:
- **Tüm saf UI Context ve Store'lar:** `ThemeProviderContext`, `AlertDialogContext`, `globalDocumentPreviewStore`, `moduleStore`, `newFeaturesStore`, `printQueueStore`, `tabStore`, `workspaceContextStore`, `settingsStore`, `syncStore`, `useSetSelection`.
- **UI Form & Görünüm State Hook'ları:** Ekranların arama/filtre/modal açık-kapalı/sekme/animasyon/toast/onay diyaloğu yönetimleri (`DosyalarList`, `DosyaAsamalari` UI etkileşimi).
- **Electron Main Process Altyapısı:** `MainSqlExecutor`, `validateIpcSender`, `workspaceManager`, `pdfService.ts`, `ElectronExportHandlers.ts`, `TeminPdfRendererAdapter.ts`, `preload/index.ts` güvenlik duvarı.
- **Presentation Formatlayıcılar & Mapper Bağlantıları:** Para/tarih görsel biçimlendirme (`formatCurrency`, `formatDate`), bildirim tetikleme (`Notification`), `DocumentPreviewModalV3` UI katmanı.

---

## 10. Önceliklendirilmiş Taşıma ve Entegrasyon Planı

1. **Faz 1 — Core İçi Konsolidasyon (Ön Koşul):**
   - `DirectProcurementFile` (`domain/file`) ile `ProcurementFile` (`domain/procurement-file`) arasındaki sorumluluk sınırını netleştirip `DirectProcurementFacade` üzerinde tek bir giriş noktası tanımla.
2. **Faz 2 — Fiyat, Teklif ve Kazanan Seçimi (En Yüksek Riskli Çakışma):**
   - `dossierPriceSyncService.ts` ve `winnerSyncService.ts` içindeki hesaplama ve transaction mantığını Core'daki `EnterQuoteUseCase`, `ApproximateCostCalculator` ve `SelectWinnerUseCase` ile birleştir.
   - `usePiyasaFiyatData` ve `usePiyasaFiyatCalculation` hook'larını doğrudan `db:query`/`db:run` yerine `procurementClient.enterQuote` ve `procurementClient.selectWinner` çağıracak şekilde bağla.
3. **Faz 3 — Fatura Kesintileri & Kabul Süreçleri:**
   - `calculateDogrudanTeminInvoiceFinancials` fonksiyonunu `CalculateDeductionsUseCase` üzerine taşı; `useKabulVeOdemeData` kabul işlemlerini `RecordAcceptanceUseCase` / `ApproveAcceptanceUseCase` kanallarına bağla.
4. **Faz 4 — Dosya Açılış, Numaralandırma & Komisyon:**
   - `workspaceStore.ts:202-252` ve `useTeminNoChecker` içindeki `temin_no` / `evrak_sayisi` iş kuralını Core'a taşı; `commissionSeedService.ts` içindeki 26 `db:*` çağrısını `CommissionService` üzerine al.
5. **Faz 5 — Durum Geçişleri & Temizlik:**
   - `useTakip.ts` ve `useMalzemeListesi.ts` içindeki doğrudan SQLite mutasyonlarını kaldır; Renderer'da `db:query` / `db:run` yalnızca salt-okunur yardımcı görünümler dışında kapatılsın.

---

## 11. Test ve Doğrulama Stratejisi

- **Eşdeğerlik (Golden-Master) Testleri:** Taşınacak `fetchCanonicalDossierPricing`, `resolveResenWinner` ve `calculateDogrudanTeminInvoiceFinancials` fonksiyonları için mevcut SQLite test verisiyle (`MainSqlExecutor.test.ts` veya `takipRealSqliteWorkflow.test.ts` benzeri) Core use-case çıktılarının kuruşu kuruşuna eşleştiğini doğrulayan testler yazılmalıdır.
- **IPC Entegrasyon Testleri:** `apps/temin360-desktop/src/main/ipc/__tests__/procurementIpc.test.ts` genişletilerek tüm 19 `procurement:*` kanalının `MainSqlExecutor` + bellek içi/geçici SQLite üzerinde uçtan uca çalıştığı doğrulanmalıdır.
- **Mimari Sınır Testi:** `apps/temin360-desktop/src/renderer/src` içinde (özellikle `store/` ve `services/dossier/` altında) doğrudan `DATA_TeminKalemTeklif`, `DATA_TeminFirma` `INSERT/UPDATE` sorgusu kalmadığını denetleyen statik tarama testi eklenmelidir.
- **Typecheck & Build:** Her faz sonunda `@temin360/direct-procurement-core` (`vitest run`, `tsc --noEmit`) ve `apps/temin360-desktop` (`typecheck:node`, `typecheck:web`, `electron-vite build`) tam geçmelidir.

---

### Doğrulama Notu ve Sınırlar
- Yukarıdaki tüm dosya yolları, sembol adları, satır aralıkları ve çağrı zincirleri repository'deki mevcut kaynak dosyalardan doğrudan okunarak doğrulanmıştır.
- `apps/temin360-desktop/src/renderer/src/services/` altındaki `yiUfeService.ts` ve `bkmybsDataService.ts` yalnızca doğrudan DB IPC çağrısı açısından taranmış; satır içi tüm mali formüller ayrıntılı olarak çıkarılmamıştır (kapsam dışındaki BKM/YBS mali modülü nedeniyle).
