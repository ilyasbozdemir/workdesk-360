# PROJECT_CONTEXT.md — WorkDesk 360 / TEMİN 360 Sözleşme ve Sözlük

> **Kullanım Kuralı:** Her yeni sohbette ilk okunacak referans dosyasıdır. Kullanıcı bir terim söylediğinde önce **Sözlük** bölümüne bak; yoksa tahmin yürütme, kullanıcıya sor ve sözlüğe ekle.

---

## 1. PROJE ÖZETİ

**WorkDesk 360**, kamu kurum ve kuruluşları için 4734 sayılı KİK Madde 22 (Doğrudan Temin), hakediş, personel, arşiv ve dinamik süreç yönetimini çevrimdışı öncelikli (offline-first) masaüstü uygulamalarıyla dijitalleştiren bir monorepo ekosistemidir. Ana üretim ürünü **TEMİN 360** (`apps/temin360-desktop`, sürüm `1.0.0-rc.97`) masaüstü uygulamasıdır.

- **Tür:** pnpm Workspaces Monorepo (Masaüstü uygulamaları + web/portal + ortak çekirdek paketler)
- **Teknolojiler:** TypeScript, Electron (`electron-vite`, `electron-builder`), React, Tailwind CSS, TanStack (`Router`, `Query`, `Table`, `Form`), TipTap, Monaco Editor, SQLite (`better-sqlite3`, Kysely), Puppeteer (PDF), Handlebars (`template-platform`), Vitest, Playwright, Node >=22.5, pnpm >=9.

---

## 2. KLASÖR YAPISI

```text
workdesk-360/
├── apps/
│   ├── temin360-desktop/       # Ana ürün: TEMİN 360 Electron masaüstü uygulaması (4734 md. 22)
│   ├── personel360-desktop/    # PERSONEL 360 masaüstü uygulaması (personel, izin, görevlendirme)
│   ├── flowdesk-desktop/       # FLOWDESK 360 dinamik süreç, görev ve iş akışı uygulaması
│   ├── disk-analiz-360-desktop/# Disk Analiz 360 masaüstü uygulaması
│   ├── app-archive/            # Arşiv 360 sanal klasör ve belge yönetim uygulaması
│   ├── app-workspace/          # Workspace 360 merkezi çalışma alanı ve uygulama kataloğu
│   ├── app-web/                # Merkezi API Gateway, bulut senkronizasyon portalı (Prisma)
│   ├── app-landing/            # Ürün tanıtım web sitesi
│   ├── core-playground/        # Çekirdek paketler için test/deney oyun alanı
│   ├── temin360-tauri/         # Rust/Tauri kabuk iskeleti (BELİRSİZ: bana sor — devam mı, arşiv mi?)
│   └── templates/              # package.json yok (BELİRSİZ: bana sor — aktif rolü ne?)
├── packages/
│   ├── database/               # @dt/database — SQLite tabloları, migration ve şema manifestleri
│   ├── document-engine/        # @worksuite-360/document-engine — Genel belge çözümleme/render motoru
│   ├── document-templates/     # @temin360/document-templates — 30+ resmi React evrak şablonu & mapping
│   ├── template-platform/      # @temin360/template-platform — Handlebars tabanlı yeni şablon motoru (ihtiyac-listesi)
│   ├── pdf-generator/          # @temin360/pdf-generator — Puppeteer tabanlı A4 PDF/A derleyici
│   ├── direct-procurement-core/# @temin360/direct-procurement-core — Doğrudan temin domain/app/infra çekirdeği
│   ├── change-impact-core/     # @temin360/change-impact-core — Kalem değişiklik etki analizi & risk politikası
│   ├── core/                   # @worksuite-360/core — Ortak tipler, event bus, persistence, DB tabanı
│   ├── ecosystem-contracts/    # @worksuite-360/contracts — Uygulama manifestleri, süreç/form sözleşmeleri
│   ├── workflow-engine/        # @workdesk-360/workflow-engine — Süreç, kural ve görev motoru
│   └── export/                 # @worksuite-360/export — Modüler dışa aktarım (PDF, ODT, ODS, CSV, JSON)
├── docs/                       # Mimari kararlar, DATA_LINEAGE.yaml, mevzuat (40666) ve analiz raporları
├── scripts/                    # Şema doğrulama, manifest senkronizasyonu, benchmark ve analiz araçları
├── tests/                      # Kök seviye entegrasyon/ekosistem testleri
├── .agents/skills/             # AI ajan skill yönergeleri (özellikle db-migration-and-rc)
├── workdocs/ & yedek/          # BELİRSİZ: bana sor — aktif çalışma dokümanı / arşiv amaçları
```

