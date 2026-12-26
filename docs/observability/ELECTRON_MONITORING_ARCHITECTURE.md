# WorkDesk 360 / TEMİN 360 — Electron Observability & Monitoring Mimari Dokümantasyonu

Bu doküman, WorkDesk 360 (`apps/temin360-desktop`) Electron uygulamasına entegre edilen **PostHog** (ürün analitiği & işlem yaşam döngüsü) ve **GlitchTip** (teknik hata & release takibi) gözlemlenebilirlik altyapısının mimarisini, gizlilik sınırlarını, korelasyon modelini ve kullanım örneklerini tanımlar.

---

## 1. P0 — Mevcut Mimari ve SDK Uyumluluk Raporu

### Çalışma Zamanı Sürümleri
| Bileşen | Sürüm |
|---|---|
| Node.js | `v22.21.0` (`>=22.5.0`) |
| Electron | `^39.2.6` |
| React | `^19.2.1` |
| Vite | `^7.2.6` |
| electron-vite | `^5.0.0` |
| TypeScript | `^5.9.3` |
| Vitest | `^5.0.1` |
| Uygulama Sürümü | `1.0.0-rc.99` |

### SDK Uyumluluk ve Tasarım Kararı
- **`@sentry/electron` / GlitchTip:** Electron `>=35` sürümünü destekler ve GlitchTip Sentry Envelope/Store protokolüyle uyumludur. Ancak projede **V8 Bytecode derlemesi** (`electron-vite` bytecode), **üretim renderer kod karıştırma** (`javascript-obfuscator`) ve **sıkı Preload IPC whitelist** mimarisi bulunmaktadır.
- **`@posthog/electron` / `posthog-js`:** Electron ortamında autocapture ve session replay desteklemekle birlikte, TEMİN 360 / WorkDesk 360 gibi hassas kamu alımı verisi içeren masaüstü uygulamalarda DOM autocapture ve session replay doğrudan veri sızıntısı riski doğurur.
- **Seçilen Mimari (Protocol-Native Main-Process Adapters):**
  1. Dış ağ çıkışı yalnızca **Electron Main Process** içindedir. Renderer hiçbir koşulda doğrudan PostHog veya GlitchTip SDK import etmez ve Node.js erişimi almaz.
  2. `GlitchTipErrorAdapter` standart Sentry v7 `/api/<project_id>/store/` HTTP protokolünü kullanır (stack trace kareleri, `release`, `environment`, `tags`, `extra` korunur).
  3. `PostHogEventAdapter` standart PostHog `/batch/` HTTP protokolünü kullanır (batch kuyruğu, timeout korumalı flush, anonim `distinct_id`).
  4. `allowAutocapture` ve `allowSessionReplay` varsayılan olarak **`false`** olarak kilitlenmiştir.
  5. `IEventTracker` ve `IErrorTracker` soyutlamaları sayesinde ileride istenirse tek bir adaptör değişikliğiyle farklı SDK/transport takılabilir.

---

## 2. Katmanlı Mimari

```mermaid
flowchart LR
    subgraph Renderer["Renderer Process (React 19)"]
        UI["Screens / Components / Hooks"]
        EB["TelemetryErrorBoundary / ModalErrorBoundary"]
        RT["rendererTelemetry (TelemetryService)"]
        UI --> RT
        EB --> RT
    end

    subgraph Preload["Preload Bridge (Whitelisted IPC)"]
        API["window.api.telemetry.*"]
    end

    subgraph Main["Main Process (Electron 39 / Node 22)"]
        IPC["telemetry.ipc.ts (validateIpcSender)"]
        MT["mainTelemetry (TelemetryService)"]
        SAN["TelemetrySanitizer (Allowlist)"]
        DED["ErrorDeduplicator"]
        PH["PostHogEventAdapter (/batch/)"]
        GT["GlitchTipErrorAdapter (/api/id/store/)"]
        IPC --> MT
        MT --> SAN
        MT --> DED
        SAN --> PH
        SAN --> GT
    end

    RT --> API --> IPC
    PH --> SelfPH["Self-Hosted PostHog"]
    GT --> SelfGT["Self-Hosted GlitchTip"]
```

### Temel Sözleşmeler (`src/shared/telemetry/`)
| Dosya | Sorumluluk |
|---|---|
| `types.ts` | `IEventTracker`, `IErrorTracker`, `IOperationTracker`, `TelemetryConfig`, `OperationSource`, `CorrelationContext` |
| `config.ts` | Ortam değişkenlerinden yapılandırma, GlitchTip DSN ayrıştırma, PostHog host normalizasyonu, hassas ekran listesi |
| `sanitizer.ts` | Allowlist-first temizleme, PII/IBAN/TCKN/e-posta/telefon/token/SQL/dosya yolu maskeleme |
| `deduplicator.ts` | Fingerprint tabanlı duplicate & noisy error bastırma |
| `operationTracker.ts` | Yaşam döngüsü (`clicked`, `started`, `completed`, `failed`, `cancelled`, `timeout`), süre ölçümü, stale (tamamlanmamış) işlem tespiti |
| `telemetryService.ts` | PostHog ve GlitchTip adaptörlerini birbirinden bağımsız koordine eden merkezi servis |

---

## 3. Uçtan Uca Operation Tracking & Correlation ID Akışı

