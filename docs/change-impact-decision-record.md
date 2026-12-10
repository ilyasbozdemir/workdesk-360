# TEMİN 360 — Change Impact: Mimari Karar Kaydı (ADR)

> Aşama 1.5 çıktısı. Öneri niteliğindedir; kullanıcı onayı olmadan uygulanmaz. Dayanak: [change-impact-uncertainty-review.md](change-impact-uncertainty-review.md), [change-impact-dependency-model.md](change-impact-dependency-model.md), [change-impact-write-path-policy.md](change-impact-write-path-policy.md).

## Önce: Aşama 2'yi etkileyen doğrulanmış kritik bulgular

| # | Bulgu | Kanıt |
| --- | --- | --- |
| K1 | `PRAGMA foreign_keys` normal oturumda **kapalı**; tüm `ON DELETE CASCADE`'ler fiilen çalışmıyor | `DtmWorkspace.ts:410,426,626` (yalnız `:958`, `archive.ts:235` açar) |
| K2 | Kalem silme/`replace_all` sonrası **yetim teklif** satırları 5 ekranda tutarı şişiriyor | `PiyasaFiyatArastirmasiScreen.tsx:154` vb. |
| K3 | `previewData/resolve*` üretimde **ölü kod**; `initialData` prop'u düşürülüyor | `useDocumentPreviewModal.ts:13-25` |
| K4 | 16 ek mapping export'unun **tamamı ölü**; alias çelişkileri var (`hakedis-raporu`, `ihale-kapagi`, `tasinir-islem-fisi`) | `all-templates.mapping.ts`, `registry.ts:1022-1033` |
| K5 | `Irreversible` kayıtları UI'da **geri alınabiliyor**; `piyasa_fiyat_onay` ve `is_locked` güncellemeleri `db:query` ile atıldığı için **sessizce başarısız** | `usePiyasaFiyatData.ts:338`, `hariciAktarimService.ts:1291`, `dbCoreHandlers.ts:33-38` |
| K6 | Kabul tutanağı kalemleri `siraNo` ile eşleşiyor, `temin_kalem_id` yok | `AcceptanceJsonMapper.ts:79-86` |
| K7 | Satır düzeyi `version`/`revision` kolonu yok; `updated_at` tetikleyicisi yok; `sys_audit_logs` yalnız 4 tabloyu izliyor | `DATA_TeminKalem.ts:59-69`, `audit-trail.ts:249-287` |

> **Not:** K5, mevcut üretim hatalarıdır. Bu aşamada düzeltilmedi (kapsam gereği).

---

## ADR-1 — Bağımlılık modeli: düz kayıt mı, grafik mi?

**Seçenekler**
1. **Düz kayıt** (`table, fields, scope, severity, recalc`). *Artı:* basit, test kolay. *Eksi:* türetilmiş maliyet zincirini, takma adı (`odenek_tutari→yaklasik_maliyet`) ve `contract-gap`/`schema-gap` ayrımını ifade edemez; her belgeye elle `recalc` yazılır, tutarsızlaşır.
2. **Grafik** (source field → calculation node → derived field → template consumer). *Artı:* Z1 zinciri tek düğümde tanımlanır, yeni belge tek kenarla eklenir; doğrulama durumu taşınır. *Eksi:* daha fazla tip ve test.
3. **Çalışma zamanında otomatik keşif** (mapping/TSX statik tarama). *Eksi:* Aşama 1 kanıtladı ki statik tarama hem yanlış pozitif (`hook.ts:110`) hem yanlış negatif (`odenek_tutari` takma adı) üretiyor.

**Önerilen karar:** Seçenek 2, **elle derlenmiş ve kanıtlı** kayıt defteriyle. Statik tarama yalnızca **doğrulama testi** olarak kullanılır (kayıt defterinde olmayan şablonu uyarır), asıl kaynak değildir. Her kenar `Verification` taşır.

**Açık konu:** Kayıt defteri `document-templates` içine mi, `change-impact-core` içine mi yazılacak? (Çekirdek paket React/DB import etmeyeceği için veri olarak çekirdekte, `templateKey` doğrulaması adaptörde önerilir.)

---

## ADR-2 — Kalem alanlarının etki politikası

Gerçek kod bulgularına dayalı öneri:

