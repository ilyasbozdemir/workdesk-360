# TEMİN 360 — Change Impact Core: Aşama 2 Teslim Raporu

> **Paket:** `@temin360/change-impact-core` (`packages/change-impact-core`)
> **Dal:** `feat/change-impact`
> **Kapsam:** Yalnızca Aşama 2 (bağımsız saf TypeScript çekirdek paket, birim testleri ve mimari sınır testleri). Mevcut masaüstü uygulamasına, Electron/IPC katmanına, `@temin360/direct-procurement-core` paketine, veritabanı şemalarına veya migration dosyalarına dokunulmamıştır.

---

## Modül Commit Kayıtları

| Sıra | Commit Hash | Başlık | Kapsam |
| :---: | --- | --- | --- |
| 1 | `46b8b543` | `feat(change-impact-core): add domain models, dependency graph and registry` | Paket kurulumu, domain modelleri, sütun eşleme, revizyon parmak izi, çok adımlı `DependencyGraph` ve `DependencyRegistry` |
| 2 | `f4602f70` | `feat(change-impact-core): add deterministic impact analyzer, declarative risk guard and domain events` | `ImpactAnalyzer`, deklaratif `RiskPolicyEvaluator`, `InMemoryDomainEventBus` ve Analyzer/Guard birim testleri |
| 3 | `58649d96` | `feat(change-impact-core): add ports, proposal store, gateway with optimistic concurrency and architecture tests` | Application portları, `InMemoryProposalStore`, `Propose`/`Apply`/`Reject` use-case'leri, `ChangeImpactGateway` ve mimari sınır testleri |

---

## 1. Oluşturulan Dosyalar

```text
packages/change-impact-core/
  package.json
  tsconfig.json
  tsconfig.build.json
  vitest.config.ts
  src/
    index.ts
    domain/
      models/
        types.ts
        column-mapping.ts
        revision.ts
        dependency-graph.ts
        index.ts
      registry/
        dependency-registry.ts
        temin360-default-registry.ts
        index.ts
      policies/
        risk-policy.ts
        index.ts
      events/
        domain-events.ts
        index.ts
      analyzer/
        impact-analyzer.ts
        index.ts
    application/
      ports/
        ports.ts
        index.ts
      use-cases/
        propose-changes.use-case.ts
        apply-proposal.use-case.ts
        reject-proposal.use-case.ts
        index.ts
      gateways/
        change-impact-gateway.ts
        index.ts
    infrastructure/
      proposal-store/
        in-memory-proposal-store.ts
        index.ts
  tests/
    unit/
      dependency-graph-and-registry.test.ts
      analyzer.test.ts
      guard-policy.test.ts
      gateway.test.ts
    architecture/
      package-boundaries.test.ts
```

---

## 2. Domain Model Açıklaması

`src/domain/models/` altında tanımlanan saf TypeScript kavramları:

- **`Item` & `ItemField`:** İhtiyaç kalemi varlığı ve izlenen 10 kanonik alan (`kalem_adi`, `aciklama`, `miktar`, `birim`, `kdv`, `tasinir_kodu`, `okas`, `poz_kodu`, `sira`, `gorsel`).
- **`ColumnBinding` (`column-mapping.ts`):** Fiziksel SQLite sütunlarını kanonik alanlara eşler (`poz_tanimi → aciklama`, `olcu_birimi → birim`, `kdv_orani → kdv`, `okas_kodu → okas`, `poz_no → poz_kodu`, `sira_no → sira`, `gorsel_url / gorseller → gorsel`). Aşama 1.5'te yazma yolu ve şablon bağımlılığı olmadığı doğrulanan 12 sütun (`barkod_id`, `poz_yili`, `personel_sayisi`, `sure` vb.) kasıtlı olarak `null` döner ve yanlış pozitif etki üretmez.
- **`ItemChange`, `ChangeKind`, `ChangeSource`:** Tekil güncelleme (`update`), sıralama (`reorder`), silme (`delete`) ve yeni ekleme (`create`) ayrıştırılmış birleşim tipleri (discriminated union) ve `diffItemStates` yardımcısı. Kaynak etiketi (`single-edit`, `excel-grid`, `excel-import`, `catalog-sync`, `ihtiyac-link`, `external-import` vb.) politika katmanına taşınır.
- **`DossierStage` & `GuardLevel`:** Dosya yaşam döngüsü aşamaları (`draft`, `documents-generated`, `approved`, `accepted-stock-posted`) ve koruma seviyeleri (`free`, `warn`, `locked`).
- **`Severity`:** Deterministik öncelik sırasıyla `blocked (5) > invalid (4) > unknown (3) > check (2) > info (1)`.
- **`BelgeRef` & `DocumentLifecycleStatus`:** Belgenin mevcut durumu (`missing`, `draft`, `generated`, `stale`, `signed`, `completed`) ve imzalı/korumalı belge kontrolü (`isProtectedDocumentStatus`).
- **`Irreversible`:** Geri alınamaz veya kilit gerektiren işlemler (`stock-posted`, `tif-approved`, `acceptance-approved`, `payment-completed`, `result-approved`) ve `siraNo` eşleşme kırılganlığı bayrağı (`usesSequenceMatching`).
- **`ImpactEntry` & `ImpactReport`:** Etkilenen her belge ve hesaplama için tetikleyen alanlar, tam bağımlılık zinciri (`chains`), yeniden hesaplama hedefleri (`recalc`), doğrulama kanıtı (`verification: verified | contract-gap | schema-gap | unverified`), önerilen aksiyon (`recommendedAction`) ve özet metrikler.