---

## 3. SÖZLÜK

### A. Belge & Şablon Motoru
- **DocumentEngine**: Belgeleri yükleyen, `smartMerge` ile koruyan ve HTML derleyen tek merkezi motor. Dosya: `packages/document-engine/src/DocumentEngine.ts`.
- **TemplateRegistry**: Tüm şablonların kaydedildiği tek merkezi şablon defteri. Dosya: `packages/document-engine/src/TemplateRegistry.ts`.
- **DocumentRenderer**: Çözümlenmiş belge verisini React şablonu olarak çizen bileşen. Dosya: `packages/document-engine/src/DocumentRenderer.tsx`.
- **smartMerge / smartMergeDocumentData**: Taze DB verisiyle kullanıcının manuel düzenlemelerini (snapshot) ezmeden birleştiren algoritma. Dosya: `packages/document-engine/src/mergers/smartMerge.ts`.
- **TemplateResolver / DefaultDocumentResolver**: `data.mapping.ts` tanımlarını okuyup SQL verisini şablona çözen genel resolver'lar. Dosyalar: `packages/document-templates/src/resolver/TemplateResolver.ts`, `packages/document-templates/src/engine/resolvers/DefaultDocumentResolver.ts`.
- **InstitutionalHeaderProvider**: Resmî Yazışma Yönetmeliği anteti, T.C., harcama birimi ve evrak sayısı otoritesi. Dosya: `packages/document-templates/src/header/InstitutionalHeaderProvider.ts`.
- **Resmi Şablonlar (`document-templates`)**: 32 adet React şablon klasörü (`ihtiyac-listesi`, `luzum-muzekkeresi`, `piyasa-fiyat-arastirma-tutanagi`, `yaklasik-maliyet-cetveli`, `dogrudan-temin-onay-belgesi`, `muayene-kabul-tutanagi`, `kik048`–`kik051` vb.). Dizin: `packages/document-templates/src/templates/`.
- **template-platform (HBS Motoru)**: Handlebars tabanlı yeni şablon motoru ve form/document designer; şu an yalnızca `ihtiyac-listesi` şablonunu içerir. Dosya: `packages/template-platform/src/templates/ihtiyac-listesi/index.ts`.
- **Rota (Route) Motoru**: Belge imza/onay akış ve rota çözümleme mantığı. Dizin: `packages/document-engine/src/route/`.

### B. Önizleme, Editör ve Çıktı UI (`apps/temin360-desktop`)
- **GlobalDocumentPreviewHost**: Uygulama genelinde belge önizleme modalını/host'unu yöneten tek merkez. Dosya: `apps/temin360-desktop/src/renderer/src/components/layout/GlobalDocumentPreviewHost/index.tsx`.
- **DocumentPreviewModalV3**: Ana belge önizleme modalı; veriyi `loadDocumentPreviewData` üzerinden `DocumentEngine` ile yükler. Dosyalar: `apps/temin360-desktop/src/renderer/src/screens/dosya/components/DocumentPreviewModalV3/index.tsx`, `.../hooks/helpers/previewDataLoader.ts`.
- **DocumentEditor**: Ribbon araç çubuklu, kenar çubuklu ve resmi sayfa kenar boşluklu belge düzenleyici (V3 loader + HBS IPC bağlı). Dosya: `apps/temin360-desktop/src/renderer/src/screens/dosya/components/DocumentEditor/index.tsx`.
- **DocumentPreviewModalV3Sandbox / V4Sandbox / V5Sandbox**: Geçici test amaçlı sandbox önizleme modalları (test sonrası temizlenecek işaretli). Dizinler: `apps/temin360-desktop/src/renderer/src/screens/dosya/components/DocumentPreviewModalV3Sandbox/`, `.../DocumentPreviewModalV4Sandbox/`, `.../DocumentPreviewModalV5Sandbox/`.
- **Belge Önizleme Ekranı (InlineView / BalloonView)**: Tam ekran/satır içi ve balon görünümlü belge önizleme ekranı. Dosyalar: `apps/temin360-desktop/src/renderer/src/screens/belge-onizleme/index.screen.tsx`, `.../views/InlineView.tsx`, `.../views/BalloonView.tsx`.
- **Çıktı Merkezi (`CiktiMerkezi`)**: Dosyaya ait tüm belgelerin toplu listelenmesi, önizlenmesi ve tek tıkla yazdırılması. Dosya: `apps/temin360-desktop/src/renderer/src/screens/dosya/CiktiMerkezi.screen.tsx`.
- **Tek Tık Yazdır**: Seçili belge paketini toplu yazdırma/PDF alma akışı. Dizin: `apps/temin360-desktop/src/renderer/src/screens/dosya/components/tek-tik-yazdir/`.