| Alan | Severity | Recalc | Dayanak |
| --- | --- | --- | --- |
| `kalem_adi` | warning (snapshot varsa critical) | — | Kalem tablolu 16 şablon + `teknik-sartname`; maliyete etkisi yok |
| `aciklama` (+`poz_tanimi`) | warning | — | `resolveTableArray.ts:409-410`; `poz_tanimi` öncelikli okunur |
| `miktar` | **critical** | `estimated-cost`, `bid-total` | Z1 zinciri: onay, sözleşme, talimat, pusula |
| `birim` (+`olcu_birimi`) | **critical** | `estimated-cost` | Fiyat yorumu geçersizleşir |
| `kdv` | warning→critical (onay varsa) | `estimated-cost` | Madde 2 BELİRSİZ: teklif `kdv_tutari`'nın otomatik yeniden hesaplandığı doğrulanmadı |
| `tasinir_kodu` | warning; **TİF varsa critical** | — | `DATA_TIF_Kalem.temin_kalem_id` |
| `okas`, `poz_kodu` | info | — | Yalnız wildcard şablonlar |
| `sira` | info; **kabul tutanağı varsa critical** | — | `siraNo` eşlemesi (K6) |
| `gorsel_url` ve diğer 12 sütun | **kapsam dışı** | — | `DATA_TeminKalem`'de yazma yolu yok, şablon okumuyor |
| `create` / `delete` | **critical** | `estimated-cost`, `bid-total` | `delete` teklif kaybı (ADR-4) |

**Önerilen karar:** `ItemField` 9 alanda kalsın; sütun→alan eşlemesi (`poz_tanimi→aciklama`, `olcu_birimi→birim`) adaptörde yapılsın. `hizmet_kodu` şimdilik kapsam dışı (yazma yolu yok), yazma yolu açılırsa 10. alan olarak eklenebilir.

**Açık konu:** `kdv` değişiminin maliyete yansıması (Madde 2 BELİRSİZ) Aşama 4'te kod okunarak netleştirilmeli; netleşene kadar `critical` varsayılır (temkinli kural).

---

## ADR-3 — Gateway istisnaları

**Seçenekler**
1. Tüm yazmalar tek gateway'den geçer. *Eksi:* `clone`/`seed`/`archive`/`restore` için anlamsız etki analizi, kullanıcıya gürültü.
2. Yalnız kullanıcı CRUD gateway'den geçer. *Eksi:* Excel import, `linkManager replace_all`, harici aktarım gibi yıkıcı kullanıcı yolları korumasız kalır.
3. **Kaynak bazlı politika** (A/B/C sınıfları).

**Önerilen karar:** Seçenek 3, [write-path-policy](change-impact-write-path-policy.md) tablosuyla. İstisnalar **açık allowlist + mimari test** ile korunur. `useDatabaseBrowser` ve `db:import-table-excel` için `DATA_TeminKalem` allowlist'i (engelle ya da salt-okunur) önerilir; aksi hâlde "tüm yazmalar gateway'den geçer" iddiası verilemez.

**Açık konu:** `hariciAktarimService` mevcut dosyayı ezme modunda sert blokaj mı, zorunlu onay mı?

---

## ADR-4 — Teklif ve tarihçe koruma

**Gerçek durum:** K1 + K2 (bkz. üstte). Soft-delete kolonu yok.

| Seçenek | Artı | Eksi |
| --- | --- | --- |
| **a) Fiziksel silme (mevcut)** | Şema değişmez | Teklif geçmişi kaybolur; FK kapalıyken yetim satır |
| **b) `DATA_TeminKalem.is_deleted` soft-delete** | Teklifler ve geçmiş korunur; geri alma mümkün | **Migration gerekir**; tüm `SELECT *` ve ~20 okuyucu filtrelenmeli; snapshot/belge sorguları etkilenir |
| **c) Teklifi pasifleştirme** (`teklif_verildi_mi=0`) | Migration yok | Kalem silinince teklif hâlâ `temin_kalem_id` ile yetim; anlamsal kirlilik, 5 ekran yine bozulur |
| **d) Silmeden önce tarihçe/snapshot** (silinen kalem + teklif özeti `veri_json` benzeri bir kayıta yazılır) | Migration'sız mümkün olabilir; geçmiş korunur | Yeni depo gerekir (mevcut `DATA_TeminBelgeSnapshot` **değiştirilemez**); geri yükleme akışı ayrıca tasarlanmalı |

