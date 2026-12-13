# WorkDesk 360 / Temin 360 — Açık Mimari, Ürün ve Teknik Borç Kararları

Bu belge, repository üzerinde hiçbir branch merge edilmeden önce kullanıcı ve ChatGPT değerlendirmesiyle netleştirilmesi gereken açık kararları 3 grupta toplar.

---

## A. Mimari Kararlar

### A1. `@temin360/direct-procurement-core` İçindeki 3 Paralel Persistence ve 2 Domain Modelinin Tekleştirilmesi
- **Mevcut durum:** [packages/direct-procurement-core](file:///d:/Github/ilyas-bozdemir/workdesk-360/packages/direct-procurement-core/package.json) içinde iki farklı domain ağacı (`src/domain/file/DirectProcurementFile.ts` AggregateRoot vs `src/domain/procurement-file/ProcurementFile.ts`) ve üç paralel kalıcılık katmanı (`src/infrastructure/SqliteFileRepository.ts`, `src/infrastructure/database/SqliteFileRepository.ts`, `src/infrastructure/persistence/repositories/SqliteProcurementFileRepository.ts`) yan yana yaşamaktadır. Ayrıca `infrastructure/index.ts` `./database/*` ihraç ederken `infrastructure/composeDirectProcurement.ts` kök kopyayı ve yerel `InProcessEventBus`'ı kullanır -> bu da **`tsc --noEmit` kırılmasına (`TS2345`)** yol açmaktadır.
- **İlgili branch ve commit SHA:** `feat/direct-procurement-core` (`59638ca9`), `feat/playground-temin-lab` (`4b74b35c`), `feat/change-impact` (`d7ce6e02`). İlk kuruluş: `bd977bb1`, `5a5c1cd5`.
- **Etkilenen dosyalar:** `packages/direct-procurement-core/src/domain/file/*`, `packages/direct-procurement-core/src/domain/procurement-file/*`, `packages/direct-procurement-core/src/infrastructure/**/*`, [composeDirectProcurement.ts](file:///d:/Github/ilyas-bozdemir/workdesk-360/packages/direct-procurement-core/src/infrastructure/composeDirectProcurement.ts#L6-L40).
- **Alternatifler:**
  1. `domain/file` (AggregateRoot) ile `domain/procurement-file` tek modelde birleştirilir; yalnızca `infrastructure/persistence/repositories/` + `@worksuite-360/core` SQL sözleşmeleri tutulup eski kök `infrastructure/` ve `infrastructure/database/` kopyaları kaldırılır.
  2. Mevcut `SqliteFileRepository` (Aggregate tabanlı) `core` motoru olarak bırakılır, `persistence/repositories/*` sadece ince CRUD adaptörü olarak daraltılır ve eski kök `infrastructure/*.ts` kopyaları silinir.
- **Öneri:** **Alternatif 1 (veya geçişte kademeli olarak Alternatif 2):** İlk aşamada çift kopya olan `src/infrastructure/*.ts` acilen silinip `InProcessEventBus` yalnızca `@worksuite-360/core`'dan import edilerek `tsc --noEmit` düzeltilmeli; ardından `ProcurementFile` vs `DirectProcurementFile` tek kanonik domain modeline indirilmelidir.
- **Yanlış karar riski:** Yeni ekranlar `persistence/repositories` kullanırken eski use-case/reaksiyonlar `SqliteFileRepository` üzerinde farklı JSON/kolon kuralları yazarak sessiz veri tutarsızlığı oluşturabilir (`158+/61-` satır drift şimdiden mevcut).

### A2. Değişiklik Etkisi ve Otomatik Bayatlatma Otoritesinin Tekleştirilmesi (`change-impact-core` vs `itemChangeGuard.ts` vs `FileReactionManager`)
- **Mevcut durum:** `@temin360/change-impact-core` (`36/36` test, `tsc` temiz) Stage 2 izolasyon testi gereği masaüstüne bağlı değildir. Bu sırada `apps/temin360-desktop` içinde [itemChangeGuard.ts](file:///d:/Github/ilyas-bozdemir/workdesk-360/apps/temin360-desktop/src/renderer/src/screens/dosya/sub-screens/components/MalzemeListesi/utils/itemChangeGuard.ts) aktif çalışmakta, `@temin360/direct-procurement-core` içinde de [FileReactionManager.ts](file:///d:/Github/ilyas-bozdemir/workdesk-360/packages/direct-procurement-core/src/application/reactions/FileReactionManager.ts) belge durumunu `"beklemede"`ye çekmektedir.
- **İlgili branch ve commit SHA:** `feat/change-impact` (`5cddb332`, `46b8b543`, `f4602f70`, `58649d96`, `d7ce6e02`).
- **Etkilenen dosyalar:** `packages/change-impact-core/src/**/*`, `itemChangeGuard.ts`, `FileReactionManager.ts`, `useMalzemeListesi.ts`, `DocumentPreviewModalV3` snapshot akışı.
- **Alternatifler:**
  1. Stage 3 olarak `itemChangeGuard.ts` içindeki hardcoded `TEMPLATE_META_MAP` kaldırılıp `@temin360/change-impact-core`'a adaptör ile bağlanır; `FileReactionManager` olay üreticisi/aboneliğine dönüştürülür.
  2. `change-impact-core` şimdilik merge edilir ama entegrasyonu bir sonraki ayrı PR'da yapılır.
- **Öneri:** **Alternatif 2 + net roadmap (Stage 3 PR):** PR #98 ile paketi temiz ve testli hâlde `main`'e aldıktan sonra, ayrı bir Stage 3 PR'ında masaüstü `itemChangeGuard.ts` ve `FileReactionManager` bu çekirdeğe bağlanmalıdır.
- **Yanlış karar riski:** İki bağımsız etki/invalidasyon grafiği (UI'da `itemChangeGuard.ts`, core'da `TEMIN360_DEFAULT_CALCULATIONS`) birbirinden habersiz güncellenir ve kullanıcıya yanlış belge uyarısı gösterilir veya onaylı belge sessizce bayatlatılır.

### A3. `@temin360/direct-procurement-core` Root Barrel'ının Renderer / Node Ayrımı
- **Mevcut durum:** [packages/direct-procurement-core/src/index.ts](file:///d:/Github/ilyas-bozdemir/workdesk-360/packages/direct-procurement-core/src/index.ts#L18-L78) hem `@worksuite-360/core` (Node `TeminPackage.ts` & `BetterSqliteExecutor`) hem `./infrastructure` (`Sqlite*`) modüllerini root'tan dışa aktarır. `feat/change-impact` (`2f2ab873`) ile tüm `DosyaAsamalari/` ekran hook'ları da bu paketten saf fonksiyon import etmeye başlamıştır.
- **İlgili branch ve commit SHA:** `feat/temin360-desktop` (`a4b49a08`), `feat/playground-temin-lab` (`3e79f8c9`, `ae6eecaa`), `feat/change-impact` (`2f2ab873`, `d7ce6e02`).
- **Etkilenen dosyalar:** `packages/direct-procurement-core/package.json`, `packages/direct-procurement-core/src/index.ts`, `packages/core/src/index.ts`, `apps/temin360-desktop/electron.vite.config.ts`.
- **Alternatifler:**
  1. Alt giriş noktaları (`./domain`, `./client`, `./hooks`, `./node`) açılıp Electron Renderer'ın yalnızca Node-bağımsız entry'lerden import etmesi zorunlu kılınır.
  2. Mevcut tek root barrel bırakılır, Vite externalize kurallarıyla bastırılır.
- **Öneri:** **Alternatif 1.** Electron + `vite-plugin-bytecode` / Rollup üretim paketinde Node/native modül sızıntısı ve runtime crash riskini kökten engeller.
- **Yanlış karar riski:** Renderer bundle'ında `node:fs` / `better-sqlite3` çağrısı patlar veya `electron-vite` bytecode release build fail eder.

### A4. Şablon Motoru Stratejisi: `@temin360/template-platform` vs `@worksuite-360/document-engine`
- **Mevcut durum:** Üretim uygulaması [AGENTS.md](file:///d:/Github/ilyas-bozdemir/workdesk-360/AGENTS.md) Kural 1–8 ile `@worksuite-360/document-engine` + `@temin360/document-templates` (React + `data.mapping.ts` + `InstitutionalHeaderProvider`) kullanırken, `feat/template-platform-v2` (`1be096b7`) içinde Handlebars tabanlı yeni `packages/template-platform` eklenmiştir ve bu paket `feat/change-impact` yığınının içine dahil olmuştur.
- **İlgili branch ve commit SHA:** `origin/feat/template-platform-v2` (`1be096b7`, PR #95 OPEN), `feat/change-impact` (`d7ce6e02`).
- **Etkilenen dosyalar:** `packages/template-platform/**/*`, `packages/document-engine/**/*`, `packages/document-templates/**/*`, [AGENTS.md](file:///d:/Github/ilyas-bozdemir/workdesk-360/AGENTS.md).
- **Alternatifler:**
  1. `packages/template-platform` ayrı Ar-Ge dalında tutulur (PR #98 öncesi çıkarılır veya eksperimental olarak işaretlenir).
  2. FormBuilder/Designer yetenekleri `@worksuite-360/document-engine` içine uyarlanır, Handlebars katmanı kapatılır.
- **Öneri:** **Alternatif 1 veya 2 netleştirilmeli:** Şablon başına iki rakip render motoru (`React TS` vs `Handlebars`) yaşatılmamalıdır.
- **Yanlış karar riski:** `AGENTS.md`'deki 3. mimari kural ("Split-Brain Antipattern") ihlal edilir; bakım maliyeti iki katına çıkar.

### A5. `apps/temin360-tauri` Masaüstü Kabuğunun Konumu
- **Mevcut durum:** `feat/temin360-tauri` (`d6f8dd95`, PR #86) ile açılan Rust/Tauri kabuğu `apps/temin360-tauri/` içinde yalnızca şablon iskelet hâlindedir; bütün yeni özellikler (SQLite IPC, PDF, `direct-procurement-core` composition root) Electron (`apps/temin360-desktop`) tarafında ilerlemektedir.
- **İlgili branch ve commit SHA:** `feat/temin360-tauri` (`8cfcf4cd`..`d6f8dd95`), `feat/change-impact` (`d7ce6e02`).
- **Etkilenen dosyalar:** `apps/temin360-tauri/**/*`, workspace `pnpm-workspace.yaml`.
- **Alternatifler:** Tauri çalışması arşivlenip/ayrılıp Electron'a odaklanmak vs Tauri için net bir göç yol haritası tanımlamak.
- **Öneri:** Aktif olarak sürdürülmeyecekse `main`'e ölü Cargo bağımlılığı taşımamak adına ayrı bir arşiv/deney dalına çekilmelidir.
- **Yanlış karar riski:** Çift masaüstü hedefi algısı CI/release bakımını ve bağımlılık audit'ini gereksiz ağırlaştırır.

### A6. `@temin360/domain` ile `@temin360/direct-procurement-core` ve `@worksuite-360/core` Arasındaki Sınır
- **Mevcut durum:** `@temin360/domain` (`11` dosya, `21/21` test) `2026-11-01`'den beri geliştirilmemiş ancak `direct-procurement-core` hâlâ buradan import yapmakta ve aynı zamanda kendi `domain/money.ts`, `domain/numeric.ts` dosyalarını da barındırmaktadır.
- **İlgili branch ve commit SHA:** `e9d2cb26`, `bd977bb1`, `d7ce6e02`.
- **Alternatifler:** Ya tüm saf 4734 hesaplamaları `@temin360/domain`'de toplanır ya da `@temin360/domain` tamamen `@temin360/direct-procurement-core` içine yutulup emekli edilir.
- **Öneri:** Saf para/KİK limit matematiği gereksiz bir ara paket tutmak yerine `@temin360/direct-procurement-core/domain` altında birleştirilebilir veya `@temin360/domain` katmanı netleştirilmelidir.
- **Yanlış karar riski:** Yuvarlama/KDV kuralları iki farklı pakette sapabilir.

---

## B. Ürün ve Uygulama Davranışı Kararları

### B1. Değişiklik Etki Koruması (Change Impact Guard) Müdahale Politikası
- **Mevcut durum:** [itemChangeGuard.ts](file:///d:/Github/ilyas-bozdemir/workdesk-360/apps/temin360-desktop/src/renderer/src/screens/dosya/sub-screens/components/MalzemeListesi/utils/itemChangeGuard.ts) kalem değişikliğinde kullanıcıya etki uyarısı ve bayatlama gösterir; `change-impact-core` ise `RiskPolicy` + `ProposalStore` (öneri/onay akışı) ve iyimser eşzamanlılık (`optimistic concurrency`) getirir.
- **İlgili branch ve commit SHA:** `feat/change-impact` (`5cddb332`, `359ffd6c`, `58649d96`).
- **Etkilenen dosyalar:** `itemChangeGuard.ts`, `packages/change-impact-core/src/domain/policies/risk-policy.ts`, `packages/change-impact-core/src/application/gateways/change-impact-gateway.ts`.
- **Alternatifler:** (1) Onaylanmış/ıslak imzalı (`DATA_TeminBelgeSnapshot`) belgelerde sert blokaj + revizyon/onay modalı zorunluluğu, (2) Yumuşak uyarı + tek tıkla belgeleri "beklemede (stale)" durumuna alıp değişikliğe izin verme.
- **Öneri:** İhale/Doğrudan Temin mevzuatı (40666 Tebliği) gereği, ıslak imzalanmış/tamamlanmış belgeler (`tamamlandi` / `is_locked = 1`) için kullanıcıdan açık onay ve gerekçe isteyen **Alternatif 1 (Proposal + Confirm)** tercih edilmelidir.
- **Yanlış karar riski:** Kalem miktarı/KDV'si değiştiği hâlde daha önce basılmış *Yaklaşık Maliyet* veya *Onay Belgesi* PDF'inin veri tabanıyla uyumsuz kalması (mali denetim / Sayıştay riski).

### B2. `v1.0.0-rc.22 .. rc.52` Sürümlerinin `main` İle Resmi Sürüm Eşitlemesi
- **Mevcut durum:** `origin/main` hâlâ ~`rc.29` (`a853f7bf`) seviyesindeyken feature dalları üzerinden `v1.0.0-rc.30`..`v1.0.0-rc.52` tag ve RC release'leri (`packages/database/src/schema-manifest/versions/rc/rc.52.ts` dahil) yayınlanmıştır.
- **İlgili branch ve commit SHA:** `fix/accoting-screens` (`c0dd3829`, `rc.30`), `feat/change-impact` (`d7ce6e02`, `rc.52`).
- **Etkilenen dosyalar:** `package.json`, `apps/temin360-desktop/package.json`, `packages/database/src/schema-manifest/**/*`, `.github/workflows/release*.yml`.
- **Alternatifler:** Bundan sonraki tüm RC release'lerin yalnızca `main` veya korunmuş `release/*` dalından alınması vs feature dalı release pratiğinin sürmesi.
- **Öneri:** PR #98 merge edildikten sonra release script'inin `main` branch kuralını zorunlu kılması.
- **Yanlış karar riski:** Farklı branch'lerdeki veritabanı şema versiyonlarının (`rc.40` vs `rc.52`) sahadaki `.dtm` çalışma dosyalarında geriye dönük migration hatası vermesi.

---

## C. Teknik Borç ve Refactor Kararları

### C1. `@temin360/direct-procurement-core` `tsc --noEmit` Kırılması ve `InProcessEventBus` Tekrarı
- **Mevcut durum:** `packages/direct-procurement-core/tsconfig.json --noEmit` komutu `TS2345` hatası vermektedir ([composeDirectProcurement.ts](file:///d:/Github/ilyas-bozdemir/workdesk-360/packages/direct-procurement-core/src/infrastructure/composeDirectProcurement.ts#L40)).
- **İlgili branch ve commit SHA:** `feat/playground-temin-lab` (`bd0ff3ed`) -> `feat/change-impact` (`d7ce6e02`).
- **Etkilenen dosyalar:** `packages/direct-procurement-core/src/application/events/InProcessEventBus.ts`, `packages/core/src/application/events/InProcessEventBus.ts`, `composeDirectProcurement.ts`.
- **Alternatifler:** Yerel `InProcessEventBus.ts` ve eski kök `src/infrastructure/*.ts` kopyaları silinir; her yer `@worksuite-360/core`'u kullanır.
- **Öneri:** Merge öncesi mutlaka düzeltilmelidir (küçük ama kritik düzeltme).
- **Yanlış karar riski:** `pnpm build` / monorepo `typecheck` CI adımları `main`'de başarısız olur.

### C2. `direct-procurement-core` Presentation Katmanındaki Circular Dependency'ler (`cyclesDpc`)
- **Mevcut durum:** `ProcurementFileListMapper.ts <-> ProcurementFileListViewModel.ts` ve `ProcurementFileDetailMapper.ts <-> ProcurementFileDetailViewModel.ts` karşılıklı import içerir.
- **İlgili branch ve commit SHA:** `feat/direct-procurement-core` (`5a5c1cd5`, `59638ca9`), `feat/change-impact` (`d7ce6e02`).
- **Alternatifler:** ViewModel tipleri `view-models/` altında sade tutulur, format/dönüşüm yalnızca `mappers/` yönünde tek yönlü bağımlılık kurar.
- **Öneri:** Tek yönlü bağımlılık (`mappers -> view-models`) sağlanarak 2 döngü kırılmalıdır.
- **Yanlış karar riski:** ESM bundler (`electron-vite` / Next.js SSR) çalışma zamanında `undefined` export / TDZ hatası üretebilir.

### C3. Masaüstü `dossierPriceSyncService.ts` ve `winnerSyncService.ts` Mantığının Tamamıyla Core'a Taşınması
- **Mevcut durum:** `2f2ab873` ile aşama bağlamı, arşiv kontrolü ve teklif değerlendirme saf fonksiyonları core'a alındı; ancak kalem bazlı fiyat senkronizasyonu (`dossierPriceSyncService.ts`, `winnerSyncService.ts`) ve `useDocumentPreviewData` hâlâ imperatif SQLite/renderer servisleri olarak durmaktadır.
- **İlgili branch ve commit SHA:** `feat/change-impact` (`2f2ab873`, `d7ce6e02`).
- **Etkilenen dosyalar:** `apps/temin360-desktop/src/renderer/src/services/dossier/dossierPriceSyncService.ts`, `winnerSyncService.ts`, `packages/direct-procurement-core/src/domain/pricing/`.
- **Alternatifler:** Bu servisler de `direct-procurement-core` use-case + IPC komutlarına (`Main` tarafında atomik transaction) taşınır vs mevcut hibrit yapı korunur.
- **Öneri:** `DossierFirmService` (`fce64558`) modelini takip ederek fiyat ve kazanan senkronizasyonunun da IPC + `UnitOfWork` transaction içine taşınması.
- **Yanlış karar riski:** Teklif girişi veya kazanan seçimi sırasında yarış durumu / yarı yazılmış tutarlar (`teklif_toplami` ile `DATA_TeminKalemTeklif` uyumsuzluğu) oluşabilir.

### C4. Hayalet/Ölü Branch ve Yığın (Stack) Temizliği
- **Mevcut durum:** Repo'da 26 local, 29 remote branch ve 10 açık PR birikmiştir; 20'ye yakın squash-merged branch hâlâ durmaktadır, ayrıca `apps/core-playground` / `better-sqlite3` Node 22 ABI 127 vs Electron ABI 140 farkı standart Node Vitest koşumlarını kırmaktadır (`17` SQLite testi Node 22'de fails, Electron'da `100/100` pass).
- **İlgili branch ve commit SHA:** `backup/clean-document-engine` (`d13c503a`), `clean-document-engine` (`d13c503a`), local `refactor/document-engine-package` (`21fd5b2d`), local `feat/playground-temin-lab` (`bd0ff3ed`).
- **Öneri:** PR #98 (`feat/change-impact`) sonuçlandırıldıktan sonra tüm squash-merged shadow branch'ler, `backup/clean-document-engine`, `clean-document-engine` ve uyumsuz local dallar kontrollü biçimde temizlenmeli; `direct-procurement-core` birim testleri SQLite gerektiriyorsa `test:node` için in-memory `node:sqlite` / mock ayrımı yapılmalıdır.
- **Yanlış karar riski:** Geliştirici veya ajan yanlışlıkla `-516k` satır silen `clean-document-engine` ya da 31 commit gerideki local `feat/playground-temin-lab` üzerinden çalışıp emeği ezecektir.