### C. Veritabanı, Şema ve Dosya Formatları (`packages/database`)
- **`.temin` / `.dtm` Dosyası**: TEMİN 360 çalışma dosyası (SQLite tabanlı tekil proje/kurum veritabanı).
- **TANIM_* Tabloları**: Ana tanım tabloları (`TANIM_Kurum`, `TANIM_Birim`, `TANIM_Personel`, `TANIM_Firma`, `TANIM_Kalem`, `TANIM_Komisyon`, `TANIM_AlimTuru`, `TANIM_Sablon`, `TANIM_KikLimitDonemleri`, `TANIM_ButceKod`, `TANIM_TasinirKod`, `TANIM_OkasKod`, `TANIM_Poz` vb.). Dizin: `packages/database/src/tables/`.
- **DATA_* Tabloları**: İşlem tabloları (`DATA_TeminDosyasi`, `DATA_TeminKalem`, `DATA_TeminFirma`, `DATA_TeminKalemTeklif`, `DATA_TeminBelge`, `DATA_TeminBelgeSnapshot`, `DATA_TeminBelgeRevizyon`, `DATA_TeminKomisyon`, `DATA_TIF`, `DATA_AmbarStok`, `DATA_IhtiyacRaporu`, `DATA_KutuphaneBelge` vb.). Dizin: `packages/database/src/tables/`.
- **DATA_TeminBelgeSnapshot**: Kullanıcının belge üzerinde elle yaptığı düzenlemelerin saklandığı snapshot tablosu. Dosya: `packages/database/src/tables/DATA_TeminBelgeSnapshot.ts`.
- **Şema Manifesti (`1.0.0-beta.current.yaml`)**: Aktif şema değişikliklerinin toplandığı kaynak manifest; RC sırasında `versions/rc/rc.N.ts` olarak dondurulur. Dosya: `packages/database/src/schema-manifest/1.0.0-beta.current.yaml`.
- **DATA_LINEAGE.yaml**: Tüm SQLite tabloları, mapping ve veri çözümleme zinciri merkezi dizini. Dosya: `docs/DATA_LINEAGE.yaml`.

