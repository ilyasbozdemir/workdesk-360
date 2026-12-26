# Self-Hosted PostHog & GlitchTip Kurulum Rehberi

WorkDesk 360 / TEMİN 360 gözlemlenebilirlik altyapısı tamamen **self-hosted** sunucularla çalışacak şekilde tasarlanmıştır. Kaynak koda hiçbir gerçek DSN, API anahtarı veya endpoint sabit yazılmaz.

---

## 1. Ortam Değişkenleri

Uygulama paketleme veya çalıştırma ortamında aşağıdaki değişkenleri tanımlayın:

| Değişken | Açıklama | Örnek |
|---|---|---|
| `MONITORING_ENABLED` | Monitoring aç/kapat anahtarı (`true` / `false`) | `true` |
| `MONITORING_ENVIRONMENT` | Ortam ayrımı (`development`, `staging`, `production`) | `production` |
| `MONITORING_RELEASE` | İsteğe bağlı sürüm etiketi | `temin360-desktop@1.0.0-rc.99` |
| `POSTHOG_HOST` | Self-hosted PostHog base URL | `https://posthog.kurumunuz.local` |
| `POSTHOG_PROJECT_API_KEY` | PostHog proje ingest anahtarı | `phc_***` |
| `GLITCHTIP_DSN` | GlitchTip proje DSN değeri | `https://<key>@glitchtip.kurumunuz.local/<project_id>` |

> **Güvenlik Notu:** Gerçek `POSTHOG_PROJECT_API_KEY` ve `GLITCHTIP_DSN` değerlerini `.env` dosyalarında Git'e commit etmeyin; CI/CD secret store üzerinden enjekte edin.

---

## 2. Ortam Ayrımı

- **Development:** Varsayılan olarak `MONITORING_ENABLED=false`. Yerel geliştirmede dış sunucuya veri gönderilmez.
- **Staging:** `MONITORING_ENVIRONMENT=staging` ile ayrı bir PostHog/GlitchTip projesine yönlendirilir.
- **Production:** `MONITORING_ENVIRONMENT=production` ve `MONITORING_RELEASE=temin360-desktop@<version>` ile gerçek sürüm izlemesi yapılır.

---

## 3. GlitchTip Docker Compose Örneği

```yaml
services:
  glitchtip-postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB: glitchtip
      POSTGRES_USER: glitchtip
      POSTGRES_PASSWORD: change-me
    volumes:
      - glitchtip_pgdata:/var/lib/postgresql/data

  glitchtip-redis:
    image: redis:7-alpine

  glitchtip-web:
    image: glitchtip/glitchtip:latest
    depends_on:
      - glitchtip-postgres
      - glitchtip-redis
    ports:
      - "8000:8000"
    environment:
      DATABASE_URL: postgres://glitchtip:change-me@glitchtip-postgres:5432/glitchtip
      REDIS_URL: redis://glitchtip-redis:6379/0
      SECRET_KEY: change-me-long-random-secret
      GLITCHTIP_DOMAIN: https://glitchtip.kurumunuz.local
      ENABLE_USER_REGISTRATION: "false"

volumes:
  glitchtip_pgdata:
```

Kurulum sonrasında GlitchTip arayüzünden bir **Node / Electron** projesi oluşturun ve verilen DSN değerini `GLITCHTIP_DSN` olarak ayarlayın.

---

## 4. Electron Paketleme & CI/CD

`apps/temin360-desktop/.env.example` dosyasını referans alın. Windows/macOS/Linux üretim paketlerinde:
- Uygulama açılışında Main process ortam değişkenlerini okur.
- `MONITORING_ENABLED="false"` veya değişkenler boş olduğunda uygulama tamamen normal ve sıfır ek yükle çalışmaya devam eder.
- Kapanış sırasında `shutdownMainTelemetry(1200)` çağrılarak kuyruktaki bekleyen event ve hata kayıtları güvenli ve zaman sınırlı (1.2s) şekilde boşaltılır.