```mermaid
sequenceDiagram
    participant U as Kullanıcı / Buton
    participant R as Renderer TelemetryService
    participant P as Preload IPC Bridge
    participant M as Main Process (DB / IPC)
    participant PH as PostHog
    participant GT as GlitchTip

    U->>R: Belge Kaydet tıklandı
    R->>R: operationId & correlationId üret (source: MANUAL)
    R->>P: operation.clicked & operation.started
    P->>PH: event + operationId + correlationId
    R->>M: IPC çağrısı (_telemetry: { operationId, correlationId })
    alt Başarılı
        M-->>R: SQLite sonucu OK
        R->>PH: operation.completed (durationMs)
    else Hatalı
        M->>GT: captureError (stack trace + operationId + correlationId)
        R->>PH: operation.failed (durationMs, errorCode)
        R->>GT: captureError (UI context)
    end
```

### İşlem Kaynakları (`OperationSource`)
- `MANUAL` — Kullanıcı etkileşimiyle başlatılan işlemler
- `AUTOMATIC` — Arka plan / otomatik senkronizasyon
- `SCHEDULED` — Zamanlanmış görevler
- `RETRY` — Yeniden deneme akışları
- `SYSTEM` — Sistem / başlatma / kapatma işlemleri

---

## 4. Gizlilik ve Güvenlik Modeli

- **Anonim Kimlik:** Mevcut `getAnonymousDeviceId()` (rastgele UUID v4) kullanılır; kullanıcı adı, hostname, e-posta veya kurum bilgisi gönderilmez.
- **Allowlist-First Sanitizer:** `TelemetrySanitizer` yalnızca `ALLOWED_PROPERTY_KEYS` içindeki alanları dışarı geçirir.
- **Yasaklanan İçerikler:** Belge içerikleri, kurum/firma bilgileri, teklif ve tutar verileri, TCKN, IBAN, e-posta, telefon, şifre/token/API key/DSN, SQL parametreleri ve yerel kullanıcı dosya yolları (`C:\Users\[USER]\...`) otomatik olarak düşürülür veya maskelenir.
- **Route Sanitizasyonu:** Ekran yollarındaki query string (`?firma=...`) ve sayısal ID segmentleri (`/dosya/42` -> `/dosya/:id`) temizlenir.
- **Hata İzolasyonu:** PostHog veya GlitchTip erişilemez olduğunda, timeout olduğunda veya exception fırlattığında ana uygulama çalışmaya devam eder.
- **Kullanıcı Onayı (Consent):** `window.api.telemetry.setConsent({ analyticsEnabled, errorReportingEnabled })` ile çalışma zamanında açılıp kapatılabilir.

---

## 5. Dashboard ve Alarm Önerileri

### PostHog Dashboard Kartları
1. **Feature Usage:** `feature.used` event'ini `featureName` ve `appVersion` bazında kırılım.
2. **Button Interaction:** `ui.button_clicked` (`buttonId`) frekans dağılımı ve hiç tıklanmayan buton analizi.
3. **Operation Success / Failure Rate:** `operation.completed` vs `operation.failed` oranı (`operationName`, `source` kırılımı).
4. **Operation Duration (p50/p95):** `durationMs` metriği (`operationName` bazlı).
5. **User Journey & Screen Adoption:** `screen.viewed` (`screen`) funnel ve ekran bazlı aktif cihaz sayısı.
6. **Version Behavior Drift:** `release` bazında başarı/hata oranları karşılaştırması.

**Önerilen PostHog Alarmları:**
- `operation.failed` oranı herhangi bir `operationName` için 1 saatte > %5
- `operation.timeout` sayısı 15 dakikada > 10

### GlitchTip Dashboard & Alarmlar
1. **Unhandled Errors:** `handled = false` filtresi (`MAIN_UNCAUGHT_EXCEPTION`, `UNHANDLED_REJECTION`, `RENDER_PROCESS_GONE`).
2. **Critical Errors:** `level = fatal` veya `error_code` (`DB_QUERY_ERROR`, `IPC_REGISTER_ERROR`).
3. **Release Error Distribution:** `release` etiketi (`temin360-desktop@1.0.0-rc.99`) bazlı hata dağılımı.
4. **Error Frequency & Regression:** Yeni sürümde tekrar açılan (regression) veya ani artış gösteren fingerprint'ler.

**Önerilen GlitchTip Alarmları:**
- Yeni bir `fatal` hata ilk kez görüldüğünde anında bildirim
- Aynı `release` içinde 10 dakikada > 20 hata olayı

---

## 6. Kullanım Örnekleri

### Renderer — Manuel İşlem Takibi (`useOperationTracker`)
```tsx
import { useOperationTracker } from '@/services/telemetry'

function SaveButton() {
  const { runOperation } = useOperationTracker('DocumentEditor', '/dosya/:id')

  const handleSave = () =>
    runOperation(
      { operationName: 'document.save', source: 'MANUAL', emitClick: true },
      async (ctx) => {
        return window.electron.ipcRenderer.invoke('db:query', {
          sql: 'SELECT 1',
          params: [],
          _telemetry: {
            operationId: ctx.operationId,
            correlationId: ctx.correlationId,
            operationName: ctx.operationName,
            source: ctx.source
          }
        })
      }
    )

  return <button onClick={handleSave}>Kaydet</button>
}
```

### Main Process — İşlem ve Hata İzleme
```ts
import { trackMainOperation } from '../telemetry'

await trackMainOperation('workspace.backup', async (ctx) => {
  // ctx.correlationId tüm alt çağrılara taşınabilir
  return runBackup()
}, { source: 'AUTOMATIC' })
```
