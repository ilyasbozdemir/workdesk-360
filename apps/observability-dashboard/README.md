# WorkDesk 360 Observability & Hata Takibi

Desktop uygulamaları (Electron Main + Renderer, tray / arka plan "stay" modu dahil) ve Node.js servisleri için **hem gömülü (in-app) hem merkezi IP/HTTP üzerinden** çalışabilen Sentry-tarzı hata takip, performans ve veritabanı değişiklik izleme altyapısı.

## Paketler

- `@worksuite-360/telemetry-core` — Ortak sözleşmeler, V8 stack trace parser, hata parmak izi (grouping), hassas alan maskeleme (`password`, `token`, `tckn`, `iban`, vb.).
- `@worksuite-360/telemetry-client` — `HttpEventTransport` (batching, exponential backoff retry, sınırlı offline kuyruk) ve `MultiEventSink` (hem lokale hem uzak IP'ye aynı anda yazma).
- `@worksuite-360/telemetry-node` — Node.js ve Electron Main SDK (`uncaughtException`, `unhandledRejection`, `render-process-gone`, `child-process-gone`, Renderer IPC köprüsü).
- `apps/observability-dashboard` — `node:sqlite` (Node 22.5+) kullanan sıfır dış bağımlılıklı Ingest API + canlı izleme paneli.

## Kullanım 1: Gömülü Mod (`temin360-desktop` içinde, tray/stay modu dahil)

```ts
import { app, ipcMain } from 'electron';
import path from 'node:path';
import { createTelemetryServer } from 'observability-dashboard';
import { MultiEventSink, HttpEventTransport } from '@worksuite-360/telemetry-client';
import { initTelemetry } from '@worksuite-360/telemetry-node';

// 1) Uygulamanın içinde yerel SQLite + isteğe bağlı dashboard sunucusu
const embedded = await createTelemetryServer({
  host: '127.0.0.1',
  port: 4318,
  dbPath: path.join(app.getPath('userData'), 'telemetry.sqlite'),
  apiKeys: ['local-key'],
});

// 2) Hem lokale yaz, hem istersen ağdaki merkezi sunucuya (IP) gönder
const sink = new MultiEventSink([
  embedded.store,
  ...(process.env.TELEMETRY_ENDPOINT
    ? [new HttpEventTransport({ endpoint: process.env.TELEMETRY_ENDPOINT, apiKey: process.env.TELEMETRY_API_KEY ?? 'dev-local-key' })]
    : []),
]);

const telemetry = await initTelemetry({
  projectId: 'temin360-desktop',
  release: app.getVersion(),
  sink,
});

telemetry.attachElectronHandlers(app);
telemetry.attachElectronIpc(ipcMain);
```

## Kullanım 2: Ayrı Merkezi İzleme Sunucusu (LAN / IP)

```sh
pnpm --filter observability-dashboard dev
```

Varsayılan:
- Panel: `http://<SUNUCU_IP>:4318/`
- Ingest API: `POST http://<SUNUCU_IP>:4318/api/ingest/events`
- API Key: `TELEMETRY_API_KEYS` (varsayılan `dev-local-key`)