---

## 3. Dependency Graph Yaklaşımı

Aşama 1.5 ADR-1 kararına uygun olarak düz tablo eşlemesi yerine **çok adımlı yönlü bağımlılık grafiği (`DependencyGraph`)** kuruldu:

1. **Dört düğüm tipi (`DependencyNode`):**
   - `source-field`: Örn. `DATA_TeminKalem.miktar`
   - `calculation`: Örn. `bid-total` (*Teklif Toplamı*), `estimated-cost` (*Yaklaşık Maliyet*)
   - `derived-field`: Örn. `DATA_TeminFirma.teklif_toplami`, `DATA_TeminDosyasi.yaklasik_maliyet` (`aliases: ['odenek_tutari']` ile gizli sütun yönlendirmesi dahil)
   - `document`: Örn. `harcama-talimati`, `dogrudan-temin-onay-belgesi`, `ihtiyac-listesi`
2. **Kenar ve Zincir Çıkarımı (`DependencyEdge` & `DependencyChain`):**
   - `traceImpactsForTrigger(field, changeKind)` metodu döngü korumalı (cycle-safe) yürüyüşle hem tek adımlı `direct` kenarları hem de çok adımlı `derived` zincirleri keşfeder.
   - Örnek otomatik zincir:
     `DATA_TeminKalem.miktar → Teklif Toplamı → Firma Teklif Toplamı (DATA_TeminFirma.teklif_toplami) → Yaklaşık Maliyet → Yaklaşık Maliyet (DATA_TeminDosyasi.yaklasik_maliyet) → Harcama Talimatı`
3. **Bağımsız Sözleşme (`DependencyRegistry` & `DependencyRegistryProvider`):**
   - Çekirdek paket hiçbir `data.mapping.ts` veya React şablon dosyasını import etmez.
   - Aşama 1.5 kanıtlarıyla doğrulanmış varsayılan veri seti (`createTemin360DefaultRegistry()`) saf veri olarak sunulur ve dışarıdan adaptörle özelleştirilebilir.
   - Doğrulanmış kalem-bağımsız şablonlar (`butce-sorgusu`, `muayene-kabul-komisyonu`, `piyasa-fiyat-arastirma-gorevlendirmesi` vb.) `independent: true` olarak işaretlenerek yanlış pozitif üretmez; buna karşın sicilde hiç bulunmayan aktif şablonlar temkinli kural gereği **`unknown`** olarak raporlanır.

---

## 4. Analyzer Çalışma Prensibi

`ImpactAnalyzer.analyze(input)` tamamen durumsuz (stateless) ve deterministiktir:

1. Gelen tekil veya toplu `ItemChange[]` listesinden `(field, changeKind, itemId)` aktivasyonlarını çıkarır (`create` ve `delete` yapısal değişiklikleri ilgili kalem alanlarını tetikler; görsel alanı yalnızca görsel verisi mevcutsa tetiklenir).
2. Aktif belgeleri `registry.normalizeKey` ile eşleştirir; sicilde tanımlı olmayan aktif belgeler için doğrudan `severity: 'unknown'` ve `recommendedAction: 'inspect-unknown-template'` kaydı üretir.
3. `DependencyGraph` üzerinde tüm aktif yolları tarayarak etkilenen `calculation` ve `document` düğümlerini tekilleştirilmiş kovalarda (`bucket`) toplar.
4. Bağlamsal şiddet yükseltmelerini uygular:
   - TİF / stok hareketi varken `tasinir_kodu` değişimi → `invalid` (ve Guard üzerinden `blocked`).
   - `siraNo` eşleşmeli kabul kaydı varken `sira` değişimi → `invalid` / `blocked`.
