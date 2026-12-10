# TEMİN 360 — `@temin360/direct-procurement-core` Konsolidasyonu ve Merkezi İş Mantığına Geçiş Planı

> **Kapsam:** `packages/direct-procurement-core` ve `apps/temin360-desktop`  
> **Durum:** Mimari Karar ve Fazlı Uygulama Planı (Kod değişikliği yapılmamıştır; uygulama için onay beklenmektedir)  
> **Tarih:** 2026-12-06

---

## 1. Mevcut Mimari ve Doğrulanmış Durum

Kaynak kod üzerinden `docs/direct-procurement-core-integration-audit.md` bulguları yeniden doğrulandı ve ek yapısal bulgular tespit edildi:

1. **Main Process Köprüsü Hazır, Kullanım Kısmi:**
   - `apps/temin360-desktop/src/main/ipc/procurement.ipc.ts:41-97` içinde `MainSqlExecutor` + `createDirectProcurementContainer` + `registerAllProcurementIpcHandlers` aktif olarak çalışmaktadır.
   - `apps/temin360-desktop/src/preload/index.ts:242-260` içinde 19 `procurement:*` kanalı whitelist'tedir.
   - Ancak Renderer'dan yalnızca **6 adet `procurement:firms:*` kanalı** (`useIstekliFirmalarLogic.ts:5`, `usePiyasaFiyatData.ts:9`) ve `calendar:*` `.ics` kanalları (`icsExportHandlers.ts`) Core'a bağlanmıştır.
2. **Önceki Denetime Ek Olarak Doğrulanan Kritik Bulgular:**
   - **Kullanılmayan Facade Bağımlılığı:** `DirectProcurementFacade` (`DirectProcurementFacade.ts:53`) `coreProcurementService?: DirectProcurementService` bağımlılığını `Container.ts:426` üzerinden alır ancak **hiçbir metodunda kullanmaz**.
   - **Bağlanmamış IPC Kanalı:** `IPC_PROCUREMENT_CHANNELS.CHECK_COMPLIANCE` (`"procurement:check-compliance"`, `IpcProcurementBridge.ts:68`) tanımlıdır ancak ne `registerProcurementFacadeIpcHandlers` içinde handler'ı vardır ne de `createProcurementIpcClient` içinde metodu vardır.
   - **Kayıt Edilmemiş Use-Case:** `OpenFileUseCase` (`src/application/usecases/OpenFile.ts:35`) `Container.ts` içinde kayıtlı değildir ve `SqliteFileRepository.save` yeni `DATA_TeminDosyasi` satırı `INSERT` etmediği için (`FILE_NOT_PERSISTABLE`, `SqliteFileRepository.ts:136-145`) mevcut haliyle yeni dosya oluşturamaz.
   - **Kısmi `update()` Riski:** `SqliteProcurementFileRepository.update()` (`SqliteProcurementFileRepository.ts:163-198`) yalnızca 5 kolonu (`konu`, `birim_id`, `birim_adi`, `yaklasik_maliyet`, `teslim_suresi_gun`) günceller; `status`, `is_locked`, `firma_id` (kazanan) ve tarih alanlarını veritabanına yazmaz.
   - **Infrastructure Çift Kopyaları:** `SqliteFileRepository.ts`, `InMemoryFileRepository.ts` ve `SqliteReactionAdapters.ts` dosyalarının hem `src/infrastructure/` hem `src/infrastructure/database/` altında iki kopyası bulunmaktadır (`RepositoryBinding.ts` ve `infrastructure/index.ts` yalnızca `src/infrastructure/database/` altındakileri kullanır).

---

## 2. Core İçindeki İki Domain Modelinin Karşılaştırması