**Önerilen karar (kademeli):**
1. **Aşama 3 (migration'sız):** Gateway silmeyi **tek atomik `db:transaction`** içinde yapsın: kalem + teklif silinir, `DATA_TeminFirma.teklif_toplami` ve `yaklasik_maliyet` yeniden hesaplanır, silinen kayıtların özeti olay/denetim çıktısına yazılır. `replace_all` ve `IhtiyacListesiTab` aynı yoldan geçer (yetim üretimi kapanır).
2. **Ayrı karar (migration gerektirir):** `PRAGMA foreign_keys = ON` ve/veya `is_deleted` (seçenek b) değerlendirilsin. `PRAGMA` açmak tek başına CASCADE'i etkinleştirir ve mevcut yetim satırlar `foreign_key_check` hatası verebilir → **önce veri taraması gerekir**, bu aşamada yapılmadı.

**Açık konu:** Seçenek b/d için ürün kararı: silinen kalemin teklif geçmişi kullanıcıya gösterilecek mi, yoksa yalnız denetim amaçlı mı tutulacak?

---

## ADR-5 — Revision ve eşzamanlılık

**Doğrulanan zemin**
- Tek `activeWorkspace`, tüm pencereler aynı `better-sqlite3` bağlantısını paylaşır; aynı `dosyaId` birden fazla pencerede açılabilir (`window.ipc.ts:142-281`).
- `.lock` dosyası yalnız **süreçler arası** korur; aynı süreçteki pencereler arasında satır koruması yok.
- Satır düzeyi `version` yok (K7). Olaylar (`BroadcastChannel` + IPC) revizyon taşımaz; bazı hook'lar `emitAppEvent` yerine ham `window.dispatchEvent` kullanır → diğer pencereler haberdar olmaz.
- Çalışma alanı düzeyinde `meta.data_revision` var ama yalnız kaydetme sayacıdır, satır eşzamanlılığı için kullanılamaz.
- Socket.IO `sync:document-updated` için **renderer dinleyicisi yok**; LAN push/pull tüm dosyayı **son yazan kazanır** şeklinde değiştirir.

**Seçenekler**
1. **Yalnız bellek içi TTL önbellek** (`propose` sonucu 60 sn tutulur). *Eksi:* `propose` ile `apply` arasında başka pencere/akış kalemi değiştirirse **bayat öneri uygulanır**; uygulama yeniden başlayınca önbellek yok olur.
2. **Dosya revizyonu** (kalem kümesinin özeti: `COUNT(*)`, `MAX(updated_at)`, `SUM(id)` benzeri hash). *Artı:* migration yok. *Eksi:* `updated_at` bazı yollarda güncellenmiyor (`useKabulVeOdemeData.ts:212`, `winnerSyncService.ts:157`) → tek başına güvenilmez.
3. **Kalem başına `revision` kolonu + CAS** (`WHERE id=? AND revision=?`). *Artı:* kesin. *Eksi:* migration + tüm yazma yolları.
4. **`apply` içinde yeniden doğrulama:** `apply`, transaction başında **kalem içerik özetini yeniden hesaplayıp** `propose` anındakiyle karşılaştırır; farklıysa reddeder. SQLite `BEGIN IMMEDIATE` tek yazarı garanti eder.

**Önerilen karar:** Seçenek 2 + 4: `propose` bir **içerik özeti** (kalem alanlarının hash'i, `updated_at`'e güvenmeden) üretir; `apply` aynı `BEGIN IMMEDIATE` transaction'ında özeti yeniden hesaplayıp uyuşmazlıkta `STALE_PROPOSAL` döndürür. TTL yalnız UX kolaylığıdır, güvenlik sınırı değildir. Seçenek 3 (`revision` kolonu) ayrı bir migration kararına bırakılır.

**Açık konu:** Aynı süreçteki çoklu pencere yeterli korunur mu (tek bağlantı + `BEGIN IMMEDIATE`)? Evet, yazmalar serileşir; ancak **okuma-değiştirme-yazma** yapan renderer akışları (`useKabulVeOdemeData.ts:138-214`) transaction dışıdır ve bu ADR kapsamında çözülmez.

---

## Açık kalan kararlar (kullanıcı onayı gerekir)

| # | Karar | Seçenekler |
| --- | --- | --- |
| 1 | Aşama 2 öncesi K5 hatalarının (`db:query` ile `UPDATE`) düzeltilmesi | Ayrı düzeltme / Aşama 4 içinde |
| 2 | `PRAGMA foreign_keys = ON` ve `is_deleted` migration'ı | Şimdi / sonraki RC / hiç |
| 3 | `useDatabaseBrowser`, `db:import-table-excel` kapsamı | Allowlist / salt-okunur / istisna |
| 4 | `kik048..051`, `dogrudan-temin-dosyasi` `sozlesme_bedeli` şema boşluğu | Mapping'i `yaklasik_maliyet`'e bağla / ayrı görev |
| 5 | `dogrudan-temin-sozlesmesi`, `harcama-pusulasi` mapping'ine `DATA_TeminKalem` eklenmesi | Evet / hayır |
| 6 | Alias çelişkileri (`hakedis-raporu`, `ihale-kapagi`, `tasinir-islem-fisi`) | Hangi tablo otorite |
| 7 | `teknik-sartname`, `tasinir-kayit-yetkilisi-gorusu` registry'e eklensin mi | Evet / kaldır / `unknown` bırak |
| 8 | `kdv` etkisi (Madde 2 BELİRSİZ) | Aşama 4'te kod doğrulaması |
| 9 | "ÖEB düzenlendi ama ödenmedi" durumu `Irreversible` sayılacak mı | `ACCOUNTING_PAYMENT` ile evet / hayır |