5. `RiskPolicyEvaluator` sonucuna göre `guardLevel === 'locked'` ise esaslı etkileri `blocked` seviyesine yükseltir.
6. Tüm girdileri `(SEVERITY_RANK DESC, targetKind, id ASC)` sırasıyla dizerek aynı mantıksal girdi kümesi için girdi dizisi sırasından bağımsız birebir aynı `ImpactReport` çıktısını üretir.

---

## 5. Guard ve Risk Politikaları

`RiskPolicyEvaluator` sabit kodlanmış `if/else` dallanmaları yerine **deklaratif `RiskPolicyRule[]` tablosu** (`DEFAULT_TEMIN360_RISK_POLICY`) çalıştırır ve eşleşen kurallar arasından en sıkı `GuardLevel` (`locked > warn > free`) değerini seçer:

- **`draft`:** Üretilmiş belge ve geri alınamaz işlem yokken tüm kalem düzenlemeleri `free`.
- **`documents-generated`:** Esaslı alan değişiklikleri ve kalem ekleme/silme `warn`; kabul kaydı yokken saf sıralama (`reorder`) veya görsel güncellemesi `free`.
- **`approved`:** Korunan finansal/kimlik alanları (`miktar`, `birim`, `kdv`, `kalem_adi`, `tasinir_kodu`) ile `create`/`delete` işlemleri `locked`; kabul tutanağı yokken saf sıralama veya açıklama/görsel düzenlemeleri kilitlenmez, `warn` olarak değerlendirilir.
- **`accepted-stock-posted` & `Irreversible`:** Stok, TİF, kabul, ödeme veya sonuç onayı bulunduğunda esaslı değişiklikler ve yapısal ekleme/silmeler `locked`; `siraNo` eşleşmeli kabul tutanağı varken sıralama (`sira`) da `R03_ACCEPTANCE_SEQUENCE_REORDER_LOCK` kuralıyla `locked` olur.
- Kurum veya test senaryoları `new ImpactAnalyzer(customPolicy)` / `new ChangeImpactGateway({ riskPolicy })` ile kural tablosunu dışarıdan değiştirebilir.

---

## 6. Gateway ve Revision Kontrolü

`ChangeImpactGateway` (`propose`, `apply`, `reject`) Aşama 1.5 ADR-5 kararına uygun olarak **içerik özeti tabanlı iyimser eşzamanlılık (optimistic concurrency)** uygular:

- **İçerik Parmak İzi (`computeDossierRevisionState`):** SQLite `updated_at` tetikleyicilerine veya bellek içi TTL süresine güvenmez; dosyanın aşaması, kalemlerin tüm kanonik alanları, belge durumları ve geri alınamaz işlem kayıtları üzerinden deterministik 64-bit FNV-1a özeti (`rev_<16hex>`) ve kalem bazlı `itemRevisions` sözlüğü üretir.
- **`propose`:** Portlar üzerinden yalnızca okuma yapar, hiçbir veri yazmaz; `ChangeProposal` nesnesini `ProposalStore`'a kaydeder ve `impact:analyzed` yayınlar.
- **`apply`:**
  1. Önerinin varlığını, `pending` durumunu, opsiyonel TTL süresini ve çağıranın `expectedRevision` parametresini doğrular.
  2. `UnitOfWork.runInTransaction` **içinde** güncel kalem/belge/aşama durumunu yeniden okuyup parmak izini tekrar hesaplar; `propose` anından beri tek bir kalem bile değişmişse hiçbir yazma yapmadan `STALE_PROPOSAL` döner.
  3. Güncel durum üzerinde `GuardLevel` kontrolünü tekrarlar (`locked` → `GUARD_LOCKED`; onaysız `warn` → `CONFIRMATION_REQUIRED`).
- **`reject`:** Hiçbir veritabanı yazması yapmadan öneriyi `rejected` durumuna çeker ve `impact:rejected` yayınlar.

---

## 7. UnitOfWork Davranışı ve Korumalı Belgeler