| Boyut | `DirectProcurementFile` (`src/domain/file/DirectProcurementFile.ts:101`) | `ProcurementFile` (`src/domain/procurement-file/ProcurementFile.ts:180`) |
|---|---|---|
| **Aggregate / Entity Rolü** | `AggregateRoot` (`@worksuite-360/core`) miras alır; `toSnapshot()` / `restore()` Memento desenini kullanır. | Bağımsız düz sınıf (`AggregateRoot` değil); düz `ProcurementFileProps` taşır. |
| **Taşıdığı Veri** | `id`, `subject`, `openedOn`, `profile`, `items: NeedItem[]`, `bidders: Bidder[]`, `quotes: QuoteMatrix` (`Money`), `winnerId`, `resultApproved`, `acceptances: AcceptanceRecord[]`, `externalLock`. | `DATA_TeminDosyasi` başlık alanları (bütçe/mali kodlar, alım/ihale türü, EKAP, personel ID'leri, `estimatedCost`, `deductions`, `status`, `isLocked`, `isDeleted`). Çocuk koleksiyon (`items`, `quotes`, `bidders`) tutmaz. |
| **Domain Kuralları (Invariants)** | `MIN_BIDDERS = 2`, `MAX_BIDDERS = 3`, pozitif fiyat, sonuç onayı sonrası kilit, kabul miktar aşımı engeli (`DomainError`). | Basit durum geçişleri (`complete`, `cancel`, `lock`, `unlock`, `softDelete`, `restore`) — düz `Error` fırlatır. |
| **Domain Event & Lifecycle** | 4 event üretir: `QuoteChanged`, `WinnerSelected`, `ResultApproved`, `AcceptanceApproved` -> `FileReactionManager` tetikler. | Event üretmez; `EventPublisher` bağlantısı yoktur. |
| **Repository Sözleşmesi** | `FileRepository` (`findById`, `save` — `application/ports.ts:21-35`). | `IProcurementFileRepository extends IRepository<ProcurementFile, number>` (`Result<T, AppError>` + `findByNumber`, `findByYear`, `findActiveFiles`). |
| **SQLite Persistence** | `SqliteFileRepository` (`database/SqliteFileRepository.ts:30`): 4 tabloyu (`DATA_TeminDosyasi`, `DATA_TeminKalem`, `DATA_TeminFirma`, `DATA_TeminKalemTeklif`) + `TeminPreferencesStore` JSON'unu atomik `db.transaction` ile okur/yazar. `INSERT` yapmaz. | `SqliteProcurementFileRepository` (`persistence/repositories/SqliteProcurementFileRepository.ts:39`): Yalnızca `DATA_TeminDosyasi` tek tablosuna `INSERT` / `SELECT` / 5-kolon `UPDATE` / soft `DELETE` yapar; transaction kullanmaz. |
| **Application Bağlantısı** | 6 Use-Case (`EnterQuote`, `SelectWinner`, `ApproveResult`, `RecordAcceptance`, `ApproveAcceptance`, `CalculateDeductions`) -> `DirectProcurementService` -> `IpcProcurementBridge` (7 kanal). | `ProcurementFileService` -> `DirectProcurementFacade` -> `IpcProcurementBridge` (list/detail view + sibling servisler). |
| **Kullanım Sayısı** | `packages/direct-procurement-core` içinde 13 dosyada 43 geçiş; `temin360-desktop` içinde 0 doğrudan referans. | `packages/direct-procurement-core` içinde 12 dosyada 45 geçiş; `temin360-desktop` içinde 0 doğrudan referans. |

### 6 Soruya Net Yanıtlar
1. **Aynı domain kavramını mı temsil ediyorlar?** Kök tablo olarak ikisi de `DATA_TeminDosyasi`'nı temsil eder; ancak `DirectProcurementFile` **süreç/karar/hesaplama aggregate'ini**, `ProcurementFile` ise **dosya kimlik/idari/mali başlık kaydını** temsil etmektedir.
2. **Birbirlerinin alternatifi mi?** Kısmen hayır — `ProcurementFile` olmadan `DirectProcurementFile` yeni dosya `INSERT` edemez; `DirectProcurementFile` olmadan `ProcurementFile` teklif/kazanan/kabul/event yürütemez. Ancak aynı `DATA_TeminDosyasi` satırını iki ayrı repository'nin (`SqliteFileRepository` ve `SqliteProcurementFileRepository`) birbirinden habersiz yazması **çakışma riski** yaratmaktadır.
3. **Hangisi ana aggregate olmalı?** **`DirectProcurementFile`** ana `AggregateRoot` olmalıdır (kuruş hassasiyetli `Money`, invariant koruması, domain event üretimi ve atomik `db.transaction` yeteneği onda olduğu için).
4. **Hangisinin sorumlulukları diğerine aktarılmalı?** `ProcurementFile`'ın durum/kilit/kazanan/tarih mutasyonları (`lock`, `unlock`, `complete`, `cancel`, `assignWinningSupplier`, `updateEstimatedCost`) `DirectProcurementFile` aggregate'ine aktarılmalı; `ProcurementFile` ve `SqliteProcurementFileRepository` ise **Dosya Oluşturma / İdari-Mali Başlık (Header) + CQRS Read-Model / Listeleme Projeksiyonu** rolüne daraltılmalıdır.
5. **Birlikte yaşama sınırı:** Command (iş kuralı ve durum mutasyonu) -> `DirectProcurementFile` + `FileRepository`; Query/List/Header CRUD (liste görünümü, arama, idari/mali kod düzenleme, ilk `INSERT`) -> `ProcurementFile` / `ProcurementFileReadRepository` (CQRS ayrımı).
6. **DB şeması ve çağrı zincirine etkisi:** Mevcut SQLite şemasında hiçbir tablo veya kolon değişikliği gerekmez. `DirectProcurementFacade` ve `DirectProcurementService` tek bir merkezi girişte birleşeceği için IPC kanalları geriye dönük uyumlu kalır.

---

## 3. Önerilen Tek Domain Modeli ve Gerekçesi

```text
                        ┌────────────────────────────────────┐
                        │    DirectProcurementFile (Root)    │
                        │  - Invariants (2-3 firma, kilit)   │
                        │  - QuoteMatrix / ApproximateCost   │
                        │  - Winner / Approval / Acceptance  │
                        │  - Domain Events (QuoteChanged...) │
                        └─────────────────┬──────────────────┘
                                          │ Command (Transaction + Events)
                                          ▼
┌───────────────────────────┐   ┌────────────────────────────────────┐
│ ProcurementFile (Header / │   │     SqliteFileRepository           │
│ Read-Model & Create DTO)  │◄──┤  - DATA_TeminDosyasi + Kalem +     │
│ - İdari/Mali/Bütçe kodu   │   │    Firma + Teklif + Tercihler      │
│ - Liste/Detay ViewModel   │   └────────────────────────────────────┘
└───────────────────────────┘
```

- **Gerekçe:** Tek bir `AggregateRoot` üzerinden tüm finansal ve süreç invariant'ları korunur; `ProcurementFile`'ın 40+ idari/bütçe/EKAP alanı ise `DirectProcurementFile` içine şişirilmeden **Başlık/Read-Model** sınırında tutulur. İki katmanın birbirinin alanlarını ezmemesi için `DirectProcurementFile` süreç alanlarına (`firma_id`, `yaklasik_maliyet`, `hesaplama_esasi`, `sablon_tercihleri`, `is_locked`, `status`), `ProcurementFileRepository` ise yeni dosya `INSERT` + idari/mali başlık alanlarına (`konu`, `temin_no`, `evrak_sayisi`, `butce_*`, `ekap_*`) sahip olur.

---

## 4. Merkezi Application API Tasarımı

Mevcut durumda `DirectProcurementService` (7 kanal) ve `DirectProcurementFacade` (11 kanal) iki ayrı cephe gibi durmaktadır. Gereksiz büyük tek bir sınıf yapmak yerine:

1. **Çekirdek Orkestrasyon (`DirectProcurementService` — Command Hattı):**
   - `DirectProcurementFile` aggregate use-case'lerini yönetir: `getFile`, `createFile`, `enterQuote`, `deleteQuote`, `recalculatePricing`, `selectWinner`, `resolveResenWinner`, `approveResult`, `recordAcceptance`, `approveAcceptance`, `calculateDeductions`, `transitionStage`.
2. **Modüler Alt Servisler (Domain Gruplarına Göre):**
   - `DossierFirmService` (mevcut `procurement:firms:*` — çalışıyor)
   - `CommissionService` (komisyon seed, üye atama, Mevzuat 40666 görev ayrılığı)
   - `DossierNumberingService` (`temin_no` üretimi, çakışma çözümü, `evrak_sayisi` tutarlılığı)
   - `RequirementService` (kalem ekleme/güncelleme/silme, KDV hariç maliyet)
   - `CompliancePolicyService` (KİK 22/d, 21/f, %10 sınır kontrolleri)
3. **İnce Giriş Cephesi (`DirectProcurementFacade`):**
   - `DirectProcurementService` ile modüler alt servisleri koordine eder; `IpcProcurementBridge` üzerinden tüm `procurement:*` kanalları tek bir Composition Root (`createDirectProcurementContainer`) üzerinden bağlanır.
   - `IpcProcurementBridge.ts`'de tanımlı olup handler'ı eksik `procurement:check-compliance` kanalı `facade.checkCompliance` metoduna bağlanır.

---

## 5. Renderer İş Mantığı Envanteri (Yeniden Doğrulanmış)

| Dosya / Sembol | Bulunan İş Mantığı | Core Karşılığı | Karar |
|---|---|---|---|
| `services/dossier/dossierPriceSyncService.ts` (`upsertKalemBidPrice` L194-358, `fetchCanonicalDossierPricing` L366-785, `calculateDogrudanTeminInvoiceFinancials` L790-826) | Teklif upsert, firma toplamı, yaklaşık maliyet, KDV tevkifatı (`2/10`..`Tam`), Damga Vergisi (`0.00948`), Karar Pulu (`0.00569`), `DATA_TeminDosyasi` güncelleme | `EnterQuoteUseCase`, `ApproximateCostCalculator`, `DossierPricingEvaluator`, `CalculateDeductionsUseCase` | **Core'a Taşınacak** (tekrarlanan sabitler ve hesaplar kaldırılacak) |
| `services/dossier/winnerSyncService.ts` (`executeSetWinnerTransaction` L57-193, `inspectWinnerIntegrity` L209-260, `resolveResenWinner` L286-514) | Atomik kazanan seçimi, çift kazanan bütünlük denetimi, resen kazanan çözümleme (`EXPLICIT` -> `SNAPSHOT_PROTECTED` -> `LOWEST_BID` -> `SINGLE_FIRM`) | `SelectWinnerUseCase`, `LowestTotalStrategy` | **Core'a Taşınacak** |
| `services/commission/commissionSeedService.ts` (L30, L72 — 26 `db:*` çağrısı) & `useKomisyonAtama.ts` (21 `db:*`) | Otomatik komisyon tohumlama, `deliberatelyCleared` bayrağı, komisyon üyesi ekleme/çıkarma | `CommissionService`, `SqliteCommissionRepository` | **Core'a Taşınacak** |
| `store/workspaceStore.ts:148-275` (`setActiveDosyaId`) | `temin_no` vs `evrak_sayisi` sıra no ayrıştırma, uyumsuzlukta `DATA_TeminDosyasi` update | Yok (`DossierNumberingService` gerekli) | **İş kuralı Core'a**, aktif dosya ID UI state'i Store'da kalacak |
| `hooks/useTeminNoChecker.ts:69` & `screens/dosyalar/yeni.hooks.ts:104` | Yıl öneki/mükerrer `temin_no` kontrolü, `getNextTeminNo`, KİK 22/d limit aşımı, KDV hariç yaklaşık maliyet | `Md22dLimitPolicy`, `ProcurementFileService` | **İş kuralları Core'a**, form UI state'i hook'ta kalacak |
| `screens/dosyalar/dosyalar.hooks.ts:120` (`useDosyalarHooks`) | Dosya oluşturma, `temin_no` çakışma çözümü, `seedDossierCommission` tetikleme | `ProcurementFileService`, `DirectProcurementFacade` | **Command'lar Core IPC'ye** |
| `PiyasaFiyatArastirmasi/hooks/usePiyasaFiyatCalculation.ts` & `usePiyasaFiyatData.ts` | Yerel `calculateEstimatedCost` (L16-34) + `db:run` ile `hesaplama_esasi`/`yaklasik_maliyet` yazma; firma dışındaki işlemler için doğrudan DB | `DossierPricingEvaluator`, `EnterQuoteUseCase` | **Yerel hesaplama & `db:run` kaldırılıp Core IPC'ye** |
| `KabulVeOdeme/hooks/useKabulVeOdemeData.ts` (13 `db:*`) | Fatura finansalları, kabul/teslimat kayıtları | `RecordAcceptanceUseCase`, `ApproveAcceptanceUseCase`, `CalculateDeductionsUseCase` | **Core'a Taşınacak** |
| `SiparisVeSozlesme/hooks/useSiparisVeSozlesmeData.ts` | Sipariş/teslimat süresi güncelleme (`db:run` L108) | `ApproveResultUseCase` / `ProcurementFileService` | **Core'a Taşınacak** |
| `MalzemeListesi/useMalzemeListesi.ts` (19 `db:*`) & `useMalzemeTablosuActions.ts` (11 `db:*`) | Kalem ekleme/düzenleme/silme, KDV/miktar/sıra no | `RequirementService`, `NeedItem` | **Core'a Taşınacak** |
| `system/takip/components/useTakip.ts` | `DATA_TeminDosyasi.status` ve `DATA_TeminBelge.is_signed` mutasyonları + UI bildirimleri | `FileReactionManager`, `DirectProcurementFile` | **Durum geçişleri Core'a**, UI bildirim/formatlama Renderer'da kalacak |
| *Ek Tespit:* `hooks/useProjeHooks.ts:50-63` | Proje bütçesi (`kalan_butce`, `harcama_yuzdesi`) | Proje modülü (doğrudan temin çekirdeği dışı, salt-okunur özet) | **Uygulama/Query katmanında kalabilir** |

---

## 6. Hook, Context ve Zustand Taşıma Kararları

- **React Context (`ThemeProviderContext`, `AlertDialogContext`):** %100 UI durumudur, taşınmaz.
- **Zustand Store'lar (8/9'u kalır):** `globalDocumentPreviewStore`, `moduleStore`, `newFeaturesStore`, `printQueueStore`, `settingsStore`, `syncStore`, `tabStore`, `workspaceContextStore` Renderer'da kalır. Yalnızca `workspaceStore.ts:179-252` içindeki `temin_no` / `evrak_sayisi` DB düzeltme mantığı Core'daki `DossierNumberingService`'e taşınır; `setActiveDosyaId` sadece ID set eder ve gerekirse IPC üzerinden senkronizasyon ister.
- **Core İçindeki Opsiyonel React Hook'ları (`packages/direct-procurement-core/src/presentation/hooks/`):**
  - `useProcurementFile`, `useCommission`, `useApproval`, `useRequirement`, `usePriceResearch` yalnızca `./hooks` subpath'ında durmakta ve `react` `peerDependenciesMeta.optional: true` ile izole edilmektedir. Ana `@temin360/direct-procurement-core` girişi React bağımlılığı içermez; mevcut izolasyon korunmalıdır.

