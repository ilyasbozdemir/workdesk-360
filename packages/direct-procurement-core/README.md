# @temin360/direct-procurement-core

Doğrudan temin (4734 sayılı Kanun md. 22/d) ve Doğrudan Temin Tebliği (Mevzuat No: 40666) için katmanlı, nesne tabanlı çekirdek (Clean / Onion Architecture + DDD).

> **Bu paket bir dokümantasyon/keşif çalışması kapsamında incelenmiştir.** Kaynak kod, iş mantığı, mimari ve public API değiştirilmemiştir. Aşağıdaki tüm örnekler gerçek kaynak kodundan türetilmiştir. Kodda bulunan ancak düzeltilmemiş sorunlar [`docs/IMPLEMENTATION-GAPS.md`](docs/IMPLEMENTATION-GAPS.md) içinde ayrıca raporlanır.

---

## 1. Amaç ve Kapsam

Bu paket, TEMİN 360 masaüstü uygulamasının doğrudan temin iş akışlarının **tek iş kuralı otoritesidir**:

- Parasal limitler ve KİK dönemleri (`domain/kik`),
- `%10` bütçe sınırı (`domain/kik/yuzde10`),
- Yaklaşık maliyet, fiyat farkı, tevkifat/kesinti hesapları (`domain/pricing`, `domain/rules`, `domain/services`),
- Dosya yaşam döngüsü ve durum geçişleri (`domain/procurement-file`, `domain/file`),
- Teklif girme, kazanan seçme, sonuç onayı, kabul kayıtları use case'leri (`application/usecases`),
- SQLite / IPC altyapı adaptörleri ve bağımlılık enjeksiyonu (`infrastructure`, `dependency-injection`),
- React hook / ViewModel / Mapper katmanı (`presentation`, yalnızca `./hooks` alt yolu).

Paket **SQLite, Electron veya React'e zorunlu bağımlı değildir**: `domain` ve `application` katmanları saf TypeScript'tir; altyapı yalnızca bir `SqlExecutor` portu üzerinden bağlanır.

```
infrastructure  ──►  application  ──►  domain
 (SQLite, IPC)       (use-case, bus,     (aggregate, kurallar,
                      reaksiyon, port)   Money, profil, hesap)
```

Bağımlılık yalnızca içeri doğru akar. Genel çekirdek altyapı (`Result`, `AppError`, `AggregateRoot`, `DomainEvent`, `DomainError`, `InProcessEventBus`, `SqlExecutor`, repository taban sınıfları) `@worksuite-360/core` paketinden gelir ve kök barrel üzerinden yeniden dışa aktarılır (`src/index.ts:19`).

---

## 2. Paket Kimliği ve Giriş Noktaları

```json
{
  "name": "@temin360/direct-procurement-core",
  "version": "1.0.0",
  "type": "module",
  "main": "src/index.ts",
  "exports": {
    ".": "./src/index.ts",
    "./contracts": "./src/contracts/index.ts",
    "./hooks": "./src/presentation/hooks/index.ts",
    "./text": "./src/shared/text/index.ts"
  }
}
```

| Alt yol | İçerik | Not |
|---|---|---|
| `@temin360/direct-procurement-core` | Tüm public API (domain + application + infrastructure + presentation + DI + contracts + `@worksuite-360/core` re-export) | React bağımlılığı **içermez** |
| `.../contracts` | Belge alanları, rota, kaynak eşleme, antet tanımı, alım usulleri / kanun maddeleri | Renderer + Main tsconfig path alias'ı var |
| `.../hooks` | 5 opsiyonel React hook'u | `react` peerDependency, `optional: true` |
| `.../text` | Türkçe metin araçları (`src/shared/text`) | — |

> ⚠️ Kök barrel `export * from "./infrastructure"` içerdiğinden, `BetterSqliteExecutor` / `IpcSqlExecutor` / `Sqlite*` sınıfları da root'tan gelir. Renderer tarafında yalnızca saf fonksiyon/domain import eden kodlar için bu ayrım bilinmelidir (bkz. [`docs/INTEGRATION-EXAMPLES.md`](docs/INTEGRATION-EXAMPLES.md)).

---

## 3. Paket Yapısı