- Kalem değişikliklerinin uygulanması (`itemRepo.applyChanges`) ile etkilenen belgelerin bayat (`stale`) işaretlenmesi (`docStatusRepo.markStale`) **aynı `TransactionContext` (`UnitOfWork.runInTransaction`)** içinde yürütülür.
- **İmzalı / Tamamlanmış Belge Koruması:** Durumu `signed` veya `completed` olan (veya `isSigned === true`) belgeler `markStale` listesine **kesinlikle gönderilmez**; mevcut resmî durumları korunur ve sonuçta `preservedProtectedDocuments` altında raporlanır.
- **Olay Güvenliği:** `DomainEventBus` kalıcı veri kaynağı değildir (`isPersistentSourceOfTruth: false`). Transaction içinde hata fırlatılırsa `UnitOfWork` atomik rollback yapar ve **`impact:applied` / `documents:staled` olayları kesinlikle yayınlanmaz**.
- **Toplu İşlem Tekilliği:** Excel toplu düzenleme gibi çoklu `ItemChange` içeren bir `apply` çağrısı **tek bir** `impact:applied` olayı yayınlar; alt kalem değişiklikleri olayın `changes` dizisinde ayrı ayrı korunur.

---

## 8. Test Sonuçları

Komut: `vitest run --root packages/change-impact-core` ve `tsc --noEmit` / `tsc -p tsconfig.build.json`

- **Typecheck (`tsconfig.json`):** `0` hata (Exit code `0`)
- **Bağımsız Derleme (`tsconfig.build.json`):** `0` hata, `dist/` altında JS + `.d.ts` üretimi doğrulandı (Exit code `0`)
- **Vitest Test Paketi:** **5 test dosyası, 36/36 test BAŞARILI** (~154 ms test süresi)
  - `tests/unit/dependency-graph-and-registry.test.ts`: **6/6 geçti**
  - `tests/unit/analyzer.test.ts`: **10/10 geçti** (kalem adı, miktar, birim, KDV, sıralama, görsel izolasyonu, dolaylı zincir, `unknown` şablon, bulk tek rapor, deterministik sıralama)
  - `tests/unit/guard-policy.test.ts`: **6/6 geçti** (`draft → free`, `documents-generated → warn`, `approved → locked`, `irreversible → locked`, `sira` ayrımı ve `siraNo` kabul kilidi, özel deklaratif politika)
  - `tests/unit/gateway.test.ts`: **9/9 geçti** (`propose` sıfır yazma, geçerli `apply`, eski `expectedRevision` reddi, eşzamanlı kalem değişimi `STALE_PROPOSAL` reddi, `GUARD_LOCKED` reddi, transaction hatasında rollback ve sıfır başarı olayı, `signed`/`completed` belge koruması, `reject` akışı, bulk tekil `impact:applied` olayı)

---

## 9. Architecture Test Sonuçları

`tests/architecture/package-boundaries.test.ts` (**5/5 geçti**):

1. `package.json` içinde sıfır `dependencies` / `peerDependencies` olduğu ve `electron`, `react`, `better-sqlite3` bulunmadığı doğrulandı.
2. Tüm `src/**/*.ts` dosyalarının AST/import taramasında `electron`, `react`, `better-sqlite3`, `node:sqlite`, `@dt/database`, `@temin360/direct-procurement-core`, `@temin360/document-templates`, `@worksuite-360/*`, `@renderer` veya `apps/temin360-desktop` import etmediği doğrulandı.
3. `src/domain/**/*.ts` katmanının `application/` veya `infrastructure/` katmanlarını import etmediği doğrulandı.
4. `ApplyProposalUseCase` dışındaki hiçbir domain veya uygulama servisinin `applyChanges` / `markStale` yazma metotlarını çağırmadığı doğrulandı.
5. Aşama 2 izolasyon kuralı gereği `apps/temin360-desktop` ve `packages/direct-procurement-core` paketlerinin henüz `@temin360/change-impact-core` bağımlılığı eklemediği doğrulandı.

---

## 10. Mimari Karar Raporlarıyla (Aşama 1.5) Uyum ve Uzlaştırmalar