---

## 7. Doğrudan DB Erişimi Envanteri (Command vs Query Ayrımı)

- **Mutasyon (`db:run` / `db:execute` / `db:transaction`) — Kaldırılıp Core IPC'ye Alınacaklar:**
  - `dossierPriceSyncService.ts` (`DATA_TeminKalemTeklif`, `DATA_TeminFirma`, `DATA_TeminDosyasi`)
  - `winnerSyncService.ts` (`DATA_TeminDosyasi.firma_id`, `DATA_TeminFirma.kazandi_mi`)
  - `commissionSeedService.ts` & `useKomisyonAtama.ts` (`DATA_TeminKomisyon`, `DATA_TeminDosyasi.commission_seed_status`)
  - `workspaceStore.ts:179,231,241`, `useYeniDosyaScreen`, `useDosyalarHooks` (`DATA_TeminDosyasi`)
  - `usePiyasaFiyatCalculation.ts:90,136`, `useKabulVeOdemeData.ts`, `useSiparisVeSozlesmeData.ts:108`, `useTakip.ts:157,321`, `useMalzemeListesi.ts`, `useMalzemeTablosuActions.ts`.
- **Salt Okunur Sorgular (`db:query`) — Korunabilecek / Read-Query Portuna Çekilecekler:**
  - Ekran listeleme, arama, filtreleme, `TANIM_*` sözlük okumaları (`useDosyaInspectorData`, `useDatabaseBrowser`, `useCiktiMerkeziData`, `useBelgeKanbanData`) doğrudan domain use-case'ine zorlanmamalıdır; CQRS Query/Read-Model olarak kalabilir.

