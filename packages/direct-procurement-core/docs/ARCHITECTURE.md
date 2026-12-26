# Mimari (Architecture)

> Bu belge `@temin360/direct-procurement-core` paketinin **mevcut** yapısını, gerçek kaynak koddan hareketle anlatır. Öneri/yeniden tasarım içermez; kod değişikliği gerektiren bulgular [`IMPLEMENTATION-GAPS.md`](IMPLEMENTATION-GAPS.md) içindedir.

## 1. Katmanlar ve Bağımlılık Yönü

```
┌──────────────────────────────────────────────────────────────┐
│ presentation/   hooks (opsiyonel React) · mappers · ViewModels│
├──────────────────────────────────────────────────────────────┤
│ dependency-injection/  Container · RepositoryBinding · IPCBridge│
├──────────────────────────────────────────────────────────────┤
│ infrastructure/  SqlExecutor adaptörleri · Sqlite*Repository  │
│                  composeDirectProcurement (composition root)   │
├──────────────────────────────────────────────────────────────┤
│ application/    usecases · services · ports · contracts · DTO │
│                 events (InProcessEventBus) · reactions        │
├──────────────────────────────────────────────────────────────┤
│ domain/         AggregateRoot · Entity · ValueObject · Events │
│                 Money · KİK limitleri · fiyat/kesinti kuralları│
└──────────────────────────────────────────────────────────────┘
        ▲ dışa doğru bağımlılık YOK (domain saf TypeScript)
```

- **Domain** hiçbir framework, Electron, React veya SQLite import etmez. Zaman (`Date.now()`) dışarıdan `at: string` parametresi olarak alınır.
- **Application** yalnızca domain'e ve port arayüzlerine (`application/ports.ts`) bağımlıdır.
- **Infrastructure** portları gerçekleştirir: `SqlExecutor` (`BetterSqliteExecutor` / `IpcSqlExecutor`), repository'ler, reaksiyon adaptörleri.
- Root barrel (`src/index.ts`) `@worksuite-360/core`'u da yeniden dışa aktarır; bu sayede `Result`, `AppError`, `DomainError`, `AggregateRoot`, `DomainEvent`, `InProcessEventBus`, `SqlExecutor` tek bir import noktasından gelir.

## 2. Temel Yapı Taşları (Gerçek Sınıflar)