```
src/
├── index.ts                    # Kök barrel (tüm katmanlar + @worksuite-360/core)
├── domain/                     # Saf iş mantığı (framework bağımsız)
│   ├── shared/                 # AggregateRoot, DomainEvent, DomainError, numeric
│   ├── money.ts                # Money (kuruş tabanlı, Decimal/BigInt)
│   ├── numeric.ts, ports.ts
│   ├── kik/                    # KIK limit dönemleri, %10 sınırı
│   ├── pricing/                # Yaklaşık maliyet, satır toplamı, fiyat karşılaştırma
│   ├── rules/                  # fiyatFarkiRuleEngine
│   ├── services/               # DeductionCalculator, Md22dLimitPolicy
│   ├── procurement-file/       # ProcurementFile aggregate + status/type + StageContext
│   ├── file/                   # DirectProcurementFile aggregate + aşamalar + events
│   ├── profile/                # ProcurementProfile, DeductionRule, hazır profiller
│   ├── commission/, supplier/, winner/, approval/, archive/
│   ├── requirement/, price-research/, calendar/
├── application/                # Use case, servis, port, kontrat, DTO, event, reaksiyon
│   ├── ports.ts, ports/IPrinterPort.ts
│   ├── usecases/               # FileUseCase + 8 somut use case
│   ├── services/               # 12 application servisi + Facade
│   ├── contracts/              # 7 repository interface (+ kayıt tipleri)
│   ├── dto/                    # 5 DTO grubu
│   ├── events/, reactions/
├── infrastructure/             # SQLite/IPC adaptörleri, repository'ler, composition root
│   ├── persistence/repositories/  # 7 Sqlite*Repository
│   ├── database/               # Aktif kopyalar (barrel buradan export eder)
│   ├── adapters/, documents/, ipc/, mappers/
│   └── composeDirectProcurement.ts  # ⚠️ barrel'a dahil değil (bkz. gaps)
├── dependency-injection/       # Container, RepositoryBinding, IPC bridge, service
├── presentation/               # hooks / mappers / view-models (opsiyonel React)
├── contracts/                  # Belge/antet/rota/alım sözleşmeleri
└── shared/text/                # ./text alt yolu
```

---

## 4. Kurulum, Build ve Test

```bash
# Monorepo kökünde
pnpm install

# Paket bazlı komutlar
pnpm --filter @temin360/direct-procurement-core build      # tsc (noEmit + tsconfig)
pnpm --filter @temin360/direct-procurement-core typecheck   # tsc --noEmit
pnpm --filter @temin360/direct-procurement-core test        # Electron vitest (test-electron.js)
pnpm --filter @temin360/direct-procurement-core test:node   # vitest run (Node)
```

### Doğrulanmış durum (bu çalışma anında)

| Komut | Sonuç | Açıklama |
|---|---|---|
| `typecheck` | ❌ **FAIL** | `src/infrastructure/composeDirectProcurement.ts:40` → `TS2345` (yerel `InProcessEventBus` ile `@worksuite-360/core` tipi uyuşmuyor). Bu dosya barrel'a **dahil değil**; `database/composeDirectProcurement.ts` derlenir ve doğru tipi kullanır. |
| `test:node` | ⚠️ **Kısmen** | 22 dosya / 153 test: **19 dosya / 136 test PASS**, **3 dosya / 17 test FAIL**. Tüm hatalar `better-sqlite3` ABI uyumsuzluğundan (`NODE_MODULE_VERSION 140` vs `127`) kaynaklanır; iş mantığı testleri geçer. |
| `test` (Electron) | Bu ortamda çalıştırılmadı | Electron test koşucusu (`apps/temin360-desktop/scripts/test-electron.js`) masaüstü/Electron çalışma zamanı gerektirir; sanal ortamda doğrulanmadı. |

Bu bulgular kod değişikliği olmadan, mevcut haliyle raporlanmıştır. Detay: [`docs/IMPLEMENTATION-GAPS.md`](docs/IMPLEMENTATION-GAPS.md), [`docs/TESTING-EXAMPLES.md`](docs/TESTING-EXAMPLES.md).

---

## 5. Temel Kullanım

### 5.1 Saf domain (SQLite/Electron olmadan)

```ts
import {
  Money,
  md22dLimiti,
  denetleYuzde10Siniri,
  ApproximateCostCalculator,
} from '@temin360/direct-procurement-core';

const limit = md22dLimiti('2026-06-01', 'buyuksehir');   // 1.021.827,00 TL
const kalem = Money.fromTL('1550').mulDecimal('2.5');    // 3.875,00 TL
const sonuc = denetleYuzde10Siniri({
  kategori: 'mal',
  odenek: Money.fromTL('10000000'),
  mevcutHarcama: Money.fromTL('900000'),
  yeniAlim: Money.fromTL('500000'),
});
console.log(sonuc.sinirAsilmadi); // true
```

### 5.2 Composition root + use case (Main / Renderer)