---

## 8. Domain Event ve Transaction Tasarımı

1. **Event Bus & Reaksiyon Zinciri (`InProcessEventBus` + `FileReactionManager`):**
   - `FileUseCase.commit(file)` önce `repo.save(file)` (atomik `MainSqlExecutor.transaction`) çalıştırır, ardından `file.pullEvents()` olaylarını `InProcessEventBus`'a yayınlar.
   - `FileReactionManager` (`FileReactionManager.ts:48-85`):
     - `QuoteChanged` -> `SqliteDocumentStatus.markNeedsRegeneration` (`piyasa-fiyat-arastirma-tutanagi`, `yaklasik-maliyet-cetveli`)
     - `WinnerSelected` -> `SqliteAuditLog.write`
     - `ResultApproved` -> `SqliteStageProgress.advanceTo(dosyaId, "yuklenici")` + `SqliteAuditLog.write`
     - `AcceptanceApproved` -> `SqliteStageProgress.advanceTo(dosyaId, "kabul")` + `SqliteAuditLog.write`
2. **Kritik Risk (Önlem):** Renderer'daki `dossierPriceSyncService` / `winnerSyncService` kaldırılıp Core'a geçildiğinde bu event'ler otomatik tetiklenmeye başlayacaktır. Bu nedenle:
   - `SqliteDocumentStatus`, `SqliteStageProgress` ve `SqliteAuditLog` adaptörlerinin mevcut üretim SQLite şemasıyla (`DATA_TeminBelge`, `DATA_TeminDosyasi`, `DATA_AuditLog` / `workspaceManager.recordMutation`) tam uyumlu olduğu entegrasyon testleriyle doğrulanmalıdır.
   - `DocumentEngine` / `DATA_TeminBelgeSnapshot` üzerindeki manuel kullanıcı düzenlemeleri (`smartMergeDocumentData`) `QuoteChanged` bayatlatma işaretiyle silinmemeli, yalnızca yeniden hesaplama uyarısı gösterilmelidir.

