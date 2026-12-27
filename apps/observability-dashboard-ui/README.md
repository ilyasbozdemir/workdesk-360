# WorkDesk 360 Observability Dashboard UI

`sentry-style-analytics-dashboard-main.zip` arayüzünden uyarlanmış (Lovable/Supabase bağımlılıkları temizlenmiş), **Vite + React 19 + Tailwind v4 + Radix UI** tabanlı canlı izleme paneli.

## Çalıştırma

1. Arka uç toplayıcı ve REST API sunucusunu başlatın (`:4318`):

```sh
pnpm --filter observability-dashboard dev
```

2. Arayüzü başlatın (`:5179`):

```sh
pnpm --filter observability-dashboard-ui dev
```

Varsayılan olarak Vite dev proxy `/api` ve `/health` isteklerini `http://127.0.0.1:4318` adresine yönlendirir. İsterseniz **Ayarlar** ekranından veya `VITE_TELEMETRY_API_URL` ortam değişkeniyle farklı bir API adresi tanımlayabilirsiniz.
