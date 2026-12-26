# WorkDesk 360 / Temin 360 — Merge Hazırlık ve Çakışma Analizi

> **Kritik Tespit:** Açık PR'ların tamamı (`#86`, `#87`, `#88`, `#90`, `#91`, `#92`, `#93`, `#94`, `#95`, `#98`) ayrı özellik dalları gibi görünse de gerçek git tarihinde **birbirinin doğrudan atası/torunu (cumulative stack)** olan tek bir zincir oluşturmaktadır. Zincirdeki herhangi bir ara dalı Squash-Merge etmek, üstteki açık PR'larda sahte/ağır merge çakışmaları üretir.

---

## 1. Branch Bazında `main` (`a853f7bf`) Farkları ve Katmanlı Delta

| Katman (Zincirdeki Sıra) | Branch | Toplam Fark (`origin/main...branch`) | Önceki Katmana Göre Saf Delta (`A..B`) | Ana İçerik |
|---|---|---|---|---|
| Katman 1 | `fix/electron-dialog-focus-lock` (`#88`) | `15` dosya (`+489/-157`) | `15` dosya | Focus lock sonrası kalan `karar pulu = 0` ve finans menüsü ayarları |
| Katman 2 | `fix/accoting-screens` (`#87`) | `115` dosya (`+6432/-15048`) | — (`#85` sonrası `rc.22..rc.30`) | `rc.22..rc.30`, `Takip` dialogları, `ExcelStylePrintModal` portal, action menu |
| Katman 3 | `feat/temin360-tauri` (`#86`) | `178` dosya (`+14201/-15272`) | `81` dosya (`+8073/-528`) | `apps/temin360-tauri/` iskeleti + Takip/Çıktı Merkezi UI sadeleştirme |
| Katman 4 | `feat/temin360-desktop` (`#90`) | `355` dosya (`+28302/-2597`) | `265` dosya (`+18802/-2074`) | `@temin360/direct-procurement-core` ilk sürümü + `MainSqlExecutor` + Tray |
| Katman 5 | `feat/core-playground` (`#91`) | `403` dosya (`+34830/-2616`) | `131` dosya (`+6975/-466`) | `@worksuite-360/core` ayrışması + `apps/core-playground` |
| Katman 6 | `feat/direct-procurement-core` (`#92`) | `512` dosya (`+46394/-2850`) | `141` dosya (`+12216/-886`) | `domain/procurement-file`, `persistence/repositories`, `presentation/hooks`, `@dt/database` schema overrides |
| Katman 7 | `feat/playground-temin-lab` (`local: bd0ff3ed`) | `295` dosya (`+28470/-1127`) | `52` dosya (`+6338/-273`) | Stage 2–4 E2E testleri, `InProcessEventBus` yerel kopyası, `indexDdlBuilder` |
| Katman 8 | `origin/feat/template-platform-v2` (`#95`) | `401` dosya (`+31140/-1878`) | `107` dosya (`+2674/-755`) | `@temin360/template-platform`, `ProcessStepper/` modülü, `PiyasaFiyatArastirmasi.new/old` (geçici) |
| Katman 9 | `origin/feat/playground-temin-lab` (`#93`) | `421` dosya (`+33045/-1927`) | `42` dosya (`+2872/-1016`) | Geçici `.new/.old` temizliği, Stage 5–6 E2E + `rc.40` |
| Katman 10 | `feat/temin360-workflow-e2e-studio` (`#94`) | `576` dosya (`+44037/-9162`) | `191` dosya (`+11369/-7612`) | `procurement.ipc.ts` + Firma CRUD IPC (`stage8`), `rc.43–rc.45` |
| Katman 11 (**Tepe**) | `feat/change-impact` (`#98`) | `749` dosya (`+64223/-11502`) | `221` dosya (`+21742/-3896`) | `@temin360/change-impact-core`, `itemChangeGuard`, `DosyaAsamalari/` modülarizasyonu, `rc.46–rc.52` |

---

## 2. Sıcak Çakışma Dosyaları (En Çok Branch Katmanında Tekrar Değişen Dosyalar)

Birden fazla stacked katmanda (`A..B` artımlı farklarında) defalarca değiştiği doğrudan gözlenen en riskli çakışma dosyaları:

- **10 katmanda değişen:** `apps/temin360-desktop/src/renderer/src/generated-loc.json`
- **9 katmanda değişen:** `package.json`, `packages/database/package.json`, `pnpm-lock.yaml`
- **8 katmanda değişen:** `apps/temin360-desktop/package.json`, `packages/database/src/schema-manifest/apps/temin360/manifest.ts`, `manifest.yaml`, `manifests.rc.ts`, `packages/document-engine/package.json`, `packages/document-templates/package.json`
- **7 katmanda değişen:** `packages/direct-procurement-core/src/index.ts`, `reports/document-engine-benchmarks.json`
- **6 katmanda değişen:** `apps/temin360-desktop/src/renderer/src/screens/dosya/SubScreen.tsx`, `packages/database/src/tables/DATA_TeminDosyasi.ts`
- **5 katmanda değişen:** `apps/temin360-desktop/src/preload/index.ts`, `DocumentPreviewSidebar.tsx`, `sourceResolvers.ts`, `PricesSummaryDashboard.tsx`, `TeklifMatrisi.tsx`, `packages/database/schema-snapshot.json`, `packages/direct-procurement-core/package.json`, `InProcessEventBus.ts`, `InstitutionalHeaderProvider.ts`

---

## 3. Merge Sıralaması Önerisi

İki farklı strateji mümkündür, ancak **Önerilen (A Seçeneği)** çok daha temizdir:

