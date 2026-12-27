# @temin360/direct-procurement-core

Doğrudan temin (4734 sayılı Kanun md. 22/d) ve Doğrudan Temin Tebliği (Mevzuat No: 40666) için katmanlı, nesne tabanlı çekirdek (Clean / Onion Architecture + DDD).

> **Paket durumu:** `private` ve `workspace:*` bağımlılıklarıyla yalnızca bu **monorepo içinde** kullanılır (npm üzerinden kurulmaz).

---

## 1. 5 Dakikada İlk Dosya (SQLite / Electron Gerektirmez)

```ts
import {
  DirectProcurementFile,
  Money,
  LowestTotalStrategy,
  md22dLimiti,
  denetleYuzde10Siniri,
} from '@temin360/direct-procurement-core';

// 1) Yeni dosya aç (bellek içi aggregate)
const file = DirectProcurementFile.open(1, 'Büro Malzemesi Alımı', '2026-06-15');

// 2) Kalem ve firma ekle (hazır şemadan bağımsız)
file.addItem({ id: 1, name: 'A4 Fotokopi Kağıdı', unit: 'Kutu', quantity: 10, vatRate: 20 });
file.addBidder({ id: 10, name: 'Alfa Kırtasiye' });
file.addBidder({ id: 11, name: 'Beta Kırtasiye' });

// 3) Teklifleri gir ve kazananı seç
file.enterQuote(1, 10, Money.fromTL('200'), '2026-06-16');
file.enterQuote(1, 11, Money.fromTL('180'), '2026-06-16');
const winner = file.selectWinner(new LowestTotalStrategy(), '2026-06-16');

// 4) Onay ÖNCESİ 22/d limiti ve %10 sınırını çağıran taraf denetlemelidir
const limit = md22dLimiti('2026-06-16', 'buyuksehir'); // 1.021.827,00 TL
const yuzde10 = denetleYuzde10Siniri({
  kategori: 'mal',
  odenek: Money.fromTL('10000000'),
  mevcutHarcama: Money.fromTL('900000'),
  yeniAlim: winner.total,
});
if (winner.total.compare(limit) <= 0 && yuzde10.sinirAsilmadi) {
  file.approveResult('2026-06-16');
}
```

> ⚠️ **Mevzuat ve kullanım uyarıları:**
> - **Tarih bazlı limit:** KİK limitleri takvim yılına değil, **1 Şubat – 31 Ocak** dönemine göre uygulanır (4734 md. 67). `CompliancePolicyService.checkMd22dLimit` çağrısında Ocak ayı alımlarının doğru döneme düşmesi için 4. parametre olarak **`referenceDate` (`YYYY-MM-DD`)** verin.
> - **1 Şubat 2027 sonrası:** Yeni Tebliğ rakamları `KIK_LIMIT_DONEMLERI` listesine eklenmezse `md22dLimiti` `RangeError` fırlatır; `checkMd22dLimit` ise sessizce eski limiti kullanmak yerine `KIK_LIMIT_PERIOD_NOT_FOUND` hatası döner.
> - **Onayda limit kontrolü:** `approveResult` 22/d limitine ve `%10` sınırına kendiliğinden bakmaz; onay öncesinde çağıran katman doğrulamalıdır.
> - **En az 2 teklif kuralı:** `approveResult` için en az 2 kayıtlı ve **en az bir kaleme fiyat teklifi vermiş** firma aranır (`MIN_BIDDERS = 2`).

---

## 2. Paket Kimliği ve Giriş Noktaları

| Alt yol | İçerik | Not |
|---|---|---|
| `@temin360/direct-procurement-core` | Tüm public API (`domain`, `application`, `infrastructure`, `presentation`, DI, `contracts`, `@worksuite-360/core` re-export) | Renderer'da dikkat: kök barrel `infrastructure` export eder |
| `.../contracts` | Belge alanları, rota, kaynak eşleme, antet tanımı, alım usulleri | Renderer + Main tsconfig path alias'ı tanımlı |
| `.../hooks` | 5 opsiyonel React hook'u | `react` peerDependency, `optional: true` |
| `.../text` | Türkçe metin araçları (`src/shared/text`) | — |

---

## 3. Paket Yapısı

```
src/
├── index.ts                    # Kök barrel
├── domain/                     # Saf iş mantığı (framework bağımsız)
│   ├── kik/                    # KIK limit dönemleri (1 Şubat–31 Ocak), %10 sınırı
│   ├── pricing/, rules/, services/
│   ├── file/, procurement-file/
│   └── commission/, supplier/, winner/, approval/, archive/, requirement/, calendar/
├── application/                # Use case, servis, port, kontrat, DTO, event, reaksiyon
├── infrastructure/             # SQLite/IPC adaptörleri, repository'ler, database/composeDirectProcurement.ts
├── dependency-injection/       # Container, RepositoryBinding, IPC bridge, service
├── presentation/               # hooks / mappers / view-models (opsiyonel React)
├── contracts/                  # Belge/antet/rota/alım sözleşmeleri
└── shared/text/                # ./text alt yolu
```

---

## 4. Kalıcılık (Mevcut SQLite Şemasına Uyum)

| Alan / Nesne | Tablo ve Sütun | Açıklama |
|---|---|---|
| Kalem, İstekli | `DATA_TeminKalem`, `DATA_TeminFirma` | Yalnızca okunur; ekranlar yönetir |
| Teklifler | `DATA_TeminKalemTeklif` | `birim_fiyat`, `teklif_verildi_mi` |
| Kazanan | `DATA_TeminDosyasi.firma_id` | `DATA_TeminFirma.kazandi_mi / kazanan_mi` |
| Kabul Tutanakları | `DATA_TeminDosyasi.sablon_tercihleri` → `kabulTutanaklari` | `json_set` ile diğer anahtarlara dokunulmaz |
| Sonuç Onayı | `DATA_TeminDosyasi.sablon_tercihleri` → `sonucOnayDurumu` | `{ onaylandi, tarih }` |
| Dış Kilit | `DATA_TeminDosyasi.is_locked` / `lock_reason` | Kilitliyse aggregate salt okunur |

---

## 5. Komutlar ve Testler

Depoda toplam **31** test dosyası bulunur (`src/` altında 13, `test/` altında 18). Güncel test ve typecheck sonuçları CI üzerinden takip edilmelidir.

```bash
pnpm --filter @temin360/direct-procurement-core build
pnpm --filter @temin360/direct-procurement-core typecheck
pnpm --filter @temin360/direct-procurement-core test        # Electron vitest
pnpm --filter @temin360/direct-procurement-core test:node   # Node vitest
```

---

## 6. Dokümantasyon

| Belge | İçerik |
|---|---|
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | Katmanlar, bağımlılık akışı, kompozisyon kökü, mekanizmalar |
| [`docs/USAGE-EXAMPLES.md`](docs/USAGE-EXAMPLES.md) | Public API, use-case, DI konteyner, fiyatlama, sözleşmeler ve IPC örnekleri |