| Karar / Rapor | Uygulama Durumu ve Uzlaştırma Notu |
| --- | --- |
| **ADR-1 (Çok adımlı Bağımlılık Grafiği)** | Tam uyumlu: `source-field → calculation → derived-field → document` grafiği ve her kenarda `VerificationInfo` (`verified`, `contract-gap`, `schema-gap`, `unverified`) uygulandı. |
| **ADR-2 (Alan Politikası & Görsel Alanı)** | 9 temel alana ek olarak Aşama 2 görev tanımındaki görsel izolasyon testi gereksinimi doğrultusunda `'gorsel'` 10. kanonik alan olarak eklendi; ancak ADR-2 ile tam uyumlu biçimde varsayılan Temin 360 şablonlarının hiçbirine yanlış pozitif görsel bağımlılığı eklenmedi ve yazılmayan diğer 12 sütun (`barkod_id`, `sure` vb.) kapsam dışı tutuldu. Ayrıca ADR taslağındaki `none/info/warning/critical/unknown` skalası görev şartnamesindeki `info/check/invalid/blocked/unknown` skalasına birebir eşlendi. |
| **ADR-3 (Kaynak Bazlı Politika)** | `ChangeSource` modeli ve deklaratif `RiskRuleCondition.sources` filtresi hazırlandı; A/B/C yazma yolu yönlendirmesi Aşama 3'te bağlanacaktır. |
| **ADR-4 (Teklif & Belge Koruma)** | Silme işlemlerinde `bid-total` ve `estimated-cost` yeniden hesaplama hedefleri ile `UnitOfWork` atomikliği sağlandı; `signed`/`completed` belgelerin ezilmesi engellendi. |
| **ADR-5 (İçerik Özeti ile Eşzamanlılık)** | `updated_at` veya yalnızca TTL'e güvenmeyen deterministik içerik parmak izi (`computeDossierRevisionState`) ve transaction içi yeniden doğrulama (`STALE_PROPOSAL`) uygulandı. |

---

## 11. Bilinen Eksikler ve Açık Konular (Aşama 3–4 Öncesi)

Aşama 2 kapsamı gereği üretim koduna dokunulmadığından Aşama 1.5'te tespit edilen aşağıdaki konular sonraki aşamalarda ele alınmalıdır:

1. **Üretimdeki salt-okunur kanal hatası (K5):** `usePiyasaFiyatData.ts:338` ve `hariciAktarimService.ts:1291` içindeki `UPDATE` sorgularının `db:query` üzerinden atılması Aşama 4 `listIrreversibles` adaptörü bağlanırken `db:run` kanalına alınmalıdır.
2. **Yetim teklif satırları (K1 & K2):** Normal oturumda `PRAGMA foreign_keys` kapalı olduğu için Aşama 3/4 SQLite `ItemRepo.applyChanges` implementasyonu kalem silerken ilgili `DATA_TeminKalemTeklif` satırlarını aynı `db:transaction` içinde temizleyip firma teklif toplamlarını yeniden hesaplamalıdır.
3. **Belge `stale` durumunun kalıcılığı (Aşama 5):** `DATA_TeminBelgeSnapshot` ve `DATA_TeminBelge` şemalarına dokunulmadan belge `stale` bilgisinin nerede tutulacağı (ayrı durum tablosu veya yan üstveri deposu) Aşama 4–5 geçişinde kesinleştirilmelidir.
4. **Şablon sözleşme/şema boşlukları (`contract-gap` / `schema-gap`):** `dogrudan-temin-sozlesmesi`, `harcama-pusulasi` ve `kik048..051` şablonlarındaki mevcut mapping eksikleri çekirdek sicilde açıkça etiketlenmiştir.

---

## 12. Sonraki Aşama (Aşama 3 & 4) İçin Entegrasyon Önerisi

1. **Aşama 3 (Yazma Yollarının Gateway'e Taşınması):**
   - `useMalzemeListesi.ts`, `useMalzemeTablosuActions.ts` ve `linkManager.ts` içindeki A ve B sınıfı kullanıcı yazma yollarını doğrudan `db:run` yerine tek bir uygulama servisi/köprüsü üzerinden `ChangeImpactGateway.propose → (kullanıcı onayı gerekiyorsa modal) → ChangeImpactGateway.apply` akışına yönlendirin.
   - `cloneDosya`, `seed`, `archive` gibi C sınıfı sistem yollarını açık allowlist + mimari sınır testiyle Gateway dışında tutun; kullanılmayan `@deprecated` `IhtiyacListesiTab.tsx` dosyasını kaldırın.
2. **Aşama 4 (Electron Main, IPC, Preload ve SQLite Adaptörleri):**
   - Electron Main katmanında `better-sqlite3` `BEGIN IMMEDIATE` transaction'ını saran `SqliteUnitOfWork`, `SqliteItemRepo` ve `SqliteDocStatusRepo` adaptörlerini yazın; `@temin360/document-templates` `templateRegistry` anahtarlarıyla `createTemin360DefaultRegistry()` arasında bir doğrulama testi ekleyin.