### Önerilen Strateji (A): Tepe PR (`#98 feat/change-impact`) Üzerinden Tek Birleşim
`feat/change-impact` (`d7ce6e02`), açık olan diğer **tüm** PR'ların (`#86`, `#87`, `#88`, `#90`, `#91`, `#92`, `#93`, `#94`, `#95`) tam commit geçmişini içerdiği için:
1. **Önce** aşağıdaki *Merge Öncesi Düzeltilmesi Gerekenler* maddelerini `feat/change-impact` üzerinde kapatın (`tsc` hatası, circular deps, gereksiz prototipler konusunda karar).
2. `main` (`a853f7bf`) ile `feat/change-impact` arasında hiçbir paralel rakip commit bulunmadığından, **PR #98 (`feat/change-impact`) doğrudan merge** edilebilir.
3. Ardından PR `#86, #87, #88, #90, #91, #92, #93, #94, #95` kapatılır (çünkü tüm kodları PR #98 ile `main`'e geçmiş olur) ve eski squash-merged shadow branch'ler temizlenir.

### Alternatif Strateji (B): Alttan Yukarı Parçalı Merge (Tavsiye Edilmez — Yüksek Çakışma Maliyeti)
Eğer özellikleri ayrı PR'larla `main`'e almak istenirse, her Squash-Merge `main`'de yeni SHA oluşturacağı için üstteki tüm dalların tek tek `main` üzerine rebase edilmesi gerekir:
`#88` / `#87` -> `#86` (Tauri ayrılacaksa hariç tutulmalı) -> `#90` -> `#91` -> `#92` -> `#95` -> `#93` -> `#94` -> `#98`.
**Risk:** `generated-loc.json`, `package.json`, `pnpm-lock.yaml`, `schema-manifest/*`, `InProcessEventBus.ts` dosyalarında her adımda çakışma çözmek gerekir.

---

## 4. Merge Edilmemesi Gereken Branch'ler ve Gerekçeleri

1. **`backup/clean-document-engine` (`d13c503a`) & `clean-document-engine` (`d13c503a`):**
   - **Gerekçe:** İçinde `apps/ihale360-desktop/` klasörünü tamamen silen `cf4152a6` commit'ini barındırır (`1536` dosya, `-516.645` satır). Merge edilmesi hâlinde monorepo'dan başka uygulamaları siler.
2. **`refactor/document-engine-package` (LOCAL `21fd5b2d`):**
   - **Gerekçe:** Remote'u (`32a556d3`, PR #43) ile uyumsuz olup local uçta `1489` dosyada `-516.715` satır siler ve `apps/belge360-desktop` kalıntısı taşır.
3. **`feat/playground-temin-lab` (LOCAL `bd0ff3ed`):**
   - **Gerekçe:** Aynı isimli remote daldan (`4b74b35c`, PR #93) `31` commit geridedir.
4. **Eski Squash-Merged Gölge Branch'ler (`feat/dosyalar-faturalar-scope-and-table`, `feat/harcama-talimati-route-and-mutemet`, `fix/audit-remediation-rc18`, `feat/temin360-refactor`, `feat/document-engine-architecture-cleanup`, `refactor/preview-data-to-package`, `feature/route-data-bridge-decouple`, `fix/workspace-launch-allowlist`, `feat/document-engine-example-pr`, `fix/temin360-schema-followup`, `fix/temin360-schema-integrity`, `chore/module-branches-ruleset`, `release/v1.0.0-rc.19`, `release/temin360-v1.0.0-rc.21`, `fix/temin-selector-center-and-zindex`, `fix/clean-template-titles-and-teslim-alan`, `fix/kunye-header-and-footer-cleanup`, `fix/finance-karar-pulu-and-subscreen`, `chore/update-benchmarks-and-stats`):**
   - **Gerekçe:** İçerikleri squash-merge ile zaten `main`'e aktarılmıştır. Tekrar merge etmeye çalışmak geri kalmış `rc.14..rc.21` dosyalarıyla conflict ve regresyon yaratır.
5. **Kullanıcı Onayı Olmadan Tek Başına Merge Edilmemesi Gereken Deneysel İçerikler (`feat/change-impact` içinde taşınanlar):**
   - `apps/temin360-tauri/` (`feat/temin360-tauri`) ve `packages/template-platform/` (`feat/template-platform-v2`) şu an `feat/change-impact` ağacının parçası durumundadır; `main`'e geçmeden önce ana repo'da kalıp kalmayacakları kararlaştırılmalıdır.

---

## 5. Merge Sonrası Kaybolabilecek veya Çakışabilecek Değişiklikler

- **Squash-Merge Sonrası Üzerine Commit Eklenmiş Dallar:**
  - `fix/accoting-screens`: PR #85 `220170a8` ile merge edildikten sonra üstüne `c0dd3829`'a kadar (`rc.22..rc.30`) commit atılmış ve PR #87 açılmıştır.
  - `feat/temin360-desktop`: PR #89 `a853f7bf` ile merge edildikten sonra üstüne `a4b49a08`'e kadar (`MainSqlExecutor`, `Tray` refactor, `ITeminPreferencesStore`) commit atılmış ve PR #90 açılmıştır.
  - `fix/electron-dialog-focus-lock`: PR #78 `fb52082b` sonrası ek commitler için PR #88 açılmıştır.
  - **Önlem:** Bu 3 eski dal doğrudan kapatılırsa **sadece eski local/PR uçlarından bakıldığında kayıp olurdu**, ancak `feat/change-impact` (`d7ce6e02`) üçünü de atası olarak kapsadığı için **PR #98 merge edildiğinde hiçbiri kaybolmaz**. Tersi durumda (PR #87/#88/#90 görmezden gelinip sadece silinirse) `rc.22..rc.30` ve `MainSqlExecutor` çalışmaları kaybedilir.
