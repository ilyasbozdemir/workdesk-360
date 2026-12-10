# WorkDesk 360 / Temin 360 — Kronolojik Gelişim Zaman Çizelgesi

> **Amaç:** Commit mesajlarının ötesinde diff içeriklerini esas alarak paketlerin doğuşunu, uygulamaya entegrasyonunu, mimari kırılmaları, birbirine bağımlı branch yığınını ve üzerine yazılan/konsolide edilen çalışmaları kronolojik olarak belgelemek.

---

## Faz 1 — Çekirdek Veri, Şablon ve İlk Doküman Motoru (Temmuz – Ekim 2026)

- **`2026-06-29` (`33019378`) & `2026-07-18` (`5818dd2e`):** Repository tarihindeki tek `revert:` başlıkları yapılandırma çıktı klasörü ve erken `beta.58 -> beta.57` sürüm geri almasıyla sınırlıdır.
- **`2026-07-18` (`39cd7266`) — `@dt/database` doğuşu:** [packages/database](file:///d:/Github/ilyas-bozdemir/workdesk-360/packages/database/package.json) tablo tanımları ve manifest sürümleri oluşturuldu.
- **`2026-07-19` (`1190fde5`) — `@temin360/document-templates` ve `@temin360/pdf-generator`:** Belge şablon sistemi ve PDF üreticisinin ilk sürümü oluşturuldu.
- **`2026-10-02` – `2026-10-11` (PR #22–#27, `refactor/split-large-files` & `refactor/modularization`):** Büyük monolitik ekranlar modüllere bölündü (`7dcc3645`).
- **`2026-10-05` (`ce6bc119`) — `@temin360/domain` doğuşu:** [packages/domain](file:///d:/Github/ilyas-bozdemir/workdesk-360/packages/domain/package.json) paketi `decimal.js` tabanlı para aritmetiği ve KİK Md. 22/d limit mantığı ile açıldı (`2026-11-01` `e9d2cb26` içinde KDV/satır/teklif hesaplama yardımcıları eklendi; bu pakete **2026-11-01 sonrası başka kod eklenmedi**).
- **`2026-10-31` (`21fd5b2d`, `cd2fd593` PR #43) — `@worksuite-360/document-engine` ayrışması:** Masaüstü renderer içindeki `document-engine/` klasörü bağımsız monorepo paketine taşındı ([packages/document-engine](file:///d:/Github/ilyas-bozdemir/workdesk-360/packages/document-engine/package.json)). *Not:* Local `refactor/document-engine-package` (`21fd5b2d`) ve `backup/clean-document-engine` (`d13c503a`) dalları `apps/ihale360-desktop`'ı (`~516k` satır) silen eski denemeyi tuttuğundan PR #43 (`cd2fd593`) yalnızca paket ayırma diff'iyle squash edildi.

---

## Faz 2 — Contracts, Workflow Engine ve Resmî Yazışma Anteti (Kasım Başları – 17 Kasım 2026)

- **`2026-11-06` (`0c7e9e7e`) — `@temin360/contracts` (`packages/contracts`):** Şablon ve rota sözleşmeleri ayrı pakete çıkarıldı (`64560f17` PR #49'da tamamlandı).
- **`2026-11-08` (`43cb574f` -> `64560f17` PR #49) — `@workdesk-360/workflow-engine`:** [packages/workflow-engine](file:///d:/Github/ilyas-bozdemir/workdesk-360/packages/workflow-engine/package.json) oluşturuldu ve `apps/temin360-desktop` main process'te `workflowService.ts` üzerinden bağlandı; [electron.vite.config.ts](file:///d:/Github/ilyas-bozdemir/workdesk-360/apps/temin360-desktop/electron.vite.config.ts) main/preload exclude listesine eklendi (`bb60ed1e`).
- **`2026-11-08` (`a6ebf3bf` PR #50) — `routeDataBridge` ayrıştırması:** Şablon rota kontratları dekleratif hâle getirildi (`v1.0.0-rc.14`).
- **`2026-11-08` – `2026-11-09` (PR #53–#66):** Kurumsal antet (`HeaderDefinition`, `InstitutionalHeaderProvider`), DETSİS evrak sayısı, birim–personel hiyerarşisi ve `TANIM_Personel.birim_id` şema bütünlüğü sağlandı (`rc.15`, `rc.16`).
- **`2026-11-10` (`5fc6c302`) – `2026-11-13` (PR #69–#70):** `previewData` helper'ları masaüstü modalından [packages/document-templates](file:///d:/Github/ilyas-bozdemir/workdesk-360/packages/document-templates/package.json) içine taşındı (`feat/temin360-refactor`, `feat/document-engine-architecture-cleanup`).
- **`2026-11-14` (`4bc7314b` PR #74):** Tebliğ No 40666 kuralları [AGENTS.md](file:///d:/Github/ilyas-bozdemir/workdesk-360/AGENTS.md) ve [DOGRUDAN_TEMIN_TEBLIGI_40666.md](file:///d:/Github/ilyas-bozdemir/workdesk-360/docs/architecture/DOGRUDAN_TEMIN_TEBLIGI_40666.md) belgeleriyle mimari kural hâline getirildi.
- **`2026-11-16` (`1d5304cc` PR #78 MERGED + `PR #88 OPEN`):** Electron native `alert/confirm` focus kilitlenmesi `OverlayManager` + `AlertDialog` ile çözüldü (`fix/electron-dialog-focus-lock`).
- **`2026-11-17` – `2026-11-18` (PR #79, #80, #82, #83, #84, #85):** Karar pulu varsayılanı `0` yapıldı, BKMYBS finans/muhasebe ekranları (`fix/accoting-screens`), `rc.19`, `rc.20`, `rc.21` ve PR #85 (`220170a8`) main'e merged oldu. Ancak sonrasında `fix/accoting-screens` dalında `rc.22..rc.30` (`c0dd3829`) geliştirilmeye devam edilip **PR #87 OPEN** açıldı.

---

## Faz 3 — Tauri İskeleti, Direct Procurement Core ve @worksuite-360/core (20 – 25 Kasım 2026)

Bu tarihten itibaren **`main` (`a853f7bf`, 22 Kasım) güncellenmeyi durdurdu** ve bütün geliştirme birbirinin üzerine binen stacked branch'lerde gerçekleşti:

1. **`2026-11-20` (`feat/temin360-tauri`, `d6f8dd95`, PR #86 OPEN):** `fix/accoting-screens` (`c0dd3829`) üzerine çıkılarak `apps/temin360-tauri/` (Rust/Cargo + Vite Tauri kabuğu) başlatıldı ve Takip/Çıktı Merkezi UI güncellemeleri yapıldı (`81` dosya delta). Ancak masaüstü iş mantığı Electron IPC üzerinden devam etti; Tauri uygulaması üretim entegrasyonuna bağlanmadı.
2. **`2026-11-21` (`bd977bb1`) — `@temin360/direct-procurement-core` doğuşu (`feat/temin360-desktop`):**
   - Doğrudan temin (4734 Md. 22/d) domain aggregate'i (`DirectProcurementFile`, `QuoteMatrix`, `AcceptanceRecord`, `DeductionCalculator`) ilk kez oluşturuldu.
   - `c6ab6089` (`2026-11-21 19:36`) commit'inde ilk geçici ad olan **`temin-direct`** paket/klasör yapısı **`direct-procurement-core`** olarak konsolide edildi.
   - `3e9da571`: `better-sqlite3` monorepo genelinde v11 -> **v12.10.0** yükseltilip uyumsuz v11 lockfile'dan temizlendi.
   - `a92b9928`: Süreç aşamaları (`ProcurementStages`, `StageTransitionRules`) çekirdek pakete taşındı.
   - `a853f7bf` (`2026-11-22 08:06`, PR #89): `feat/temin360-desktop` buraya kadar **main'e squash-merge edildi**; fakat dal silinmedi ve üstüne commitler atılmaya devam edilerek **PR #90 OPEN** bırakıldı.
3. **`2026-11-22` (`0f91745c`, `5468b4ed`, `14f13bfb` PR #91 OPEN) — `@worksuite-360/core` ve `apps/core-playground`:**
   - [packages/core](file:///d:/Github/ilyas-bozdemir/workdesk-360/packages/core/package.json) genel amaçlı altyapı paketi (`Result`, `AppError`, `AggregateRoot`, `InProcessEventBus`, `SQLiteRepositoryBase`, `PrismaRepositoryBase`, `trCollator`) olarak `@temin360/direct-procurement-core` içinden ayrıştırıldı ve Next.js tabanlı `apps/core-playground` açıldı.
   - **`3e79f8c9` (`2026-11-22 14:29`):** Electron `better-sqlite3` ABI uyuşmazlığı ve Node-only modüllerin renderer'dan izole edilmesi üzerine ilk düzeltme yapıldı.
4. **`2026-11-22 17:37` (`5a5c1cd5`) — `feat/direct-procurement-core` (`59638ca9`, PR #92 OPEN):**
   - `@temin360/direct-procurement-core` içine yeni katmanlı yapı (`domain/procurement-file/`, `domain/commission/`, `application/services/`, `infrastructure/persistence/repositories/`, `presentation/hooks/`, `presentation/mappers/`, `presentation/view-models/`) eklendi.
   - **Kritik Yan Etki:** Önceki `domain/file/` ve `infrastructure/database/` dosyaları kaldırılmadan yanında paralel olarak bırakıldı; ayrıca root `infrastructure/` dizininde de eski `SqliteFileRepository.ts`, `composeDirectProcurement.ts` kopyaları kaldı.
5. **`2026-11-23` – `2026-11-25` (`feat/playground-temin-lab` & `origin/feat/template-platform-v2`):**
   - `feat/playground-temin-lab` (local `bd0ff3ed`, `15` commit): `LogicalTypes`, `@dt/database` `schema/adapter/` + `schema-sync.ts`, Stage 2–4 E2E testleri eklendi.
   - **`2026-11-24` (`1be096b7`, `origin/feat/template-platform-v2`, PR #95 OPEN):** `bd0ff3ed` üzerine çıkılarak `packages/template-platform` (Handlebars + Document Designer + Form Builder prototipi) eklendi. Bu sırada `PiyasaFiyatArastirmasi.new.tsx` ve `PiyasaFiyatArastirmasi.old.tsx` geçici dosyaları yaratıldı.
   - **`2026-11-25` (`4b74b35c`, `origin/feat/playground-temin-lab`, PR #93 OPEN):** `feat/template-platform-v2` ucu (`1be096b7`) bu dala geri alındı, geçici `PiyasaFiyatArastirmasi.new.tsx` / `.old.tsx` silinip konsolide edildi (`D ...new.tsx`, `D ...old.tsx`) ve Stage 5/6 tam yaşam döngüsü doğrulama testleri (`v1.0.0-rc.40`) tamamlandı. *Not:* Local `feat/playground-temin-lab` (`bd0ff3ed`) güncellenmediği için remote'un 31 commit gerisinde kaldı.

---

## Faz 4 — Workflow E2E Studio, Firm CRUD IPC, Change Impact Core ve Stage Refaktörleri (25 Kasım – 5 Aralık 2026)

1. **`2026-11-25` – `2026-12-02` (`feat/temin360-workflow-e2e-studio`, `5e9c73f3`, PR #94 OPEN):**
   - `4b74b35c` üzerine `+39` commit (`191` dosya) ile eklendi:
     - ProcessStepper Portal / `useStepGuards` TanStack Query optimizasyonu (`rc.43`).
     - İhtiyaç Listesi & Malzeme Arama modalı (`MalzemeDosyalariPopover`, `rc.44`–`rc.45`).
     - **`2026-12-02` (`668da88a`, `5f301264`, `fce64558`):** Electron Main Composition Root, `procurement.ipc.ts` + preload whitelist, `DossierFirmService` + `SqliteDossierFirmRepository` ve masaüstü `useIstekliFirmalarLogic.ts` gerçek IPC entegrasyonu (`stage8-firm-crud-persistence.spec.ts`) tamamlandı.
2. **`2026-12-02` – `2026-12-05` (`feat/change-impact`, `d7ce6e02`, PR #98 OPEN — `HEAD`):**
   - `5e9c73f3` üzerine `+23` commit (`221` dosya):
     - `0846cccc`, `5cddb332`, `359ffd6c` (`rc.46`): `apps/temin360-desktop` içine `itemChangeGuard.ts` + dinamik belge durum çubuğu (`Stage 1 / 1.5`) eklendi.
     - `5a5073e9` (`rc.47`): Komisyon çözümleme motor, önizleme modalı ve rota yönetiminde birleştirildi.
     - **`2026-12-03` (`46b8b543`, `f4602f70`, `58649d96`) — `@temin360/change-impact-core` doğuşu:** Sıfır runtime bağımlılıklı, saf Clean Architecture tabanlı `DependencyGraph`, `ImpactAnalyzer`, `RiskPolicy`, `ChangeImpactGateway` ve 5 adet mimari/birim test suiti (`Stage 2`) yazıldı.
     - `68459f17`, `aedc3df9`, `4a8c550f`, `db658b0d`, `aebc4bbe` (`rc.48`–`rc.51`): 4 adımlı Süreç Haritası modalı (`DosyaSurecHaritasiModal`), 2. aşama UX iyileştirmeleri ve `PiyasaFiyatArastirmasi` refaktörü.
     - **`2026-12-05` (`2f2ab873` & `d7ce6e02`, `rc.52`):** `DosyaAsamalari` altındaki tüm 5 aşama (`HazirlikVeIhtiyac`, `PiyasaFiyatArastirmasi`, `SiparisVeSozlesme`, `KabulVeOdeme`, `KlasorVeKapaklar`) klasör/hook modüler yapısına geçirildi; saf iş kuralları (`DossierPricingEvaluator`, `ProcurementStageContext`, `ArchiveChecklistRules`) `@temin360/direct-procurement-core`'a taşındı ve `v1.0.0-rc.52` tag/release alındı.

---

## Geri Alınan, Konsolide Edilen veya Üzerine Yazılan Başlıca Değişiklikler Özeti

- **`temin-direct` -> `direct-procurement-core` (`c6ab6089`):** Erken paket adı ve iskeleti üzerine yazılarak yeniden adlandırıldı.
- **`apps/ihale360-desktop` silinmesi (`cf4152a6` / `21fd5b2d`):** Yerel `refactor/document-engine-package` ve `backup/clean-document-engine` dallarında yapılmış `516k` satırlık büyük silme işlemi `main`'e squash-merge edilmedi; `origin/refactor/document-engine-package` (`32a556d3` / PR #43) ile temiz diff seçildi.
- **`PiyasaFiyatArastirmasi.new.tsx` & `.old.tsx` (`1be096b7` -> `4b74b35c` -> `2f2ab873`):** `feat/template-platform-v2`'de geçici dual-file denemesi yapıldı -> `feat/playground-temin-lab` içinde silinip tek dosyada birleştirildi (`D ...new.tsx`, `D ...old.tsx`) -> `feat/change-impact` (`2f2ab873`) içinde klasör tabanlı `PiyasaFiyatArastirmasi/` modülüne dönüştürüldü.
- **Tasarım Aşamasında Kalan Paralel Yapılar:** `apps/temin360-tauri` (`feat/temin360-tauri`), `packages/template-platform` (`feat/template-platform-v2`) ve `packages/change-impact-core` (`feat/change-impact`) henüz `apps/temin360-desktop` üretim akışına bağlanmamış paket/uygulama katmanlarıdır.