---

## 9. Paketler Arası Sorumluluk Sınırları

| Paket | Sorumluluk Sınırı (Korunacak) |
|---|---|
| `@worksuite-360/core` | Genel `Result`, `AppError`, `AggregateRoot`, `InProcessEventBus`, generic repository sözleşmeleri |
| `@dt/database` | SQLite şema tanımları, migrasyonlar ve YAML manifest'leri |
| **`@temin360/direct-procurement-core`** | **Yalnızca 4734 Doğrudan Temin domain kuralları, use-case'ler, application servisleri, repository implementasyonları ve IPC köprüsü** |
| `@worksuite-360/document-engine` | Şablon çözümleme, `smartMergeDocumentData`, snapshot yönetimi |
| `@temin360/document-templates` | React belge şablonları, `data.mapping.ts`, `TemplateRegistry` |
| `@temin360/pdf-generator` | Bağımsız PDF üretimi |
| `@worksuite-360/export` | Ortak dışa aktarma formatları (`.vcf`, `.ics`, `.csv`, `.json`, `.pdf`, `.odt`, `.ods`) |

---

## 10. Dosya Bazlı Taşıma Planı

- **Silinecek / Temizlenecek Çift Kopyalar (Core İçi):**
  - `packages/direct-procurement-core/src/infrastructure/SqliteFileRepository.ts`, `InMemoryFileRepository.ts`, `SqliteReactionAdapters.ts` (yalnızca `src/infrastructure/database/*` altındaki aktif kopyalar korunur).