### D. İş Mantığı, Ekranlar, Store ve IPC
- **Alım Türü (`detectAlimTuru`)**: Mal, Hizmet, Danışmanlık, Yapım İşleri ayrımı (40666 Tebliği gereği belge ve sütun varyantlarını belirler). Örnek kullanım: `packages/document-templates/src/templates/ihtiyac-listesi/IhtiyacListesi.template.tsx`.
- **Change Impact / `itemChangeGuard.ts`**: İhtiyaç kalemi değiştiğinde etkilenen belgeleri tespit edip uyaran mekanizma. Yeni çekirdek: `packages/change-impact-core/src/`, aktif UI koruması: `apps/temin360-desktop/src/renderer/src/screens/dosya/sub-screens/components/MalzemeListesi/utils/itemChangeGuard.ts`.
- **Dosya Ekranı (`dosya`)**: Doğrudan temin dosyasının aşamaları (`HazirlikVeIhtiyac`, `PiyasaFiyatArastirmasi`, `SiparisVeSozlesme`, `KabulVeOdeme`, `KlasorVeKapaklar`), istekli firmalar ve süreç asistanı. Dizin: `apps/temin360-desktop/src/renderer/src/screens/dosya/`.
- **Diğer Ana Ekranlar**: `dashboard`, `dosyalar`, `denetim-masasi` (merkezi denetim), `hakedis`, `ambar`, `bkmybs-mali-yonetim`, `devlet-ihale-2886`, `ebys`, `islak-imza`, `firmalar`, `personel`, `komisyonlar`, `kurum`, `birimler`, `malzemeler`, `sablonlar`, `rota-yonetimi`, `ayarlar`, `kurulum`, `raporlar`. Dizin: `apps/temin360-desktop/src/renderer/src/screens/`.
- **Renderer Store'ları**: `globalDocumentPreviewStore.ts`, `workspaceStore.ts`, `workspaceContextStore.ts`, `tabStore.ts`, `settingsStore.ts`, `syncStore.ts`, `printQueueStore.ts`, `moduleStore.ts`. Dizin: `apps/temin360-desktop/src/renderer/src/store/`.
- **IPC Köprüleri**: Electron main↔renderer kanalları (`db.ipc.ts`, `document.ipc.ts`, `template.ipc.ts`, `templatePlatform.ipc.ts`, `procurement.ipc.ts`, `ai.ipc.ts`, `kutuphane.ipc.ts`, `workspace.ipc.ts`, `updater.ipc.ts` vb.). Dizin: `apps/temin360-desktop/src/main/ipc/`.
- **PDF / DOCX Servisleri**: Ana süreçte belge çıktı üretimi. Dosyalar: `apps/temin360-desktop/src/main/pdfService.ts`, `apps/temin360-desktop/src/main/docxService.ts`, `packages/pdf-generator/`.

---

## 4. ÖNEMLİ DOSYALAR

| Dosya | Rolü / Neden Önemli |
| :--- | :--- |
| `package.json` & `pnpm-workspace.yaml` | Monorepo scriptleri (`dev:temin`, `check:schema`, `release:rc`, `verify:all`) ve workspace tanımı |
| `AGENTS.md` | 9 kesin mimari kural (Document Engine, snapshot, antet, 40666 Tebliği) |
| `apps/temin360-desktop/src/main/index.ts` | Electron ana süreç (Main) giriş noktası |
| `apps/temin360-desktop/src/preload/index.ts` | Preload köprüsü (`window.api` / IPC expose) |
| `apps/temin360-desktop/src/renderer/src/main.tsx` & `App.tsx` | Renderer React giriş noktaları |
| `apps/temin360-desktop/src/renderer/src/routes/index.ts` | TanStack Router rota ağacı (sık değişir) |
| `apps/temin360-desktop/electron.vite.config.ts` | Electron Vite derleme/alias yapılandırması |
| `apps/temin360-desktop/scripts/release.js` | RC ve sürüm otomasyonu (versiyon, manifest dondurma, git tag) |
| `packages/database/src/index.ts` | `initializeDatabase()` ve migration zinciri (şema değişikliğinde mutlaka güncellenir) |
| `packages/database/src/schema-manifest/1.0.0-beta.current.yaml` | Aktif şema manifesti (şema değişikliğinde zorunlu) |
| `docs/DATA_LINEAGE.yaml` | Tablo-mapping-şablon veri akış haritası |
| `docs/architecture/DOGRUDAN_TEMIN_TEBLIGI_40666.md` | 4734 md. 22 ve 40666 Tebliği iş akışı kuralları |

---

## 5. KURALLAR VE SÖZLEŞMELER