```ts
import {
  composeDirectProcurement,
  BetterSqliteExecutor,
  IpcSqlExecutor,
} from '@temin360/direct-procurement-core';

// Main süreç (gerçek SQLite):
const core = composeDirectProcurement(new BetterSqliteExecutor(db));

// Renderer süreç (IPC üzerinden):
const coreRenderer = composeDirectProcurement(
  new IpcSqlExecutor(window.electron.ipcRenderer.invoke),
);

await core.enterQuote.execute({
  fileId: 348, itemId: 1, bidderId: 10,
  unitPriceTL: '1550.00', at: '2026-11-21',
});
const winner = await core.selectWinner.execute({ fileId: 348, at: '2026-11-21' });
await core.approveResult.execute({ fileId: 348, at: '2026-11-21' });
```

### 5.3 Olay → Tepki (`FileReactionManager`)

| Olay | Ne Olur? |
|---|---|
| `QuoteChanged` | Tamamlanmış araştırma belgeleri `beklemede` + "Teklif fiyatı değişti, yeniden üretin" nedeni |
| `WinnerSelected` | Denetim kaydı (`LOG_SystemLog`) |
| `ResultApproved` | Aşama 3'e (`yuklenici`) ilerler, denetim kaydı düşülür, dosya kilitlenir |
| `AcceptanceApproved` | Aşama 4'e (`kabul`) ilerler, denetim kaydı düşülür |

Tepki hatası dosya kaydını geri almaz; `LOG_SystemLog`'a `error` olarak yazılır.

---

## 6. Veri Nereye Yazılır (Mevcut Şemaya Uyum)

| Alan / Nesne | Tablo ve Sütun | Açıklama |
|---|---|---|
| Kalem, İstekli | `DATA_TeminKalem`, `DATA_TeminFirma` | Yalnızca **OKUNUR**; ekranlar yönetir |
| Teklifler | `DATA_TeminKalemTeklif` | `birim_fiyat`, `teklif_verildi_mi` (+ `DATA_TeminFirma.teklif_toplami`) |
| Kazanan | `DATA_TeminDosyasi.firma_id` | `DATA_TeminFirma.kazandi_mi / kazanan_mi` (`winnerSyncService` ile aynı sözleşme) |
| Kabul Tutanakları | `DATA_TeminDosyasi.sablon_tercihleri` → `kabulTutanaklari` | Mevcut `KabulTutanakItem` biçimi; UI alanları korunur |
| Sonuç Onayı | `DATA_TeminDosyasi.sablon_tercihleri` → `sonucOnayDurumu` | `{ onaylandi, tarih }` |
| Dış Kilit | `DATA_TeminDosyasi.is_locked` / `lock_reason` | Kilitliyse aggregate tümüyle salt okunur |

Yazma işlemi SQLite yerel `json_set` ile yalnızca bu iki anahtara yapılır; `faturalar` gibi diğer şablon tercihlerine dokunulmaz.

---

## 7. Dokümantasyon ve Örnekler

| Belge | İçerik |
|---|---|
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | Katmanlar, bağımlılık akışı, kompozisyon kökü, mekanizmalar |
| [`docs/API-INVENTORY.md`](docs/API-INVENTORY.md) | Tüm public API envanteri + dokümantasyon durumu |
| [`docs/API-REFERENCE.md`](docs/API-REFERENCE.md) | API'lerin ayrıntılı referansı |
| [`docs/USAGE-GUIDE.md`](docs/USAGE-GUIDE.md) | Yeni geliştirmede core nasıl kullanılır (adım adım) |
| [`docs/DOMAIN-EXAMPLES.md`](docs/DOMAIN-EXAMPLES.md) | Domain örnekleri (Money, aggregate, kurallar, olaylar) |
| [`docs/APPLICATION-EXAMPLES.md`](docs/APPLICATION-EXAMPLES.md) | Use case / servis örnekleri |
| [`docs/REPOSITORY-EXAMPLES.md`](docs/REPOSITORY-EXAMPLES.md) | Repository contract + SQLite/in-memory implementasyon |
| [`docs/INTEGRATION-EXAMPLES.md`](docs/INTEGRATION-EXAMPLES.md) | TEMİN 360 desktop entegrasyonu (React → IPC → core) |
| [`docs/TESTING-EXAMPLES.md`](docs/TESTING-EXAMPLES.md) | Test altyapısı ve örnekleri |
| [`docs/ERROR-HANDLING.md`](docs/ERROR-HANDLING.md) | Hata tipleri ve ele alma stratejileri |
| [`docs/RECIPES.md`](docs/RECIPES.md) | Pratik tarifler (yeni use case, VO, event, adapter...) |
| [`docs/IMPLEMENTATION-GAPS.md`](docs/IMPLEMENTATION-GAPS.md) | Kod değişikliği gerektiren bulgular |

Çalıştırılabilir örnek dosyaları: [`examples/`](examples/) (`domain/`, `application/`, `repository/`, `integration/`, `testing/`).