| Kavram | Gerçek karşılık | Dosya |
|---|---|---|
| AggregateRoot | `AggregateRoot` (abstract, `raise()` / `pullEvents()`) | `domain/shared/AggregateRoot.ts` |
| Aggregate | `DirectProcurementFile`, `ProcurementFile` | `domain/file/`, `domain/procurement-file/` |
| Entity | `ProcurementItem`, `NeedItem`, `Bidder`, `PriceOffer`, `Commission(Member)`, `Supplier`, `Requirement`, `Approval` | ilgili domain klasörleri |
| ValueObject | `Money` (BigInt kuruş), `QuoteMatrix`, `AcceptanceRecord`, `PricingBasis`, `DeductionRule` | `domain/money.ts` vb. |
| DomainEvent | `DomainEvent` (abstract) + `QuoteChanged`, `WinnerSelected`, `ResultApproved`, `AcceptanceApproved` | `domain/shared/`, `domain/file/events.ts` |
| DomainError | `DomainError(code, message)` | `domain/shared/DomainError.ts` (ve `@worksuite-360/core` re-export'u) |
| Result | `Result<T,E>` / `ok()` / `err()` (`@worksuite-360/core`) | root barrel üzerinden |
| Repository port | `FileRepository`, `I*Repository` (7 adet) | `application/ports.ts`, `application/contracts/` |
| Event bus | `InProcessEventBus` (2 kopya: `application/events/`, `@worksuite-360/core`) | bkz. gaps |
| Composition root | `composeDirectProcurement(db: SqlExecutor)` | `infrastructure/database/composeDirectProcurement.ts` |
| DI container | `DirectProcurementContainer`, `createDirectProcurementContainer` | `dependency-injection/Container.ts` |

## 3. Komut (Use Case) Akışı

`FileUseCase<TCommand, TResult>` soyut sınıfı tüm dosya komutlarının iskeletini tanımlar (`application/usecases/FileUseCase.ts`):

1. `load(id)` → `repo.findById(id)`; yoksa `DomainError("FILE_NOT_FOUND", ...)`.
2. Aggregate metoduyla domain kuralını uygula (ör. `enterQuote`, `selectWinner`).
3. `commit(file)` → önce `repo.save(file)`, **sonra** `events.publish(file.pullEvents())`.
4. Olaylar `FileReactionManager` aboneliklerine düşer; reaksiyon hataları yakalanıp denetim kaydına yazılır, aggregate geri alınmaz.

> Önemli: Olaylar kayıt **sonrası** yayınlanır (event-sourcing değil; "commit then publish"). `AggregateRoot.pullEvents()` kuyruğu boşaltır, aynı olay iki kez yayınlanmaz.

## 4. İki Aggregate Ağacı (Mevcut Gerçeklik)

Pakette iki farklı dosya aggregate'i yan yana bulunur:

| Aggregate | Kullanım yeri | Özellik |
|---|---|---|
| `DirectProcurementFile` (`domain/file/`) | Use case'ler (`FileUseCase`, `EnterQuote`, `SelectWinner`, ...) ve `composeDirectProcurement` | Esas çalışan motor; `isLocked`, teklif matrisi, kabul kayıtları |
| `ProcurementFile` (`domain/procurement-file/`) | `presentation/` mapper'ları ve bazı servisler | Liste/detay ViewModel besler; `ProcurementStageContext` ile zenginleşir |

İkisi aynı kavramı farklı katmanlarda temsil eder; map katmanları (`presentation/mappers/ProcurementFile*Mapper.ts`) köprü kurar. Bu ayrım bilinçli veya geçici değildir — kod değişikliği gerektiren bir bulgu olarak [`IMPLEMENTATION-GAPS.md`](IMPLEMENTATION-GAPS.md) içinde listelenmiştir.

## 5. Olay → Reaksiyon Mekanizması

`FileReactionManager` (`application/reactions/FileReactionManager.ts`) şu portlara bağımlıdır: `DocumentStatusPort`, `StageProgressPort`, `AuditLogPort`. `register(bus)` ile bir `InProcessEventBus`'a abone olur.

| Olay | Reaksiyon |
|---|---|
| `QuoteChanged` | Tamamlanmış araştırma belgelerini `beklemede` yapar, neden yazar |
| `WinnerSelected` | `LOG_SystemLog` denetim kaydı |
| `ResultApproved` | Aşama 3 (`yuklenici`), denetim kaydı, dosya kilidi |
| `AcceptanceApproved` | Aşama 4 (`kabul`), denetim kaydı |

Hata yutulmaz: `InProcessEventBus` `onFailure` callback'i ile `SqliteAuditLog.write(...)` çağrılır; ancak aggregate durumu geri alınmaz (idempotent handler varsayımı).

## 6. Kalıcılık (Persistence) Sınırı

- **Port:** `SqlExecutor` (`@worksuite-360/core` / `application/ports.ts`), `query/all/get/run/exec` benzeri metotları içerir.
- **Domain ↔ satır ayrımı:** `SqliteFileRepository` ve `infrastructure/persistence/repositories/Sqlite*Repository` sınıfları SQL satırlarını domain nesnelerine çevirir; `infrastructure/mappers/AcceptanceJsonMapper` (ve `database/mappers/` kopyası) `DATA_TeminDosyasi.sablon_tercihleri` JSON alanını `kabulTutanaklari` / `sonucOnayDurumu` ile okur/yazar.
- **Yazma kapsamı:** `DATA_TeminKalem` ve `DATA_TeminFirma` yalnızca okunur; teklifler `DATA_TeminKalemTeklif`'e, kazanan `DATA_TeminDosyasi.firma_id`'ye, kabul/sonuç JSON `sablon_tercihleri` içine yazılır.
- **Yerel kopyalar:** Barrel `infrastructure/index.ts` `./database/*` sürümlerini dışa aktarır; kök dizindeki (`infrastructure/SqliteFileRepository.ts` vb.) ve `persistence/repositories/` altındaki sınıflar farklı versiyonlardır (ayrıntı: gaps belgesi).

## 7. Dependency Injection / Composition Root

İki tamamlayıcı yaklaşım vardır:

1. **Basit kompozisyon:** `composeDirectProcurement(db: SqlExecutor)` → `{ repo, bus, enterQuote, selectWinner, approveResult, recordAcceptance, approveAcceptance, calculateDeductions }` nesnesini döner. README'deki örnekler bu yolu kullanır.
2. **Container tabanlı DI:** `createDirectProcurementContainer(options)` / `DirectProcurementContainer`, `TOKENS`, `bindFileRepository / bindPreferencesStore / bindRateProvider / bindReactionAdapters` ile kayıt yapar; `DirectProcurementService` facade görevi görür; `IpcProcurementBridge` Main süreçte IPC handler'larını (`IPC_PROCUREMENT_CHANNELS`) kaydeder, Renderer'da `createProcurementIpcClient` istemci üretir.

Ayrıntılı imzalar ve örnekler: [`API-REFERENCE.md`](API-REFERENCE.md), [`REPOSITORY-EXAMPLES.md`](REPOSITORY-EXAMPLES.md), [`INTEGRATION-EXAMPLES.md`](INTEGRATION-EXAMPLES.md).

## 8. Presentation Katmanı Sınırı

- Hook'lar yalnızca `@temin360/direct-procurement-core/hooks` alt yoluyla açılır ve `react` peerDependency (`optional: true`) kullanır.
- Kök barrel `presentation/index.ts` üzerinden **mapper ve ViewModel'leri** dışa aktarır, hook'ları **tip olarak** (`export type * from "./hooks"`) yeniden dışa aktarır.
- ViewModel'ler DTO/aggregate'den mapper'larla üretilir; window NS bağımlılığı yoktur.

## 9. Mevzuat Bağlantıları

- `contracts/procurement/alim-usulleri.ts` → alım usulleri (`ALIM_USULLERI`),
- `contracts/procurement/kanun-maddeleri.ts` → kanun maddeleri (`KANUN_MADDELERI`),
- `contracts/header.definition.ts` → resmî antet tanımı (`InstitutionalHeaderProvider` ile uyumlu sözleşme),
- `domain/kik/limits.ts` → 4734 md. 22/d limit dönemleri (1 Şubat – 31 Ocak),
- `domain/kik/yuzde10.ts` → md. 62/ı %10 sınırı,
- `domain/services/Md22dLimitPolicy.ts` → limit aşımı politikası.

Bu kurallar monorepo genelinde [`AGENTS.md`](../../../../AGENTS.md) ve `docs/architecture/DOGRUDAN_TEMIN_TEBLIGI_40666.md` ile uyumludur.