1. **Şablona SQL yazma; ayrı SQL resolver sınıfı açma:** React şablonları (`*.template.tsx`) saf görünümdür. Veri eşleme yalnızca `data.mapping.ts` + `TemplateResolver` / `DefaultDocumentResolver` üzerinden yapılır.
2. **Split-Brain yasak:** `DocumentEngine` ve `TemplateRegistry` dışında paralel resolver/registry açma.
3. **UI'dan doğrudan SQL yok:** `DocumentPreviewModalV3` ve UI hook'ları doğrudan SQLite sorgulamaz; `loadDocumentPreviewData` → `DocumentEngine.loadOrCreateDocument()` kullanır.
4. **Snapshot ve `smartMerge` atlanamaz:** Kullanıcının `DATA_TeminBelgeSnapshot` düzenlemeleri taze DB verisiyle asla ezilmez.
5. **Antet tek otorite:** Kurum anteti/evrak sayısı yalnızca `InstitutionalHeaderProvider` ile üretilir; yerel string birleştirme yapma.
6. **PDF yalnızca motor çıktısından:** PDF üretimi `DocumentEngine.compileHtml()` + `@temin360/pdf-generator` ile yapılır; ekrandaki geçici DOM'dan üretilmez.
7. **40666 Tebliği & Rol İzolasyonu:** Teslim Tesellüm yalnızca **Mal Alımı**ndadır (Hizmet'te Kabul Tutanağı + Puantaj; Yapım'da KİK048–051). Teslim alan tek ambar/taşınır görevlisidir (5 kişilik komisyon değildir). Harcama Yetkilisi, Gerçekleştirme Görevlisi ve komisyon rolleri birbirinin yerine otomatik kopyalanamaz.
8. **Veritabanı şema ve hayalet sütun yasağı (`.agents/skills/db-migration-and-rc/SKILL.md`):**
   - Sütun/tablo eklerken: (a) `tables/*.ts`, (b) `initializeDatabase()` migration + `CURRENT_SCHEMA_VERSION`, (c) `1.0.0-beta.current.yaml` birlikte güncellenir.
   - Numaralı RC manifesti (`rc.98.ts`) elle oluşturulmaz; `release.js` otomatik dondurur.
   - Fiziksel şemada olmayan sütun adı (`aciklama` yerine `isin_aciklamasi` olayı gibi) asla mapping/sorguda bırakılmaz.
   - Şema değişikliği sonrası `pnpm --filter @dt/database build` ve `pnpm check:schema` zorunludur.
9. **Kod stili ve isimlendirme:** Tablo dosyaları `TANIM_*` / `DATA_*` / `LOG_*` önekiyle; ekranlar `*.screen.tsx`, `*.hooks.ts`, `*.utils.ts`; şablon klasörleri kebab-case (`ihtiyac-listesi/`). Prettier + ESLint + strict TypeScript (`typecheck:node` & `typecheck:web`).

---

## 6. BİLİNEN DURUM

- **Aktif Dal:** `fix/production-document-pipeline-c` (son RC: `v1.0.0-rc.97`).
- **Son Çalışmalar:** `DocumentEditor`'a ribbon araç çubuğu, V3 loader, kenar çubuğu ve resmi sayfa kenar boşlukları eklendi; false autosave dirty döngüsü düzeltildi; `template-platform` IPC köprüsü bağlandı ve HBS render şimdilik yalnızca `ihtiyac-listesi` ile sınırlandırıldı; `DenetimMasasiScreen` ve `InlineView` eklendi.
- **Bilinen Teknik Borçlar (`docs/git-open-architecture-decisions.md`):**
  - `@temin360/direct-procurement-core` içinde çift domain modeli (`DirectProcurementFile` vs `ProcurementFile`), 3 paralel SQLite repository ve `InProcessEventBus` çakışması (`TS2345` riski) + 2 presentation circular dependency.
  - `@temin360/change-impact-core` henüz masaüstüne bağlanmadı; UI'da `itemChangeGuard.ts` ve core'da `FileReactionManager` paralel duruyor.
  - `DocumentPreviewModalV3Sandbox`, `DocumentPreviewModalV4Sandbox` ve `DocumentPreviewModalV5Sandbox` geçici test modalları temizlenmeyi bekliyor.
- **Açık Sorular (`BELİRSİZ: bana sor`):**
  - `packages/template-platform` (Handlebars) uzun vadede `@temin360/document-templates` (React) yerine mi geçecek, yoksa hibrit/deneysel mi kalacak?
  - `apps/temin360-tauri` devam edecek mi, arşivlenecek mi?
  - **Planlanan (`ihale360-desktop`):** İhale süreçleri EKAP üzerinde yönetildiği için `ihale360-desktop` EKAP'a yardımcı bir araç/uzantı olarak konumlandırılacak. Paket şimdilik kurulmayacak; **Doğrudan Temin (`temin360-desktop`) v1** tamamlandıktan sonra Doğrudan Temin'den türetilip güncellenerek oluşturulacak. (`package.json`'daki geçersiz `*:ihale` scriptleri temizlendi.)
  - `apps/templates/`, `workdocs/` ve `yedek/` klasörlerinin aktif rolü nedir?
  - `fix/production-document-pipeline-c` dalında şu an sıradaki hedef nedir?