- **Yeni Eklenecek / Genişletilecek Core Dosyaları:**
  - `domain/services/DossierNumberingService.ts` (`temin_no` + `evrak_sayisi` kuralları)
  - `domain/winner/WinnerIntegrityService.ts` (`inspectWinnerIntegrity` + `resolveResenWinner`)
  - `domain/services/DeductionCalculator.ts` (KDV tevkifat oranları ve fatura finansalları eklenir)
  - `application/services/CommissionService.ts` & `SqliteCommissionRepository.ts` (seed + görev ayrılığı)
  - `application/usecases/CreateProcurementFile.ts` (`DATA_TeminDosyasi` `INSERT` + limit kontrolü)
  - `dependency-injection/IpcProcurementBridge.ts` (yeni kanallar + `check-compliance` bağlantısı)
- **Renderer'da İnce Adaptöre Dönüştürülecek / Kaldırılacak Dosyalar:**
  - `services/dossier/dossierPriceSyncService.ts` -> İnce IPC wrapper veya kaldırılacak
  - `services/dossier/winnerSyncService.ts` -> İnce IPC wrapper veya kaldırılacak
  - `services/commission/commissionSeedService.ts` -> Kaldırılacak (Core IPC'ye delege)
  - `store/workspaceStore.ts` -> DB mutasyonları kaldırılacak

---

## 11. Fazlara Ayrılmış Uygulama Sırası

1. **Faz 1 — Core İçi Konsolidasyon:** İkili `infrastructure/` kopyalarını temizle; `DirectProcurementFile` vs `ProcurementFile` sınırını netleştir; `SqliteProcurementFileRepository.update` eksiklerini veya header/query ayrımını tamamla; `OpenFileUseCase` / `CreateProcurementFile` uyuşmazlığını çöz.
2. **Faz 2 — Merkezi Application API & Composition Root:** `DirectProcurementFacade` içine `DirectProcurementService` delegasyonunu bağla; `procurement:check-compliance` ve eksik IPC kanallarını `IpcProcurementBridge` + `preload/index.ts` içine ekle.
3. **Faz 3 — Teklif ve Fiyat Araştırması Entegrasyonu:** `upsertKalemBidPrice` & `fetchCanonicalDossierPricing` iş mantığını Core'a taşı; `usePiyasaFiyatData` ve `usePiyasaFiyatCalculation` hook'larını `procurementClient.enterQuote` / `getCanonicalPricing` üzerinden çalıştır.
4. **Faz 4 — Kazanan Firma ve Sonuç Onayı Entegrasyonu:** `winnerSyncService.ts` kurallarını `SelectWinnerUseCase` / `WinnerIntegrityService`'e taşı; UI'yı `procurementClient.selectWinner` & `approveResult` kanallarına bağla.
5. **Faz 5 — Kesinti, Kabul ve Ödeme Entegrasyonu:** `calculateDogrudanTeminInvoiceFinancials` hesabını `DeductionCalculator`'a taşı; `useKabulVeOdemeData` ve `useSiparisVeSozlesmeData` mutasyonlarını Core IPC'ye bağla.
6. **Faz 6 — Dosya Numaralandırma & Yaşam Döngüsü:** `DossierNumberingService` oluştur; `workspaceStore.ts`, `useTeminNoChecker.ts`, `yeni.hooks.ts` ve `dosyalar.hooks.ts` içindeki `temin_no` / `evrak_sayisi` mantığını Core'a taşı.
7. **Faz 7 — Komisyon ve Aşama Yönetimi:** `commissionSeedService.ts`, `useKomisyonAtama.ts` ve `useTakip.ts` durum mutasyonlarını Core `CommissionService` ve `DirectProcurementFile` üzerinden yürüt.
8. **Faz 8 — Renderer Temizliği:** `dossierPriceSyncService.ts`, `winnerSyncService.ts` ve `commissionSeedService.ts` içindeki eski DB mutasyonlarını ve ölü kodları kaldır.
9. **Faz 9 — Uçtan Uca Regresyon & Mimari Sınır Testleri:** Tüm IPC entegrasyon testlerini ve statik sınır testlerini çalıştır.

---

## 12. Riskler ve Regresyon Testleri

### Başlıca Riskler
- **Decimal / Kuruş Yuvarlama Farkı:** `dossierPriceSyncService` ile `Money` kuruş hesabı arasında 1 kuruşluk yuvarlama farkı oluşması.
- **Snapshot Korumalı Resen Seçim:** `winnerSyncService.resolveResenWinner` içindeki `SNAPSHOT_PROTECTED` önceliğinin atlanması durumunda imzalı/onaylı belgelerdeki yüklenicinin değişmesi.
- **Session / Transaction Kilidi:** Renderer'da `db:transaction` kullanan yerlerle `MainSqlExecutor.transaction` arasında `workspaceManager.recordMutation` kirli-bayrak (`isDirty`) senkronizasyonu.

### Zorunlu Test Senaryoları
- Teklif ekleme, güncelleme ve silme (KDV hariç/dahil firma toplamları eşdeğerliği)
- Ortalama / En Düşük esaslı yaklaşık maliyet hesaplama
- Kazanan firma seçimi, resen kazanan çözümleme ve çift kazanan bütünlük kontrolü
- KDV tevkifatı, Damga Vergisi (`0.00948`), Karar Pulu (`0.00569`) kuruş hassasiyeti
- Dosya numarası (`temin_no`) çakışması ve `evrak_sayisi` senkronizasyonu
- Komisyon atama ve Mevzuat 40666 görev ayrılığı (separation of duties)
- Kabul kayıt/onay ve sonuç onayı sonrası kilit (`is_locked`) davranışı
- `QuoteChanged`, `WinnerSelected`, `ResultApproved`, `AcceptanceApproved` event ve audit kayıtları
- Dosya kapatma ve yeniden açma

---

## 13. Tamamlanma Kriterleri

1. Renderer tarafında (`store/`, `hooks/`, `services/dossier/`, `services/commission/`, `screens/`) doğrudan `DATA_TeminDosyasi`, `DATA_TeminKalem`, `DATA_TeminFirma`, `DATA_TeminKalemTeklif`, `DATA_TeminKomisyon` üzerinde `db:run` / `db:transaction` yazma çağrısı kalmamış olması.
2. Tüm doğrudan temin iş kurallarının yalnızca `@temin360/direct-procurement-core` içinden çalışması ve ikinci bir hesaplama/kazanan/kesinti kopyasının bulunmaması.
3. `packages/direct-procurement-core` ve `apps/temin360-desktop` testlerinin, `typecheck` ve `electron-vite build` kontrollerinin sıfır hata ile geçmesi.
