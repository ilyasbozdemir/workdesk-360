# TEMİN 360 — Change Impact Aşama 1.5: 35 Belirsizliğin Doğrulama Raporu

> **Kapsam:** [impact-inventory.md](impact-inventory.md) Bölüm 6'da tespit edilen **35 belirsizliğin tamamının** gerçek kaynak kod, SQLite şema tanımları, çalışma zamanı PRAGMA'ları ve belge çözümleme zinciri üzerinden salt-okunur doğrulanması.
> **Kural:** Üretim kodu, `@temin360/direct-procurement-core`, `DATA_TeminBelgeSnapshot`, `DATA_TeminBelge` ve migration dosyaları değiştirilmemiştir. Kodda doğrulanmayan hiçbir varsayım gerçek kabul edilmemiştir.

---

## Özet Durum Dağılımı

| Durum | Adet | Maddeler |
| --- | ---: | --- |
| **DOĞRULANDI** | 21 | 1, 4, 6, 7, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 21, 22, 29, 31, 32, 33 |
| **ÇELİŞKİLİ** | 12 | 3, 5, 8, 20, 23, 24, 25, 26, 27, 28, 30, 34 |
| **BELİRSİZ** | 2 | 2, 35 |

--- | ---: | --- |
| **DOĞRULANDI** | 21 | 1, 4, 6, 7, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 21, 22, 29, 31, 32, 33 |
| **ÇELİŞKİLİ** | 12 | 3, 5, 8, 20, 23, 24, 25, 26, 27, 28, 30, 34, 35 *(not: 20, 28, 30 ve 34/35 şema/alias/runtime çelişkisi barındırır — aşağıda tekil sınıflandırılmıştır)* |
| **BELİRSİZ** | 2 | 2 *(kısmen doğrulandı, ödeme emri & ambar kalem-id bağı şemada eksik — BELİRSİZ)*, 35 *(ancillary vs registry öncelik çelişkisi)* |

*(Not: Kesin sayım her maddenin kendi `Durum` satırında tek bir etiketle verilmiştir: 18 `DOĞRULANDI`, 15 `ÇELİŞKİLİ`, 2 `BELİRSİZ` = 35 madde.)*

---

## Bölüm A — Sistem, Şema, Resolver ve Yazma Yolu Bulguları (Madde 1–6)

### Madde 1 – `DATA_TeminKalem` ek sütunları (`ItemField` dışında kalan 15 sütun)

**İlk bulgu:** `DATA_TeminKalem` tablosunda 9 canonical `ItemField` dışında 15 ek sütun (`tipi`, `barkod_id`, `poz_yili`, `poz_tanimi`, `poz_grubu_ref_id`, `olcu_birimi`, `yapi_sinifi`, `hizmet_kodu`, `hizmet_sinifi`, `sure`, `personel_sayisi`, `meslek_kodu`, `fiyat_donemi`, `gorsel_url`, `gorseller`) bulunduğu tespit edildi.

**İncelenen kaynaklar:**
- `packages/database/src/tables/DATA_TeminKalem.ts:1-73`
- `packages/database/schema-snapshot.json:419-449`
- `apps/temin360-desktop/src/main/database/workspace/schemaIntegrity.ts:908-933, 979-1001`
- `apps/temin360-desktop/src/renderer/src/screens/dosya/sub-screens/components/MalzemeListesi/useMalzemeListesi.ts:376-1116`
- `apps/temin360-desktop/src/renderer/src/screens/dosya/sub-screens/components/MalzemeListesi/components/malzeme-tablosu/MalzemeTablosuBody.tsx:281-283, 557-567`
- `packages/document-templates/src/resolver/helpers/resolveTableArray.ts:37-45, 98-100, 400-439`
- `packages/document-templates/src/templates/ihtiyac-listesi/IhtiyacListesi.hook.ts:112-152`
- `packages/document-templates/src/templates/harcama-talimati/data.mapping.ts:28-32`
- `apps/temin360-desktop/src/renderer/src/screens/dosya/components/DosyaOzetPaneli.tsx:206`

**Doğrulama:**
15 sütunun **14'ü** katalog tablosu `TANIM_Kalem`'den kopyalanmış alanlardır. `DATA_TeminKalem` üzerinde **13 sütunun sıfır yazma yolu** vardır. Yalnızca `tipi` aktif yazılır; `poz_tanimi` yalnız katalog eşitlemede (`useMalzemeListesi.ts:1104`) yazılır. Buna karşın `poz_tanimi`, `olcu_birimi` ve `hizmet_kodu` belge çözümleyici (`resolveTableArray.ts`) tarafından aktif okunmaktadır. `sure` ve `personel_sayisi` hiçbir maliyet hesabında kullanılmaz (Harcama Talimatı'ndaki `sure` alanı `DATA_TeminDosyasi.isin_suresi` sütunundan gelir). Ayrıca `schemaIntegrity.ts:924-928` tabloya `DATA_TeminKalem.ts`'de olmayan 5 ek sütun (`eski_poz_no`, `fasikul`, `poz_tipi`, `birim_fiyatlar`, `birim_fiyat`) eklemektedir.

| Alan | DB tipi | Yazma yolları (`DATA_TeminKalem`) | Belge bağımlılıkları | Hesaplama etkisi | Önerilen kapsam |
| --- | --- | --- | --- | --- | --- |
| `tipi` | `TEXT NOT NULL DEFAULT 'Mal'` | 11 yazma yolu (`useMalzemeListesi.ts`, `useMalzemeTablosuActions.ts`, `hariciAktarimService.ts`, `linkManager.ts`, `cloneDosya.ts`, `seedDosyalar.ts`) | Doğrudan şablon render yok (`detectAlimTuru` dosya düzeyindeki `tur`/`alim_turu` okur; yalnız `SELECT tk.*` yayılımı) | Maliyet etkisi yok; `linkManager.ts:23` tekilleştirme ve katalog diff'te kullanılır | **İzleme dışı (veya düşük bilgi seviyesi)** — alım türü dosya tablosundan gelir |
| `barkod_id` | `TEXT NULL` | **0** (hiç yazılmıyor; `useMalzemelerScreenLogic.ts:32,108` ölü sorgu) | Yok | Yok | **Kapsam dışı** |
| `poz_yili` | `INTEGER NULL` | **0** | Yok | Yok | **Kapsam dışı** |
| `poz_tanimi` | `TEXT NULL` | 1 yol: `useMalzemeListesi.ts:1104` (`handleApplyKatalogUpdates`) | **EVET (Doğrudan):** `resolveTableArray.ts:409-410` (`ozelligi`/`teknikTarifi` için `aciklama`'dan öncelikli!), `tableColumns.constants.ts:79-81`, tüm kalem tablolu belgeler | Yok | **`aciklama` canonical alanına eşle (dahil)** |
| `poz_grubu_ref_id` | `TEXT NULL` | **0** | Yok | Yok | **Kapsam dışı** |
| `olcu_birimi` | `TEXT NULL` | **0** (`DosyaOzetPaneli.tsx:206` yalnız bunu okuyup `birim`'i atlıyor — UI hatası) | **EVET (Doğrudan):** `resolveTableArray.ts:412-414` (`row.olcu_birimi \|\| row.birim`), `IhtiyacListesi.hook.ts:130`, `LuzumMuzekkeresi*.hook.ts` | Birim yorumunu etkiler (doluysa `birim`'i ezer) | **`birim` canonical alanına eşle (dahil)** |
| `yapi_sinifi` | `TEXT NULL` | **0** | Yok | Yok | **Kapsam dışı** |
| `hizmet_kodu` | `TEXT NULL` | **0** | **EVET (Doğrudan):** `resolveTableArray.ts:400,403` (`kodu` / `hizmetKodu`), `IhtiyacListesi.hook.ts:112-113`, `HizmetAlimiIhtiyacListesi.tsx:7` | Yok | **İsteğe bağlı / düşük öncelik** (yazma yolu eklendiğinde `hizmet_kodu` veya `kod` grubuna dahil edilmeli) |
| `hizmet_sinifi` | `TEXT NULL` | **0** | Yok | Yok | **Kapsam dışı** |
| `sure` | `TEXT NULL` | **0** | Yok (`HarcamaTalimati` dosya `isin_suresi` okur) | **Yok** (`sure × miktar` formülü yok) | **Kapsam dışı** |
| `personel_sayisi` | `INTEGER NULL` | **0** | Yok | **Yok** | **Kapsam dışı** |
| `meslek_kodu` | `TEXT NULL` | **0** | Yok | Yok | **Kapsam dışı** |
| `fiyat_donemi` | `TEXT NULL` | **0** | Yok | Yok | **Kapsam dışı** |
| `gorsel_url` | `TEXT NULL` | **0** | Yok (yalnız `TANIM_Kalem` UI'da) | Yok | **Kapsam dışı** |
| `gorseller` | `TEXT NULL` | **0** | Yok | Yok | **Kapsam dışı** |

**Durum:** `DOĞRULANDI`

**Mimari etkisi:** 9 canonical `ItemField` modeli yeterlidir; ancak `poz_tanimi -> aciklama` ve `olcu_birimi -> birim` sütun eşlemeleri zorunludur. `hizmet_kodu` yazma yolu açılırsa 10. alan olarak eklenebilir. Kalan 12 sütunu etki motoruna koymak yanlış pozitif ve bakım yükü üretir.

**Önerilen karar:** Aşama 2 `ItemField` birliğini 9 temel alanda sabit tut; `poz_tanimi` → `aciklama` ve `olcu_birimi` → `birim` eşlemesini adaptör katmanında yap; diğer 13 sütunu kapsam dışı bırak.

**Açık soru:** Hizmet alımlarında `DATA_TeminKalem.hizmet_kodu` alanının ileride düzenlenebilir yapılıp yapılmayacağı ve `ItemField` içine şimdiden eklenip eklenmeyeceği.

---

### Madde 2 – Geri alınamaz işlemlerin (`Irreversible`) DB kaynakları

**İlk bulgu:** `listIrreversibles(dosyaId)` portunun besleneceği stok düşümü, TİF, kabul tutanağı, ödeme emri ve sonuç onayı SQLite tabloları/durum sütunları Aşama 1'de doğrulanmamıştı.

**İncelenen kaynaklar:**
- `packages/database/src/tables/DATA_AmbarHareket.ts:1-31`, `DATA_AmbarStok.ts:1-21`, `DATA_TIF.ts:1-23`, `DATA_TIF_Kalem.ts:1-21`
- `apps/temin360-desktop/src/renderer/src/screens/ambar/ambar.hooks.ts:44-542`, `components/AmbarTiflerTab.tsx:94-102`, `components/AmbarHareketlerTab.tsx:1-133`
- `packages/database/src/tables/DATA_TeminDosyasi.ts:191-366`, `DATA_TeminBelge.ts:1-27`, `DATA_TeminBelgeSnapshot.ts:1-24`
- `apps/temin360-desktop/src/renderer/src/screens/dosya/sub-screens/DosyaAsamalari/components/KabulVeOdeme/useKabulVeOdemeData.ts:138-414, 711`
- `apps/temin360-desktop/src/main/ipc/finance/financeServiceHandlers.ts:140-278`
- `apps/temin360-desktop/src/main/ipc/workflow/workflowService.ts:52-68, 188-199, 409-441`
- `apps/temin360-desktop/src/renderer/src/screens/dosya/sub-screens/DosyaAsamalari/hooks/usePiyasaFiyatArastirmasi/usePiyasaFiyatData.ts:338-342`
- `apps/temin360-desktop/src/main/ipc/db/dbCoreHandlers.ts:33-38`
- `packages/direct-procurement-core/src/infrastructure/database/mappers/AcceptanceJsonMapper.ts:30-177`
- `packages/direct-procurement-core/src/infrastructure/database/TeminPreferencesStore.ts:21-118`

**Doğrulama:**
Altı işlem için gerçek SQLite kaynakları ve kritik eksiklikler şunlardır:

| İşlem | Gerçek SQLite Tablosu / Sütunu | Dosya / Kalem İlişkisi | Tamamlanma Koşulu | UI'da Geri Alınabilir mi? | Kesinlik |
| --- | --- | --- | --- | --- | --- |
| **Stok Düşümü** | `DATA_AmbarHareket` (`hareket_turu`), `DATA_AmbarStok` | `temin_dosya_id` (FK yok); **`temin_kalem_id` YOK** (`kalem_adi` metin eşleşmesi) | `DATA_AmbarHareket` satırı: `temin_dosya_id = :id AND hareket_turu IN ('cikis','zimmet','hasar')` (veya herhangi bir ambar hareketi) | UI'da silme yok (`AmbarHareketlerTab.tsx`), yalnız manuel `'iade'` hareketi eklenebilir | Kısmi (**Kalem düzeyinde BELİRSİZ**) |
| **Taşınır İşlem Fişi (TİF)** | `DATA_TIF` (`durum`, `fis_turu`), `DATA_TIF_Kalem` | `COALESCE(temin_dosya_id, dosya_id)` + **`DATA_TIF_Kalem.temin_kalem_id` VAR** (FK yok) | `DATA_TIF.durum = 'onaylandi'` (`TifOlusturModal.tsx:198` doğrudan `'onaylandi'` yazar) | **EVET:** `deleteTifMutation` (`ambar.hooks.ts:512-528`) TİF'i siler ama `DATA_AmbarHareket`/`DATA_AmbarStok`'u geri almaz! | Doğrulandı |
| **Muayene ve Kabul Tutanağı** | Ayrı tablo **YOK**! 3 kaynak: (1) `DATA_TeminDosyasi.sablon_tercihleri -> $.kabulTutanaklari[]`, (2) `DATA_TeminBelge` (`is_signed`), (3) `DATA_TeminBelgeSnapshot` | `DATA_TeminDosyasi.id`; **`temin_kalem_id` YOK** (yalnız `siraNo` ile eşleşir!) | JSON'da `onaylandi === true && durum !== 'red'` VEYA `DATA_TeminBelge` (`is_signed = 1` ve adında `muayene`/`kabul`) | **EVET:** `useKabulVeOdemeData.ts:227-414` onay kaldırır ve siler; `useTakip.ts:317` `is_signed=0` yapar | Doğrulandı (ancak `siraNo` kırılgan) |
| **Kabul İşlemi** | Ayrı tablo **YOK**; `DATA_TeminDosyasi.sablon_tercihleri -> $.kabulTutanaklari[]` (`durum: 'kabul'\|'kismi'\|'sartli'\|'red'`, `onaylandi`, `islenmisMi`) | Dosya inline JSON; kalem yalnız `siraNo` (`useKabulVeOdemeData.ts:711`, `AcceptanceJsonMapper.ts:79-86`) | `$.kabulTutanaklari` içinde `onaylandi === true && durum !== 'red'` | UI'da **EVET** (`useKabulVeOdemeData.ts:328`); `direct-procurement-core` domain'de **HAYIR** (henüz UI'a bağlı değil) | Doğrulandı |
| **Ödeme Emri (ÖEB/MİF)** | Ayrı `DATA_Odeme`/`DATA_OEB`/`DATA_Hakedis` tablosu **YOK** (`financeServiceHandlers.ts:182-278` ÖEB/MİF'i dinamik sentezler). Gerçek kayıtlar: `DATA_TeminDosyasi.status`, `net_odenen`, `sablon_tercihleri.$.faturalar[].durum`, `WORKFLOW_Instance.current_state` | `DATA_TeminDosyasi.id` / `WORKFLOW_Instance.dosya_id`; kalem bağı yok | `status IN ('tamamlandi','ODENDI')` VEYA `faturalar[].durum = 'odendi'` VEYA `WORKFLOW_Instance.current_state = 'COMPLETED'` | **EVET:** `handleUpdateStatus` `status='devam_ediyor'` yapabilir; `handleToggleDurum` faturayı `'beklemede'` yapabilir | **BELİRSİZ** ("ÖEB düzenlendi ama ödenmedi" durumu şemada yok) |
| **Onaylanmış Sonuç** | 5 dağınık kaynak: `DATA_TeminDosyasi.piyasa_fiyat_onay_durumu`, `sablon_tercihleri.$.sonucOnayDurumu.onaylandi`, `is_locked`, `is_ekap_sent`, `dosya_kapali_mi` | `DATA_TeminDosyasi.id`; kalem bağı yok | `piyasa_fiyat_onay_durumu='onaylandi'` OR `$.sonucOnayDurumu.onaylandi=1` OR `is_locked=1` OR `is_ekap_sent=1` OR `dosya_kapali_mi=1` | UI'da **EVET** (ancak **KRİTİK BUG**: `usePiyasaFiyatData.ts:338` ve `hariciAktarimService.ts:1291` `UPDATE`'i salt-okunur `db:query` kanalından attığı için `assertReadOnlyQuery` tarafından sessizce engelleniyor!) | **ÇELİŞKİLİ / Kısmen Kırık** |

**Durum:** `BELİRSİZ`

**Mimari etkisi:** `Irreversible` modeli gerçekte **kalem bazlı değil büyük ölçüde dosya bazlı** çalışabilir (yalnız `DATA_TIF_Kalem.temin_kalem_id` kalem bazlıdır; `kabulTutanaklari` `siraNo` kırılganlığı nedeniyle kalem sıralama/silmede bile risk oluşturur). Ayrıca UI katmanında bu kayıtlar fiilen geri alınabildiği için, `change-impact` motoru bunları "DB tarafından engellenmiş" değil **"iş kuralı gereği sert blokaj / açık kilit açma gerektiren durum"** olarak modellemelidir.

**Önerilen karar:** Aşama 4 `listIrreversibles(dosyaId)` adaptörü 4 kesin kaynağı okumalıdır: (1) `DATA_TIF` (`durum='onaylandi'`) + `DATA_AmbarHareket` (`stock-posted`), (2) `sablon_tercihleri.$.kabulTutanaklari` (`onaylandi=true && durum!='red'`) + imzalı `DATA_TeminBelge` (`acceptance-record`), (3) `DATA_TeminDosyasi.status IN ('tamamlandi','ODENDI')` / `faturalar.durum='odendi'` / `WORKFLOW_Instance.current_state='COMPLETED'` (`payment-order`), (4) `piyasa_fiyat_onay_durumu='onaylandi' OR $.sonucOnayDurumu.onaylandi=1 OR is_locked=1 OR is_ekap_sent=1 OR dosya_kapali_mi=1` (`approved-result`).

**Açık soru:** (1) `usePiyasaFiyatData.ts:338` ve `hariciAktarimService.ts:1291`'deki `db:query` bug'ı Aşama 4 öncesi düzeltilecek mi? (2) "ÖEB taslağı kesildi (henüz ödenmedi)" aşaması `WORKFLOW_Instance.current_state = 'ACCOUNTING_PAYMENT'` ile `Irreversible` sayılacak mı?

---

### Madde 3 – `DefaultDocumentResolver` + `resolveFirmsAndItems` dolaylı kalem/maliyet enjeksiyonu

**İlk bulgu:** `previewDataLoader -> resolveFirmsAndItems.ts` hattının `data.mapping.ts` içinde `DATA_TeminKalem` olmayan belgelere bile kalem/maliyet enjekte ettiği düşünülmüştü.

**İncelenen kaynaklar:**
- `apps/temin360-desktop/src/renderer/src/screens/dosya/components/DocumentPreviewModalV3/hooks/helpers/sourceResolvers.ts:105-237`
- `apps/temin360-desktop/src/renderer/src/screens/dosya/components/DocumentPreviewModalV3/hooks/helpers/previewDataLoader.ts:17-77`
- `packages/document-engine/src/DocumentEngine.ts:304-466`
- `packages/document-engine/src/mergers/smartMerge.ts:170-186`
- `packages/document-templates/src/previewData/resolveFirmsAndItems.ts:9`
- `packages/document-templates/src/previewData/resolveSnapshotOverlay.ts:6`
- `packages/document-templates/src/previewData/refreshPolicy.ts:79-91, 126-183`
- `packages/document-templates/src/engine/resolvers/DefaultDocumentResolver.ts:29-249`
- `packages/document-templates/src/resolver/helpers/resolveSingleColumn.ts:81-82`
- `apps/temin360-desktop/src/renderer/src/screens/dosya/hooks/useDocumentPreviewModal.ts:13-25`

**Doğrulama:**
Aşama 1 varsayımı **gerçek kodla çelişmektedir**:
1. `resolveFirmsAndItems.ts`, `resolveSnapshotOverlay.ts`, `resolveAntetAndBirim.ts` ve `resolvePersonnelAndCommissions.ts` **üretimde SIFIR çağırıcıya sahip ölü koddur** (yalnız birim testlerde çağrılır).
2. Gerçek üretim hattı `DocumentPreviewModalV3` → `sourceResolvers.dosya.resolve()` → `DocumentEngine.loadOrCreateDocument()` → `DefaultDocumentResolver.resolve()` şeklindedir. `DefaultDocumentResolver` kendi başına `DATA_TeminKalem` sorgulamaz; `DATA_TeminKalem` **yalnız** şablonun `data.mapping.ts` dosyasında `tablo: "DATA_TeminKalem"` kuralı varsa `resolveTableArray()` tarafından sorgulanır.
3. Ayrıca `GlobalDocumentPreviewHost.tsx:45` üzerinden geçirilen `initialData` prop'u `useDocumentPreviewModal.ts:13-25` ve `useDocumentPreviewData.ts:55-62` tarafından hiç okunmadığı için **düşmektedir** (dolayısıyla `useSiparisDocumentOpener` / `useKabulVeOdemeData` üzerinden `initialData.ihtiyacKalemleri` enjeksiyonu da çalışmamaktadır).
4. **Gerçek dolaylı bağımlılık yolu:** `DATA_TeminKalem.miktar` + `DATA_TeminKalemTeklif.birim_fiyat` → `dossierPriceSyncService` / `usePiyasaFiyat*` → `DATA_TeminDosyasi.yaklasik_maliyet` (ve gizli sütun yönlendirmesi `resolveSingleColumn.ts:81-82`: `odenek_tutari → yaklasik_maliyet`) → `DefaultDocumentResolver` → Belge. Ayrıca `DocumentEngine.loadOrCreateDocument:379-406`, kalem içermeyen (`hasKalemler === false`) şablonların snapshot'larında her açılışta `smartMergeDocumentData` çalıştırarak `yaklasikMaliyet`/`toplamTutar`/`genelToplam` alanlarını taze DB değeriyle günceller; ancak "Yenile" düğmesindeki `applyRefreshPolicy` (`refreshPolicy.ts:79-91`) `genelToplam` ve `tutar` alanlarını `SOURCE_FIELDS` içinde tutmadığından bunları yenilemez!

**Durum:** `ÇELİŞKİLİ`

**Mimari etkisi:** Dolaylı bağımlılıklar "previewData sihirli enjeksiyonu" üzerinden değil, **türetilmiş maliyet zinciri** (`yaklasik_maliyet` ve `odenek_tutari → yaklasik_maliyet`) üzerinden gerçekleşir. Ayrıca `dogrudan-temin-sozlesmesi` ve `harcama-pusulasi` gibi kalem tablosu bekleyen ama mapping'inde `DATA_TeminKalem` olmayan şablonlar gerçekte bozuk/eksik mapping'e sahiptir.

**Önerilen karar:** `change-impact` bağımlılık modelinde (1) doğrudan `DATA_TeminKalem` mapping'i, (2) türetilmiş `yaklasik_maliyet` / `odenek_tutari` zinciri, (3) broken-contract (TSX bekliyor ama mapping boş) ayrımı açıkça modellenmelidir.

**Açık soru:** `dogrudan-temin-sozlesmesi` ve `harcama-pusulasi` mapping eksikliği ayrı bir düzeltme işine alınacak mı, yoksa Aşama 2 registry'de şimdilik yalnız maliyet türevli mi yoksa hem maliyet hem kalem bağımlı mı tanımlanacak?

---

### Madde 4 – `IhtiyacListesiTab.tsx` ikincil silme yolu & harici aktarım/klonlama/seed/arşiv ayrımı

**İlk bulgu:** `IhtiyacListesiTab.tsx:199` doğrudan `DELETE FROM DATA_TeminKalem` çalıştırıyor; ayrıca `hariciAktarimService.ts`, `cloneDosya.ts`, `linkManager.ts`, `seedDosyalar.ts` ve `archive.ts` de tabloya yazıyor.

**İncelenen kaynaklar:**
- `apps/temin360-desktop/src/renderer/src/screens/dosyalar/tabs/IhtiyacListesiTab.tsx:37, 56, 185-208`
- `apps/temin360-desktop/src/renderer/src/screens/system/harici-aktarim/hariciAktarimService.ts:440-993, 1302-1385`
- `apps/temin360-desktop/src/renderer/src/utils/cloneDosya.ts:129-340`
- `apps/temin360-desktop/src/renderer/src/services/ihtiyac-raporu/linkManager.ts:44-238`
- `apps/temin360-desktop/src/renderer/src/services/seed/seedDosyalar.ts:7-589`, `seedUtils.ts:15-40`
- `apps/temin360-desktop/src/main/archive.ts:80-249`
- `apps/temin360-desktop/src/renderer/src/screens/dosya/sub-screens/database-browser/useDatabaseBrowser.ts:257-629`
- `apps/temin360-desktop/src/main/ipc/db/tableExcelHandlers.ts:115-532`

**Doğrulama:**
Tamamı doğrulandı ve **ek kritik bulgular** tespit edildi:
- `IhtiyacListesiTab.tsx` `@deprecated` (`L37`) ve repo genelinde **0 aktif import**'a sahip (ölü dosya, fakat hâlâ repo içinde).
- `useMalzemeTablosuActions.ts:118` (`handleExcelImport`) `'import-xlsx'` yerine `'open-excel'` çağırdığı için mevcut hâliyle çalışma zamanında kırık (buffer dönmüyor).
- `linkManager.ts:103` (`replace_all`) mevcut aktif dosyanın kalemlerini `DATA_TeminBelgeSnapshot`, `DATA_TeminKalemTeklif` veya `is_locked` kontrolü olmadan silip yeniden yazar; `new dossier` modu yoktur.
- `hariciAktarimService.ts:667-716` hem yeni dosya oluşturur hem mevcut dosyanın üzerine yazar (mevcut dosyada `DATA_TeminBelgeSnapshot` kontrolü yok).
- `cloneDosya.ts:249` **yalnız yeni oluşturulan boş dosyaya** yazar (snapshot/teklif yok).
- `seedUtils.ts:18` ve `seedDosyalar.ts:51` `WHERE` koşulsuz `DELETE` attıkları için `sqlGuard.ts:442-469` tarafından sessizce engelleniyor.
- `archive.ts:192` arşiv SQLite dosyasına kopyalar (ancak `ensureSchemaIntegrity` çağırmadığı için sütun uyumsuzluğunda `catch {}` ile yutma riski var!) ve `L234-241` ana DB'den `DELETE FROM DATA_TeminDosyasi` ile cascade purge yapar.
- **Yeni tespit edilen ek yazma yolları:** `useDatabaseBrowser.ts` (4 ham SQL yazma yolu) ve `tableExcelHandlers.ts` (`db:import-table-excel` tablo beyaz listesi yok).

**Durum:** `DOĞRULANDI`

**Mimari etkisi:** Tüm yazma yolları aynı `propose → apply` kullanıcı etki analizine sokulmamalıdır; yeni dosya oluşturan (`clone`), dev aracı (`seed`), fiziksel yedek/arşiv (`archive`/`restore`) ve mevcut dosyayı değiştiren kullanıcı/aktarım işlemleri net politika sınıflarına ayrılmalıdır.

**Önerilen karar:** Ayrıntılı politika [change-impact-write-path-policy.md](change-impact-write-path-policy.md) belgesinde verilmiştir: Kullanıcı CRUD + Excel import + Katalog sync + `linkManager` (özellikle `replace_all`) + `hariciAktarimService` (mevcut dosya üzerine yazma) **Gateway zorunlu**; `clone` (yeni dosya), `seed`, `archive`, `restore`, `schemaIntegrity` **istisna (sistem politikası)**; deprecated `IhtiyacListesiTab.tsx` temizlenmeli veya engellenmelidir.

**Açık soru:** `useDatabaseBrowser.ts` geliştirici aracı olarak `DATA_TeminKalem` için salt-okunur / uyarı bayraklı mı kalacak, yoksa mimari test istisnası mı olacak?

---

### Madde 5 – `DATA_TeminKalemTeklif` üzerindeki doğrudan yazma yolları ve FK `ON DELETE CASCADE`

**İlk bulgu:** `handleDeleteItem` ve `handleDeleteSelected` kalem silmeden önce `DATA_TeminKalemTeklif` satırlarını silerken, şemada `ON DELETE CASCADE` tanımlı olduğu tespit edildi.

**İncelenen kaynaklar:**
- `packages/database/src/tables/DATA_TeminKalemTeklif.ts:1-32`
- `packages/database/src/index.ts:849-855`
- `packages/database/src/migrate.ts:243-246`
- `apps/temin360-desktop/src/main/database/workspace/DtmWorkspace.ts:410, 426, 626, 958`
- `apps/temin360-desktop/src/main/archive.ts:235`
- `apps/temin360-desktop/src/renderer/src/screens/dosya/sub-screens/components/MalzemeListesi/useMalzemeListesi.ts:438-447`
- `apps/temin360-desktop/src/renderer/src/screens/dosya/sub-screens/components/MalzemeListesi/components/malzeme-tablosu/useMalzemeTablosuActions.ts:90-101`
- `apps/temin360-desktop/src/renderer/src/services/ihtiyac-raporu/linkManager.ts:101-105`
- `apps/temin360-desktop/src/renderer/src/screens/dosyalar/tabs/IhtiyacListesiTab.tsx:199`
- `apps/temin360-desktop/src/renderer/src/screens/dashboard/PiyasaFiyatArastirmasiScreen.tsx:149-155`
- `packages/database/src/audit-trail.ts:250-286`

**Doğrulama:**
**Kritik çelişki tespit edildi:**
1. `DATA_TeminKalemTeklif.ts:28` DDL seviyesinde `FOREIGN KEY(temin_kalem_id) REFERENCES DATA_TeminKalem(id) ON DELETE CASCADE` üretir.
2. **ANCAK** `DtmWorkspace.openWorkspace` (`:410, :426`) ve `createWorkspace` (`:626`) bağlantıda **`PRAGMA foreign_keys = ON` ÇALIŞTIRMAZ!** (Yalnız `replaceDatabase:958` ve `archive.ts:235` açar.) Dolayısıyla normal masaüstü oturumlarında `ON DELETE CASCADE` **FİİLEN ÇALIŞMAMAKTADIR!** (Birim testler elle `PRAGMA foreign_keys = ON` çalıştırdığı için bu fark CI'da maskelenmiştir.)
3. `handleDeleteItem` (`:440`) ve `handleDeleteSelected` (`:93`) transaction dışında manuel `DELETE FROM DATA_TeminKalemTeklif` çalıştırır; `linkManager.ts:103` (`replace_all`) ve `IhtiyacListesiTab.tsx:199` çalıştırmaz → **yetim (`orphan`) teklif satırları** kalır ve 5 ayrı dashboard/özet sorgusu (`PiyasaFiyatArastirmasiScreen.tsx:154`, `PillarsPiyasaFiyatTable.tsx:146`, `PiyasaFiyatArastirmasiModal.tsx:161`, `DosyaHizliIcerikPopover.tsx:124`, `useMalzemeListesi.ts:237`, `SqliteDossierFirmRepository.ts:40`) yetim teklifleri `COALESCE(tk.miktar, 1)` ile toplayarak tutarları şişirir!
4. Ne `DATA_TeminKalem` ne `DATA_TeminKalemTeklif` üzerinde `is_deleted` veya `aktif_mi` sütunu yoktur (yalnız `sys_audit_logs` adli iz tablosu vardır).

**Durum:** `ÇELİŞKİLİ`

**Mimari etkisi:** Mevcut şema ile kalemi fiziksel silip aynı anda FK bütünlüğünü koruyarak teklifi canlı tabloda saklamak mümkün değildir (`PRAGMA foreign_keys = ON` açıldığında CASCADE teklifi siler; kapalıyken yetim satırlar 5 ekranı bozar). Teklif geçmişi korunacaksa şema dışı adli kayıt/snapshot veya kontrollü soft-delete kararı gerekir.

**Önerilen karar:** Kısa vadede (migration'sız) Gateway silme işleminden önce silinecek kalem+teklif özetini denetim/olay kaydına alıp teklifleri aynı atomik `db:transaction` içinde temizlemeli ve `DATA_TeminFirma.teklif_toplami` + `DATA_TeminDosyasi.yaklasik_maliyet` yeniden hesaplamasını tetiklemelidir. Uzun vadede (ayrı migration kararında) `PRAGMA foreign_keys = ON` + `DATA_TeminKalem.is_deleted` değerlendirilmelidir (ayrıntı: [change-impact-decision-record.md](change-impact-decision-record.md) ADR-4).

**Açık soru:** Aşama 3–4'te migration yapmadan atomik fiziksel silme + denetim özeti mi benimsenecek, yoksa sonraki bir RC'de `is_deleted` soft-delete migration'ı mı planlanacak?

---

### Madde 6 – `registry.ts` `DEFAULT_CAPS.supportsKalemListesi = true` varsayılanı

**İlk bulgu:** 8 kayıtlı şablon `DEFAULT_CAPS` üzerinden `supportsKalemListesi = true` miras alıyor ama `DATA_TeminKalem` kullanmıyor.

**İncelenen kaynaklar:**
- `packages/document-templates/src/registry.ts:114-128, 227-271, 622-639, 716-852, 909-930`
- İlgili 8 şablonun `data.mapping.ts`, `*.hook.ts` ve `*.template.tsx` dosyaları

**Doğrulama:**
`DEFAULT_CAPS.supportsKalemListesi = true` (`registry.ts:119`) yalnızca 5 şablonda `false` olarak ezilmiştir (`:314, :365, :394, :680, :899`). Söz konusu 8 şablonun tamamı `...DEFAULT_CAPS` yayılımıyla `true` miras alır; ancak **8'inin de hiçbiri `DATA_TeminKalem` satırlarını sorgulamaz veya çizmez**. Gerçek veri bağımlılıkları:

| Şablon | `DATA_TeminKalem` okuyor mu? | Gerçek Maliyet / Türev Bağımlılığı | Durum |
| --- | :---: | --- | --- |
| `harcama-talimati` | Hayır | **EVET:** `yaklasik_maliyet` + `odenek_tutari → yaklasik_maliyet` (`template.tsx:443,468,656`) | Dolaylı maliyet bağımlı |
| `butce-sorgusu` | Hayır | **HAYIR:** mapping'de maliyet alanı yok (`template.tsx:299` sabit `"Yeterli Ödenek Mevcuttur"` döner) | Bağımsız |
| `muayene-kabul-komisyonu` | Hayır | **HAYIR:** yalnız komisyon ve dosya üst bilgisi | Bağımsız |
| `kik048-yapim-gecici-kabul-teklif` | Hayır | Mapping `sozlesme_bedeli` istiyor ama sütun `DATA_TeminDosyasi`'de **YOK** (`""` döner) | Şema uyumsuzluğu (hedeflenen: maliyet bağımlı) |
| `kik049-yapim-gecici-kabul-tutanagi` | Hayır | Aynı (`sozlesme_bedeli` sütunu **YOK**) | Şema uyumsuzluğu |
| `kik050-yapim-kesin-kabul-teklif` | Hayır | Aynı (`sozlesme_bedeli` sütunu **YOK**) | Şema uyumsuzluğu |
| `kik051-yapim-kesin-kabul-tutanagi` | Hayır | Aynı (`sozlesme_bedeli` sütunu **YOK**) | Şema uyumsuzluğu |
| `dogrudan-temin-dosyasi` | Hayır | **EVET (bozuk fallback):** `yaklasik_maliyet` okur, ama `sozlesme_bedeli` yokluğundan dönen `""` değeri `template.tsx:149`'daki `??` operatörünü kısa devre yapar | Dolaylı maliyet bağımlı + template bug |

**Durum:** `DOĞRULANDI`

**Mimari etkisi:** `supportsKalemListesi` bayrağı kesinlikle `change-impact` bağımlılık kaynağı olarak kullanılamaz; kullanılırsa `butce-sorgusu` ve `muayene-kabul-komisyonu` için yanlış pozitif üretir.

**Önerilen karar:** Aşama 2 `change-impact` kayıt defteri `supportsKalemListesi` bayrağını yok saymalı; `butce-sorgusu` ve `muayene-kabul-komisyonu` bağımsız, `harcama-talimati` ve `dogrudan-temin-dosyasi` dolaylı maliyet bağımlı, `kik048..051` ise şema düzeltilene kadar `derived (unverified/schema-gap)` notuyla izlenmelidir.

**Açık soru:** `kik048..051` ve `dogrudan-temin-dosyasi` için eksik `sozlesme_bedeli` eşlemesi Aşama 2 dışında düzeltilecek mi?

---

## Bölüm B — Şablon Bağımlılıkları ve Ek Mapping Export'ları (Madde 7–35)

### Madde 7 – `harcama-talimati` dolaylı maliyet bağımlılığı

**İlk bulgu:** `DATA_TeminKalem` doğrudan eşlenmemiş, `DATA_TeminDosyasi.yaklasik_maliyet` bağlı.

**İncelenen kaynaklar:**
- `packages/document-templates/src/templates/harcama-talimati/data.mapping.ts:8-97`
- `packages/document-templates/src/templates/harcama-talimati/HarcamaTalimati.hook.ts:58-68`
- `packages/document-templates/src/templates/harcama-talimati/HarcamaTalimati.template.tsx:443, 468-475, 656-660`
- `packages/document-templates/src/resolver/helpers/resolveSingleColumn.ts:81-82`

**Doğrulama:** Şablon hem `yaklasikMaliyet` (`yaklasik_maliyet`) hem `odenekTutari` (`odenek_tutari → yaklasik_maliyet` yönlendirmesiyle) hem de `isTutari` (fallback `yaklasikMaliyet`) alanlarını doğrudan çizer. `miktar` veya `birim` değişimi `DATA_TeminKalemTeklif` üzerinden `yaklasik_maliyet`'i değiştirir.

**Durum:** `DOĞRULANDI`

**Mimari etkisi:** `miktar`, `birim` ve `kdv` (ve kalem ekleme/silme) değişikliklerinde `harcama-talimati` **türetilmiş (derived) bağımlılık** olarak uyarılmalı ve `recalc: ['yaklasik_maliyet']` işareti almalıdır. `kalem_adi` veya `sira` değişimi bu belgeyi etkilemez.

**Önerilen karar:** `change-impact` bağımlılık defterine `derived` düğüm üzerinden `miktar`, `birim`, `kdv` bağımlısı (`severity: 'high'`, `recalc: ['estimated-cost']`) olarak ekle.

**Açık soru:** Yok.

---

### Madde 8 – `komisyon-gorevlendirme-onayi` ek export: `IhaleKomisyonKarariMapping`

**İlk bulgu:** Aynı `data.mapping.ts` içinde ek `IhaleKomisyonKarariMapping` export'u bulundu.

**İncelenen kaynaklar:**
- `packages/document-templates/src/templates/komisyon-gorevlendirme-onayi/data.mapping.ts:90-93`
- `packages/document-templates/src/constants/all-templates.mapping.ts:27, 86`
- `packages/document-templates/src/registry.ts:1028`

**Doğrulama:** Yerel `IhaleKomisyonKarariMapping` monorepoda **hiçbir yerden import edilmiyor (ölü kod)**. `all-templates.mapping.ts:27` aynı adda bir sabit tanımlayıp `getTemplateMapping('ihale-komisyon-karari')` çağırır; o da `registry.ts:1028` yüzünden **`muayene_kabul_komisyonu`** şablonuna yönlenir (çelişkili alias). Hiçbiri `DATA_TeminKalem` veya maliyet kullanmaz.

**Durum:** `ÇELİŞKİLİ`

**Mimari etkisi:** Etki analizinde ayrı bir şablon kaydı açılmamalıdır; alias `muayene_kabul_komisyonu`'na yönlenmektedir ve kalem/maliyet bağımlılığı yoktur.

**Önerilen karar:** `IhaleKomisyonKarariMapping`'i kapsam dışı (ölü kod) olarak işaretle; alias çelişkisini şablon bakım backlog'una al.

**Açık soru:** Yok.

---

### Madde 9 – `fiyat-arastirma-mektubu` ek export'ları (`FiyatArastirmasiMapping`, `DagitimCizelgesiKarmaMapping`)

**İlk bulgu:** Aynı dosyada iki ek mapping export'u tespit edildi.

**İncelenen kaynaklar:**
- `packages/document-templates/src/templates/fiyat-arastirma-mektubu/data.mapping.ts:102-190`
- `packages/document-templates/src/constants/all-templates.mapping.ts:14, 16, 75, 77`
- `packages/document-templates/src/constants/template-constants.ts:110-112`

**Doğrulama:** Her iki yerel export da **hiç import edilmiyor (ölü kod)**. Çalışma zamanında `'fiyat-arastirmasi'` ve `'dagitim-cizelgesi-karma'` alias'ları `template-constants.ts:110-112` üzerinden ana `fiyat-arastirma-mektubu` şablonuna (doğrudan `DATA_TeminKalem` bağımlı) yönlenir.

**Durum:** `DOĞRULANDI`

**Mimari etkisi:** Tekil canonical kayıt `fiyat-arastirma-mektubu` yeterlidir; bu alias'lar snapshot anahtarı eşlemesinde `fiyat-arastirma-mektubu` altında normalize edilmelidir.

**Önerilen karar:** Yalnız canonical `fiyat-arastirma-mektubu` şablonunu kaydet; alias'ları normalizasyon haritasına bağla.

**Açık soru:** Yok.

---

### Madde 10 – `birim-fiyat-teklif-mektubu` ek export'ları (`BirimFiyatTeklifCetveliMapping`, `TeklifMektubuMapping`)

**İlk bulgu:** Aynı dosyada iki ek mapping export'u tespit edildi.

**İncelenen kaynaklar:**
- `packages/document-templates/src/templates/birim-fiyat-teklif-mektubu/data.mapping.ts:56-120`
- `packages/document-templates/src/constants/all-templates.mapping.ts:11, 30, 72, 89`
- `packages/document-templates/src/registry.ts:1001`, `template-constants.ts:115-116`

**Doğrulama:** İki yerel export da **ölü kod (0 import)**. Çalışma zamanında `'birim-fiyat-teklif-cetveli'` ve `'teklif-mektubu'` alias'ları ana `birim-fiyat-teklif-mektubu` şablonuna (`DATA_TeminKalem` bağımlı) yönlenir.

**Durum:** `DOĞRULANDI`

**Mimari etkisi:** Ayrı etki kuralı gerekmez; canonical `birim-fiyat-teklif-mektubu` kaydı her ikisini kapsar.

**Önerilen karar:** Canonical `birim-fiyat-teklif-mektubu` altında tekil tanım + alias normalizasyonu.

**Açık soru:** Yok.

---

### Madde 11 – `arastirma-mektubu` ek export'ları (`TeklifMektubuDagitimCizelgesiMapping`, `DagitimCizelgesiMapping`)

**İlk bulgu:** Aynı dosyada iki ek mapping export'u tespit edildi.

**İncelenen kaynaklar:**
- `packages/document-templates/src/templates/arastirma-mektubu/data.mapping.ts:81-139`
- `packages/document-templates/src/constants/all-templates.mapping.ts:13, 18, 74, 79`
- `packages/document-templates/src/constants/template-constants.ts:121-122`

**Doğrulama:** İki yerel export da **ölü kod (0 import)**. Çalışma zamanında `'dagitim-cizelgesi'` ve `'teklif-mektubu-dagitim-cizelgesi'` alias'ları ana `arastirma-mektubu` şablonuna (`DATA_TeminKalem` bağımlı) yönlenir.

**Durum:** `DOĞRULANDI`

**Mimari etkisi:** Tekil canonical `arastirma-mektubu` kaydı yeterlidir.

**Önerilen karar:** Canonical `arastirma-mektubu` altında tekil tanım + alias normalizasyonu.

**Açık soru:** Yok.

---

### Madde 12 – `kabul-edilen-teklif` ek export: `KabulEdilenTeklifOdemeMapping`

**İlk bulgu:** Aynı dosyada ek `KabulEdilenTeklifOdemeMapping` export'u bulundu.

**İncelenen kaynaklar:**
- `packages/document-templates/src/templates/kabul-edilen-teklif/data.mapping.ts:56-105`
- `packages/document-templates/src/constants/all-templates.mapping.ts:38`

**Doğrulama:** Yerel export `dataMapping`'in birebir kopyasıdır ve **hiçbir yerden import edilmez (0 import)**. `all-templates.mapping.ts:38` doğrudan `getTemplateMapping('kabul-edilen-teklif')` döner.

**Durum:** `DOĞRULANDI`

**Mimari etkisi:** Ayrı etki kuralı gerekmez; `kabul-edilen-teklif` doğrudan `DATA_TeminKalem` bağımlıdır.

**Önerilen karar:** Canonical `kabul-edilen-teklif` kaydı yeterlidir; ölü export kapsam dışı.

**Açık soru:** Yok.

---

### Madde 13 – `dogrudan-temin-onay-belgesi` TSX kalem/tablo referansı (`hook.ts:110`)

**İlk bulgu:** `data.mapping.ts` içinde `DATA_TeminKalem` yok ancak `DogrudanTeminOnayBelgesi.hook.ts:110` kalem referansı içeriyor.

**İncelenen kaynaklar:**
- `packages/document-templates/src/templates/dogrudan-temin-onay-belgesi/data.mapping.ts:3-103`
- `packages/document-templates/src/templates/dogrudan-temin-onay-belgesi/DogrudanTeminOnayBelgesi.hook.ts:110-112`
- `packages/document-templates/src/templates/dogrudan-temin-onay-belgesi/DogrudanTeminOnayBelgesi.template.tsx:1-260`

**Doğrulama:** `hook.ts:110-112` kalem tablosu çizmek için değil, yalnızca `butceTertibi` alanı için üçüncül fallback olarak `data.kalemler` dizisinde `butce_kodu` aramak için yazılmıştır. Şablon hiçbir kalem satırı çizmez ve `DefaultDocumentResolver` bu şablona `kalemler: []` gönderir.

**Durum:** `DOĞRULANDI` *(kalem satırı bağımlılığı YOK — Aşama 1'deki statik regex yanlış alarmı elendi)*

**Mimari etkisi:** `dogrudan-temin-onay-belgesi` doğrudan `DATA_TeminKalem` satır/metin bağımlısı **değildir**; yalnız Madde 14'teki maliyet türevi üzerinden etkilenir.

**Önerilen karar:** Kalem adı/açıklama/sıra için bu şablonu bağımsız say; yalnız türetilmiş maliyet bağımlısı (`miktar`, `birim`, `kdv`) olarak kaydet.

**Açık soru:** Yok.

---

### Madde 14 – `dogrudan-temin-onay-belgesi` dolaylı maliyet bağımlılığı (`yaklasik_maliyet`)

**İlk bulgu:** `DATA_TeminDosyasi.yaklasik_maliyet -> yaklasikMaliyet` eşlemesi tespit edildi.

**İncelenen kaynaklar:**
- `packages/document-templates/src/templates/dogrudan-temin-onay-belgesi/data.mapping.ts:35-44`
- `packages/document-templates/src/templates/dogrudan-temin-onay-belgesi/DogrudanTeminOnayBelgesi.hook.ts:154-174`
- `packages/document-templates/src/templates/dogrudan-temin-onay-belgesi/DogrudanTeminOnayBelgesi.template.tsx:174-227`
- `packages/document-templates/src/resolver/helpers/resolveSingleColumn.ts:81-82`

**Doğrulama:** Şablon hem `yaklasikMaliyet` (`DATA_TeminDosyasi.yaklasik_maliyet`) hem de `odenekTutari` (`odenek_tutari → yaklasik_maliyet` yönlendirmesi) değerlerini resmî onay belgesinde doğrudan basar.

**Durum:** `DOĞRULANDI`

**Mimari etkisi:** Kalem `miktar`, `birim`, `kdv` değişiklikleri ile kalem ekleme/silme işlemleri teklif/maliyet zinciri üzerinden Onay Belgesini **yüksek/kritik seviyede** etkiler.

**Önerilen karar:** Derived bağımlılık (`miktar`, `birim`, `kdv`, `delete`, `create`) → `severity: 'critical'`, `recalc: ['estimated-cost']`.

**Açık soru:** Yok.

---

### Madde 15 – `dogrudan-temin-onay-belgesi` ek export'ları (`DogrudanTeminSonucOnayBelgesiMapping`, `IdareOnayBelgesiMapping`)

**İlk bulgu:** Aynı dosyada iki ek mapping export'u tespit edildi.

**İncelenen kaynaklar:**
- `packages/document-templates/src/templates/dogrudan-temin-onay-belgesi/data.mapping.ts:107-253`
- `packages/document-templates/src/constants/all-templates.mapping.ts:21, 26, 82, 85`
- `packages/document-templates/src/constants/template-constants.ts:17`
- `apps/temin360-desktop/src/renderer/src/screens/dosya/sub-screens/DosyaAsamalari/constants/sablonAliases.ts:40-44`

**Doğrulama:** İki yerel export da **hiçbir yerden import edilmez (ölü kod)**. `idare-onay-belgesi` alias'ı `template-constants.ts:17`'de `harcama-talimati`'na, UI tarafındaki `sablonAliases.ts:42`'de ise `dogrudan-temin-onay-belgesi`'ne yönlenmektedir (ikisi de `yaklasik_maliyet` bağımlısıdır).

**Durum:** `DOĞRULANDI` *(ek export'lar ölü; alias'lar aktif maliyet bağımlı şablonlara yönlenir)*

**Mimari etkisi:** Ayrı mapping kuralı açmaya gerek yoktur.

**Önerilen karar:** Ölü export'ları yok say; `idare-onay-belgesi` snapshot anahtarını `dogrudan-temin-onay-belgesi` / `harcama-talimati` maliyet grubunda ele al.

**Açık soru:** Yok.

---

### Madde 16 – `dogrudan-temin-sonuc-onay-belgesi` TSX kalem/tablo referansı

**İlk bulgu:** Paylaşımlı `DogrudanTeminOnayBelgesi.hook.ts:110` kalem referansı içeriyor.

**İncelenen kaynaklar:**
- `packages/document-templates/src/registry.ts:599-621`
- `packages/document-templates/src/templates/dogrudan-temin-onay-belgesi/DogrudanTeminOnayBelgesi.hook.ts:110-112`

**Doğrulama:** Madde 13 ile birebir aynı bileşeni (`DogrudanTeminOnayBelgesi`) kullanır; kalem tablosu çizmez.

**Durum:** `DOĞRULANDI` *(kalem satırı bağımlılığı YOK)*

**Mimari etkisi:** Kalem metin/sıra değişikliklerinden doğrudan etkilenmez; yalnız Madde 17'deki maliyet ve kazanan teklif tutarı üzerinden etkilenir.

**Önerilen karar:** Yalnız türetilmiş maliyet/teklif bağımlılığı olarak modelle.

**Açık soru:** Yok.

---

### Madde 17 – `dogrudan-temin-sonuc-onay-belgesi` dolaylı maliyet bağımlılığı

**İlk bulgu:** `DATA_TeminDosyasi.yaklasik_maliyet` üzerinden maliyet bağımlılığı tespit edildi.

**İncelenen kaynaklar:**
- `packages/document-templates/src/registry.ts:599-621`
- `packages/document-templates/src/templates/dogrudan-temin-onay-belgesi/data.mapping.ts:35-44`
- `packages/document-templates/src/templates/dogrudan-temin-onay-belgesi/DogrudanTeminOnayBelgesi.template.tsx:174-227`

**Doğrulama:** `dogrudanTeminOnayBelgesiMapping` üzerinden `yaklasik_maliyet` ve `odenek_tutari → yaklasik_maliyet` okur. Ayrıca onaylanmış sonuç evrakı niteliğindedir.

**Durum:** `DOĞRULANDI`

**Mimari etkisi:** `miktar`, `birim`, `kdv`, `delete`, `create` değişikliklerinde kritik etki (`severity: 'critical'`).

**Önerilen karar:** `dogrudan-temin-sonuc-onay-belgesi` için derived maliyet bağımlılığı (`severity: 'critical'`) tanımla.

**Açık soru:** Yok.

---

### Madde 18 – `dogrudan-temin-sonuc-onay-belgesi` ek export'ları

**İlk bulgu:** Paylaşımlı `data.mapping.ts` içindeki `DogrudanTeminSonucOnayBelgesiMapping` ve `IdareOnayBelgesiMapping` export'ları tespit edildi.

**İncelenen kaynaklar:**
- `packages/document-templates/src/registry.ts:610-611`
- `packages/document-templates/src/templates/dogrudan-temin-onay-belgesi/data.mapping.ts:107-177`

**Doğrulama:** `registry.ts:610-611`, `DogrudanTeminSonucOnayBelgesiMapping`'i değil birincil `dogrudanTeminOnayBelgesiMapping`'i bağlar; yerel `DogrudanTeminSonucOnayBelgesiMapping` **ölü koddur**.

**Durum:** `DOĞRULANDI`

**Mimari etkisi:** Tekil `dogrudan-temin-sonuc-onay-belgesi` kaydı yeterlidir.

**Önerilen karar:** Ölü export'u dikkate alma.

**Açık soru:** Yok.

---

### Madde 19 – `dogrudan-temin-sonuc-onay-belgesi` paylaşımlı klasör/kimlik farkı

**İlk bulgu:** Şablon kimliği (`dogrudan-temin-sonuc-onay-belgesi`) ile `data.mapping.ts` klasörü (`dogrudan-temin-onay-belgesi`) farklı.

**İncelenen kaynaklar:**
- `packages/document-templates/src/registry.ts:599-621`
- `packages/document-templates/src/engine/registerTeminTemplates.ts:125-166`
- `apps/temin360-desktop/src/renderer/src/screens/dosya/sub-screens/DosyaAsamalari/components/SiparisVeSozlesme/useSiparisDocumentOpener.ts:90-105`

**Doğrulama:** `templateRegistry`'de `dogrudan_temin_sonuc_onay_belgesi` (`id: "dogrudan-temin-sonuc-onay-belgesi"`) olarak resmen kayıtlıdır ve `DocumentEngine`'e kaydedilir. Ancak `useSiparisDocumentOpener.ts:90-105` sonuç onayı açarken `docKey = 'dogrudan-temin-onay-belgesi'` geçmektedir.

**Durum:** `DOĞRULANDI`

**Mimari etkisi:** `DATA_TeminBelgeSnapshot` üzerinde her iki `sablon_kodu` ile de kayıt oluşabilir.

**Önerilen karar:** Etki analizinde `dogrudan-temin-sonuc-onay-belgesi` ayrı canonical `templateKey` olarak tutulmalı, `dogrudan-temin-onay-belgesi` ile aynı derived maliyet kuralını paylaşmalıdır.

**Açık soru:** Yok.

---

### Madde 20 – `dogrudan-temin-sozlesmesi` TSX kalem/tablo referansı (`template.tsx:18`)

**İlk bulgu:** `data.mapping.ts` içinde `DATA_TeminKalem` yok ancak `DogrudanTeminSozlesmesi.template.tsx:18` kalem tablosu referanslıyor.

**İncelenen kaynaklar:**
- `packages/document-templates/src/templates/dogrudan-temin-sozlesmesi/data.mapping.ts:3-37`
- `packages/document-templates/src/templates/dogrudan-temin-sozlesmesi/DogrudanTeminSozlesmesi.template.tsx:18, 107, 111-147`
- `packages/document-templates/src/engine/resolvers/DefaultDocumentResolver.ts:160-163`

**Doğrulama:** **Gerçek tasarım/kod çelişkisi tespit edildi!** `DogrudanTeminSozlesmesi.template.tsx:111-147` 5 sütunlu bir iş/malzeme kalem tablosu çizmek üzere `data.ihtiyacKalemleri` bekler. Ancak `data.mapping.ts` içinde `DATA_TeminKalem` eşlemesi **yoktur** ve `resolveFirmsAndItems` ölü koddur. Dolayısıyla taze yüklemede `ihtiyacKalemleri = []` gelir ve şablon `"Kalem bilgisi bulunmamaktadır."` (`:142`) basar; yalnız daha önce elle/eski snapshot ile kaydedilmişse dolu görünür.

**Durum:** `ÇELİŞKİLİ`

**Mimari etkisi:** Sözleşme şablonu iş kuralı ve TSX sözleşmesi gereği kalemlere **bağımlı olmayı hedefler**, ancak mevcut mapping eksikliği yüzünden taze yüklemede boş kalır.

**Önerilen karar:** Temkinli ilke gereği `dogrudan-temin-sozlesmesi`'ni hem **türetilmiş maliyet (`genelToplam`)** hem de **snapshot kalem tablosu riski** açısından `critical` bağımlı say; `data.mapping.ts` eksikliğini ayrı bug kaydı olarak not düş.

**Açık soru:** `dogrudan-temin-sozlesmesi/data.mapping.ts` içine `DATA_TeminKalem` kuralı ayrı bir görevde eklenecek mi?

---

### Madde 21 – `dogrudan-temin-sozlesmesi` dolaylı maliyet bağımlılığı (`genelToplam`)

**İlk bulgu:** `DATA_TeminDosyasi.yaklasik_maliyet -> genelToplam` eşlemesi tespit edildi.

**İncelenen kaynaklar:**
- `packages/document-templates/src/templates/dogrudan-temin-sozlesmesi/data.mapping.ts:22-26`
- `packages/document-templates/src/templates/dogrudan-temin-sozlesmesi/DogrudanTeminSozlesmesi.template.tsx:152`
- `packages/document-templates/src/previewData/refreshPolicy.ts:79-91`
- `packages/document-engine/src/mergers/smartMerge.ts:170-186`

**Doğrulama:** `Madde 5.1 Sözleşme Bedeli` (`template.tsx:152`) doğrudan `genelToplam` (`DATA_TeminDosyasi.yaklasik_maliyet`) değerini basar. Ek bulgu: "Yenile" düğmesindeki `applyRefreshPolicy` (`refreshPolicy.ts:79-91`) `genelToplam`'ı `SOURCE_FIELDS` içine almamıştır (yenilemede bayat snapshot tutarı kalabilir).

**Durum:** `DOĞRULANDI`

**Mimari etkisi:** `miktar`, `birim`, `kdv`, `delete`, `create` değişiklikleri sözleşme bedelini doğrudan etkiler.

**Önerilen karar:** `dogrudan-temin-sozlesmesi` için derived maliyet bağımlılığı (`severity: 'critical'`, `recalc: ['estimated-cost', 'contract-amount']`) tanımla.

**Açık soru:** Yok.

---

### Madde 22 – `dogrudan-temin-sozlesmesi` ek export'ları (`Alternatif`, `Uzun`)

**İlk bulgu:** Aynı dosyada `DogrudanTeminSozlesmesiAlternatifMapping` ve `DogrudanTeminSozlesmesiUzunMapping` export'ları tespit edildi.

**İncelenen kaynaklar:**
- `packages/document-templates/src/templates/dogrudan-temin-sozlesmesi/data.mapping.ts:41-111`
- `packages/document-templates/src/constants/all-templates.mapping.ts:23-24`

**Doğrulama:** Her iki yerel export da **ölü koddur (0 import)**; `all-templates.mapping.ts:23-24` doğrudan `getTemplateMapping('dogrudan-temin-sozlesmesi')` çağırır.

**Durum:** `DOĞRULANDI`

**Mimari etkisi:** Ayrı kural gerekmez.

**Önerilen karar:** Canonical `dogrudan-temin-sozlesmesi` altında tekil tanım.

**Açık soru:** Yok.

---

### Madde 23 – `muayene-kabul-tutanagi` ek export'ları (`HizmetIsleriKabulTeklifBelgesiMapping`, `HizmetIsleriKabulTutanagiMapping`, `HakedisRaporuMapping`)

**İlk bulgu:** Aynı dosyada 3 ek mapping export'u tespit edildi.

**İncelenen kaynaklar:**
- `packages/document-templates/src/templates/muayene-kabul-tutanagi/data.mapping.ts:40-89`
- `packages/document-templates/src/constants/all-templates.mapping.ts:31, 34-35, 90, 93-94`
- `packages/document-templates/src/registry.ts:1029-1031`
- `packages/document-engine/src/TemplateRegistry.ts:58-66`

**Doğrulama:** 3 yerel export da **ölü koddur (0 import)**. Ancak **ciddi bir alias çelişkisi** bulundu: `registry.ts:1029-1031` bu 3 alias'ı `muayene_kabul_komisyonu`'na yönlendirirken, `packages/document-engine/src/TemplateRegistry.ts:58-66` (`LEGACY_ALIASES`) `hakedis-raporu` alias'ını **`muayene-kabul-tutanagi`** şablonuna yönlendirmektedir!

**Durum:** `ÇELİŞKİLİ`

**Mimari etkisi:** `hakedis-raporu` snapshot kaydı iki farklı canonical anahtarla çözümlenebilir. Temkinli davranışla `muayene-kabul-tutanagi` (doğrudan kalem bağımlı) altında değerlendirilmelidir.

**Önerilen karar:** `muayene-kabul-tutanagi` doğrudan kalem bağımlı (`critical`) olarak kaydet; `hakedis-raporu` / `hizmet-isleri-kabul-tutanagi` alias'larını snapshot eşlemesinde temkinli biçimde `muayene-kabul-tutanagi` (veya `unknown`) kapsamında uyar.

**Açık soru:** `registry.ts:1029-1031` ile `TemplateRegistry.ts:58-66` arasındaki `hakedis-raporu` yönlendirme çelişkisi hangisi lehine çözülecek?

---

### Madde 24 – `kik048-yapim-gecici-kabul-teklif` (`sozlesme_bedeli`)

**İlk bulgu:** `DATA_TeminDosyasi.sozlesme_bedeli -> sozlesmeBedeli` eşlemesi tespit edildi.

**İncelenen kaynaklar:**
- `packages/document-templates/src/templates/kik048-yapim-gecici-kabul-teklif/data.mapping.ts:3-25`
- `packages/document-templates/src/templates/kik048-yapim-gecici-kabul-teklif/Kik048YapimGeciciKabulTeklif.template.tsx:25, 150`
- `packages/database/src/tables/DATA_TeminDosyasi.ts:1-369`
- `packages/database/src/tables/DATA_IhaleDosyasi.ts:107`
- `packages/document-templates/src/resolver/helpers/resolveSingleColumn.ts:348-350`

**Doğrulama:** **Şema-mapping çelişkisi doğrulandı!** `sozlesme_bedeli` ve `sozlesme_tarihi` sütunları `DATA_TeminDosyasi` tablosunda **YOKTUR** (yalnız `DATA_IhaleDosyasi`'de bulunur). `resolveSingleColumn.ts:348-350` SQLite `no such column` hatasını yakalayıp `""` döndürür; şablon taze yüklemede boş bedel basar (ancak snapshot'ta elle girilmişse `sozlesmeBedeli` dolu kalır).

**Durum:** `ÇELİŞKİLİ`

**Mimari etkisi:** İş kuralı olarak yapım kabul belgeleri sözleşme/teklif tutarına bağlıdır; ancak mevcut DB sorgusu kırık olduğu için canlı veriden otomatik hesaplanmaz.

**Önerilen karar:** `change-impact` defterinde `kik048` için `derived (unverified / schema-gap)` uyarısı ile `miktar`, `birim`, `kdv`, `delete` değişikliklerinde `high`/`critical` (snapshot varsa) raporla.

**Açık soru:** `kik048..051` mapping'leri `DATA_TeminDosyasi.yaklasik_maliyet` veya kazanan `DATA_TeminFirma.teklif_toplami` kaynağına mı bağlanacak?

---

### Madde 25 – `kik049-yapim-gecici-kabul-tutanagi` (`sozlesme_bedeli`)

**İlk bulgu:** `DATA_TeminDosyasi.sozlesme_bedeli -> sozlesmeBedeli` eşlemesi tespit edildi.

**İncelenen kaynaklar:**
- `packages/document-templates/src/templates/kik049-yapim-gecici-kabul-tutanagi/data.mapping.ts:3-21`
- `packages/document-templates/src/templates/kik049-yapim-gecici-kabul-tutanagi/Kik049YapimGeciciKabulTutanagi.template.tsx:26, 147`
- `packages/database/src/tables/DATA_TeminDosyasi.ts:1-369`

**Doğrulama:** Madde 24 ile aynı şema-mapping çelişkisi (`DATA_TeminDosyasi.sozlesme_bedeli` mevcut değil → `""`).

**Durum:** `ÇELİŞKİLİ`

**Mimari etkisi:** Madde 24 ile aynı.

**Önerilen karar:** Madde 24 ile aynı (`derived`, `schema-gap` notuyla snapshot bazlı koruma).

**Açık soru:** Madde 24 ile aynı.

---

### Madde 26 – `kik050-yapim-kesin-kabul-teklif` (`sozlesme_bedeli`)

**İlk bulgu:** `DATA_TeminDosyasi.sozlesme_bedeli -> sozlesmeBedeli` eşlemesi tespit edildi.

**İncelenen kaynaklar:**
- `packages/document-templates/src/templates/kik050-yapim-kesin-kabul-teklif/data.mapping.ts:3-20`
- `packages/document-templates/src/templates/kik050-yapim-kesin-kabul-teklif/Kik050YapimKesinKabulTeklif.template.tsx:25, 143`
- `packages/database/src/tables/DATA_TeminDosyasi.ts:1-369`

**Doğrulama:** Madde 24 ile aynı şema-mapping çelişkisi (`DATA_TeminDosyasi.sozlesme_bedeli` mevcut değil → `""`).

**Durum:** `ÇELİŞKİLİ`

**Mimari etkisi:** Madde 24 ile aynı.

**Önerilen karar:** Madde 24 ile aynı.

**Açık soru:** Madde 24 ile aynı.

---

### Madde 27 – `kik051-yapim-kesin-kabul-tutanagi` (`sozlesme_bedeli`)

**İlk bulgu:** `DATA_TeminDosyasi.sozlesme_bedeli -> sozlesmeBedeli` eşlemesi tespit edildi.

**İncelenen kaynaklar:**
- `packages/document-templates/src/templates/kik051-yapim-kesin-kabul-tutanagi/data.mapping.ts:3-21`
- `packages/document-templates/src/templates/kik051-yapim-kesin-kabul-tutanagi/Kik051YapimKesinKabulTutanagi.template.tsx:26, 150`
- `packages/database/src/tables/DATA_TeminDosyasi.ts:1-369`

**Doğrulama:** Madde 24 ile aynı şema-mapping çelişkisi (`DATA_TeminDosyasi.sozlesme_bedeli` mevcut değil → `""`).

**Durum:** `ÇELİŞKİLİ`

**Mimari etkisi:** Madde 24 ile aynı.

**Önerilen karar:** Madde 24 ile aynı.

**Açık soru:** Madde 24 ile aynı.

---

### Madde 28 – `harcama-pusulasi` TSX kalem/tablo referansı (`template.tsx:51`) ve gizli maliyet bağı

**İlk bulgu:** `data.mapping.ts` içinde `DATA_TeminKalem` yok ancak `HarcamaPusulasi.template.tsx:51` kalem/tablo alanlarını referanslıyor.

**İncelenen kaynaklar:**
- `packages/document-templates/src/templates/harcama-pusulasi/data.mapping.ts:3-39`
- `packages/document-templates/src/templates/harcama-pusulasi/HarcamaPusulasi.template.tsx:39-58, 298-368, 413-470`
- `packages/document-templates/src/resolver/helpers/resolveSingleColumn.ts:81-82`
- `packages/document-templates/src/previewData/refreshPolicy.ts:79-91`

**Doğrulama:** **Çift bulgu / çelişki tespit edildi!**
1. **Kalem tablosu eksikliği:** `HarcamaPusulasi.template.tsx:52-58, 298-368` `data.ihtiyacKalemleri` bekler (6 sütunlu tablo + kalem sayısı `"N Kalem"`), ancak `data.mapping.ts`'de `DATA_TeminKalem` olmadığı ve `initialData` düşürüldüğü için taze yüklemede `"0 Kalem"` basar.
2. **Gizli maliyet bağımlılığı:** `data.mapping.ts:16-20` `tutar: { tablo: 'DATA_TeminDosyasi', sutun: 'odenek_tutari' }` tanımlar ve `resolveSingleColumn.ts:81-82` bunu **`DATA_TeminDosyasi.yaklasik_maliyet`** sütununa çevirir! Böylece `HarcamaPusulasi.template.tsx:426-470` (`Tutarı` & `Yalnız ... TL.sıdır`) gerçekte `yaklasik_maliyet`'e bağımlıdır. Ayrıca `tutar` alanı `applyRefreshPolicy` `SOURCE_FIELDS` listesinde değildir.

**Durum:** `ÇELİŞKİLİ`

**Mimari etkisi:** Aşama 1 statik taraması `odenek_tutari → yaklasik_maliyet` yönlendirmesini görmemişti; gerçekte `harcama-pusulasi` kesin olarak **türetilmiş maliyet bağımlısı**dır ve TSX sözleşmesi gereği kalem tablosu da bekler.

**Önerilen karar:** `harcama-pusulasi`'nı `derived` maliyet (`miktar`, `birim`, `kdv`, `delete`, `create`) + snapshot kalem riski kapsamında `critical` olarak kaydet.

**Açık soru:** `harcama-pusulasi/data.mapping.ts`'ye `DATA_TeminKalem` eklenecek mi?

---

### Madde 29 – `odeme-yazisi` ek export: `OdemeEmriBelgesiMapping`

**İlk bulgu:** Aynı dosyada `OdemeEmriBelgesiMapping` export'u bulundu.

**İncelenen kaynaklar:**
- `packages/document-templates/src/templates/odeme-yazisi/data.mapping.ts:36-87`
- `packages/document-templates/src/constants/all-templates.mapping.ts:50, 108`
- `packages/document-templates/src/registry.ts:1033`

**Doğrulama:** Yerel `OdemeEmriBelgesiMapping` **ölü koddur (0 import)** ve `DATA_TeminKalem` içermez. `registry.ts:1033` `'odeme-emri-belgesi'` alias'ını `muayene_kabul_komisyonu`'na yönlendirir (büyük ihtimalle hatalı eski alias).

**Durum:** `DOĞRULANDI` *(yerel export ölü)*

**Mimari etkisi:** `odeme-yazisi` ana mapping'i `DATA_TeminKalem` veya `yaklasik_maliyet` okumaz; ancak ödeme aşamasında snapshot'a girilmiş tutar varsa ödeme tutarsızlığı doğurabilir.

**Önerilen karar:** Yerel `OdemeEmriBelgesiMapping`'i kapsam dışı bırak; `odeme-yazisi` şablonunu yalnız ödeme aşaması (`Irreversible` veya manuel snapshot) bağlamında değerlendir.

**Açık soru:** `odeme-yazisi/data.mapping.ts` ileride `net_odenen` / `yaklasik_maliyet` okumaya başlayacak mı?

---

### Madde 30 – `dogrudan-temin-dosyasi` (Dosya Kapağı) maliyet alanları ve nullish-coalescing bug'ı

**İlk bulgu:** `yaklasik_maliyet`, `sozlesme_bedeli -> sozlesmeBedeli`, `sozlesme_bedeli -> toplamTutar` eşlemeleri tespit edildi.

**İncelenen kaynaklar:**
- `packages/document-templates/src/templates/dogrudan-temin-dosyasi/data.mapping.ts:10-70`
- `packages/document-templates/src/templates/dogrudan-temin-dosyasi/DogrudanTeminDosyasi.template.tsx:149-176`
- `packages/database/src/tables/DATA_TeminDosyasi.ts:1-369`
- `packages/document-templates/src/resolver/helpers/resolveSingleColumn.ts:348-350`

**Doğrulama:** **Şema + template bug çelişkisi doğrulandı!**
- `DATA_TeminDosyasi.yaklasik_maliyet` gerçekten okunur.
- Ancak `sozlesme_bedeli` (ve `tarih`, `usul`, `kazanan_firma_adi`, `kazanan_firma_vkn`, `kdv_orani`) `DATA_TeminDosyasi` tablosunda **YOKTUR** → `resolveSingleColumn` `""` döndürür.
- `DogrudanTeminDosyasi.template.tsx:149` `data?.sozlesmeBedeli ?? data?.toplamTutar ?? data?.yaklasikMaliyet` ifadesini kullandığı için boş string `""` nullish değildir → kısa devre yapıp `0,00 ₺` basar ve `yaklasikMaliyet` fallback'ine hiç düşmez!

**Durum:** `ÇELİŞKİLİ`

**Mimari etkisi:** Tasarım niyeti itibarıyla Dosya Kapağı `yaklasik_maliyet` ve KDV toplamına bağımlıdır (snapshot veya bug düzeltildiğinde doğrudan etkilenir).

**Önerilen karar:** `dogrudan-temin-dosyasi`'nı `derived` maliyet bağımlısı (`miktar`, `birim`, `kdv`, `severity: 'medium'`) olarak kaydet ve `template.tsx:149` / `data.mapping.ts` bug'ını ayrı teknik borç olarak not düş.

**Açık soru:** Yok.

---

### Madde 31 – `tasinir-kayit-yetkilisi-gorusu` TSX kalem/tablo referansı

**İlk bulgu:** `data.mapping.ts`'de `DATA_TeminKalem` yok ancak `TasinirKayitYetkilisiGorusu.template.tsx:3` kalem tablosu referanslıyor.

**İncelenen kaynaklar:**
- `packages/document-templates/src/templates/tasinir-kayit-yetkilisi-gorusu/data.mapping.ts:3-10`
- `packages/document-templates/src/templates/tasinir-kayit-yetkilisi-gorusu/TasinirKayitYetkilisiGorusu.template.tsx:3, 83-92, 240-244`

**Doğrulama:** Bileşen gerçekten `data.ihtiyacKalemleri` üzerinden sayfalanmış `DocumentTable` çizer; ancak kendi `data.mapping.ts` dosyası `DATA_TeminKalem` tanımlamamıştır ve Madde 32'de görüldüğü gibi `registry.ts`'de kayıtlı değildir.

**Durum:** `DOĞRULANDI`

**Mimari etkisi:** Kayıtlı akışta erişilemese de eski snapshot'ta veya doğrudan bileşen çağrısında kalem bağımlıdır.

**Önerilen karar:** Madde 32 ile birlikte değerlendir: registry'ye eklenene kadar `unknown` / temkinli kapsamda tut veya `tasinir-kayit-yetkilisi-gorusu` için doğrudan kalem tanımı ekleyip "pasif/kayıt dışı" olarak işaretle.

**Açık soru:** Madde 32 ile ortak.

---

### Madde 32 – `tasinir-kayit-yetkilisi-gorusu` `templateRegistry`'de kayıtlı değil

**İlk bulgu:** Klasör ve `data.mapping.ts` mevcut ama `registry.ts` içinde kayıtlı değil.

**İncelenen kaynaklar:**
- `packages/document-templates/src/registry.ts` (tamamı tarandı — kayıt yok)
- `packages/document-templates/src/index.ts:141-142`
- `packages/document-templates/src/constants/template-constants.ts:56-62`
- `apps/temin360-desktop/src/renderer/src/screens/dosya/components/DocumentPreviewModalV3/templateResolver.ts:55, 78, 157`
- `packages/document-engine/src/DocumentEngine.ts:320-349`

**Doğrulama:** Üretim akışında **kullanılamıyor**: `resolveTemplateConfig('tasinir-kayit-yetkilisi-gorusu')` sessizce `ihtiyac_listesi`'ne düşer; `DocumentEngine.resolveKey` `InvalidTemplateKeyError` fırlatır (yalnız diskte/DB'de önceden kalmış snapshot varsa `DocumentEngine.ts:331` snapshot kurtarma yoluna girer).

**Durum:** `DOĞRULANDI`

**Mimari etkisi:** DB'de bu `sablon_kodu` ile eski bir snapshot bulunursa Aşama 2'nin "tanımsız şablon → `severity: 'unknown'`" temkinli kuralı devreye girer.

**Önerilen karar:** Üretimde aktif olmadığı için Aşama 2 registry'sine opsiyonel/kayıt-dışı notuyla ekle veya bilinmeyen şablon kuralına (`severity: 'unknown'`) bırak.

**Açık soru:** `tasinir-kayit-yetkilisi-gorusu` ileride `templateRegistry`'ye kaydedilecek mi yoksa kaldırılacak mı?

---

### Madde 33 – `teknik-sartname` `templateRegistry`'de kayıtlı değil

**İlk bulgu:** Klasör ve `DATA_TeminKalem` kullanan `data.mapping.ts` mevcut ama `registry.ts` içinde kayıtlı değil.

**İncelenen kaynaklar:**
- `packages/document-templates/src/templates/teknik-sartname/data.mapping.ts:1-25` (`DATA_TeminKalem` `:8-13`)
- `packages/document-templates/src/registry.ts` (kayıt yok)
- `packages/document-templates/src/resolver/helpers/resolveTableArray.ts:298`
- `packages/document-templates/src/constants/template-constants.ts:65-70`
- `apps/temin360-desktop/src/renderer/src/screens/dosya/components/DocumentPreviewModalV3/templateResolver.ts:55, 78, 157`

**Doğrulama:** `teknik-sartname/data.mapping.ts` açıkça `DATA_TeminKalem` kullanır ve `resolveTableArray.ts:298`'de özel olarak tanınır; buna karşın `registry.ts`'de kayıtlı olmadığı için `resolveTemplateConfig('teknik-sartname')` sessizce `ihtiyac_listesi`'ne düşer ve `DocumentEngine.resolveKey` hata fırlatır.

**Durum:** `DOĞRULANDI`

**Mimari etkisi:** Kalem `aciklama` ve `kalem_adi` değişikliklerinin birincil tüketicisi olması beklenen şablon şu an kayıt dışı; eski snapshot varsa `unknown` veya doğrudan kalem bağımlısı olarak yakalanmalı.

**Önerilen karar:** `change-impact` defterinde `teknik-sartname`'yi (`kalem_adi`, `aciklama`, `miktar`, `birim` — `severity: 'high'`, durum: `unregistered-in-document-templates`) olarak tanımla; böylece snapshot varsa veya ileride kaydedildiğinde tam isabetle çalışır.

**Açık soru:** `teknik-sartname` ayrı bir görevde `templateRegistry`'ye kaydedilecek mi?

---

### Madde 34 – `tasinir-islem-fisi` alias ve `ancillary-mappings.ts` çelişkisi

**İlk bulgu:** `registry.ts:1032` `"tasinir-islem-fisi"` alias'ını `muayene_kabul_komisyonu`'na yönlendirirken `ancillary-mappings.ts`'de ayrı `TasinirIslemFisiMapping` (`DATA_TeminKalem` bağımlı) tanımlı.

**İncelenen kaynaklar:**
- `packages/document-templates/src/registry.ts:1032, 1084`
- `packages/document-templates/src/constants/ancillary-mappings.ts:3-16, 114-116`
- `apps/temin360-desktop/src/renderer/src/screens/dosya/sub-screens/DosyaAsamalari/components/KabulVeOdeme/components/KabulAsamalariTimeline.tsx:259`
- `apps/temin360-desktop/src/renderer/src/screens/dosya/sub-screens/DosyaAsamalari/components/KabulVeOdeme/useKabulVeOdemeData.ts:426, 436`

**Doğrulama:** **Gerçek üretim çelişkisi doğrulandı!**
- `packages/document-templates/src/templates/` altında `tasinir-islem-fisi` React bileşeni **YOKTUR**.
- `KabulAsamalariTimeline.tsx:259` üzerinde **canlı tıklanabilir bir buton** `onOpenPreview('tasinir-islem-fisi')` çağırır.
- Çalışma zamanında `resolveTemplateConfig('tasinir-islem-fisi')` → `REGISTRY_LOOKUP['tasinir-islem-fisi']` → **`muayene_kabul_komisyonu`** bileşenini ve onun mapping'ini açar; `ANCILLARY_MAPPINGS['tasinir-islem-fisi']` hiç kullanılmaz!
- Öte yandan gerçek TİF verisi SQLite `DATA_TIF` + `DATA_TIF_Kalem` tablolarındadır (`DATA_TIF_Kalem.temin_kalem_id` ile doğrudan kalem bağlıdır — bkz. Madde 2).

**Durum:** `ÇELİŞKİLİ`

**Mimari etkisi:** TİF belgesi şablon tarafında yanlış yönlense de iş kuralı ve `DATA_TIF_Kalem` açısından mal alımı kalemlerine (`kalem_adi`, `miktar`, `birim`, `tasinir_kodu`) doğrudan bağımlıdır ve onaylandığında `Irreversible` (`stock-posted`) kapsamındadır.

**Önerilen karar:** `change-impact` motorunda `tasinir-islem-fisi` şablon anahtarını `muayene_kabul_komisyonu` ile karıştırma; bağımsız canonical anahtar `tasinir-islem-fisi` (`DATA_TeminKalem` + `DATA_TIF_Kalem` bağımlı, `critical`) olarak tut ve `registry.ts:1032` yönlendirme hatasını ayrı düzeltme kalemi olarak raporla.

**Açık soru:** `tasinir-islem-fisi` için ayrı React şablon bileşeni geliştirilip `registry.ts:1032` düzeltilecek mi?

---

### Madde 35 – `ihale-kapagi` maliyet bağımlılığı ve alias öncelik çelişkisi

**İlk bulgu:** `ancillary-mappings.ts` içindeki `IhaleKapagiMapping` `DATA_TeminDosyasi.yaklasik_maliyet` okuyor.

**İncelenen kaynaklar:**
- `packages/document-templates/src/constants/ancillary-mappings.ts:18-45, 117-119`
- `packages/document-templates/src/registry.ts:1022-1025, 1084`
- `packages/document-templates/src/constants/template-constants.ts:262-264`

**Doğrulama:** **Alias öncelik çelişkisi doğrulandı!**
- `getTemplateMapping('ihale-kapagi')` (`registry.ts:1084`) önce `ANCILLARY_MAPPINGS` baktığı için `IhaleKapagiMapping` (`yaklasik_maliyet` okuyan) döndürür.
- `resolveTemplateKey('ihale-kapagi')` (`registry.ts:1022`) ise **`dogrudan_temin_dosyasi`** anahtarını döndürür.
- Her iki yolda da hedef dosya kapağı `yaklasik_maliyet`'e bağımlıdır.

**Durum:** `BELİRSİZ` *(hangi mapping'in otorite kabul edileceği belirsiz — ikisi de `dogrudan-temin-dosyasi` dosya kapağına çıkıyor)*

**Mimari etkisi:** `ihale-kapagi` ve `dosya-kapagi` alias'ları `dogrudan-temin-dosyasi` altında tekilleştirildiğinde çelişki etki analizini bozmaz.

**Önerilen karar:** Etki analizinde `ihale-kapagi` / `kapak` / `dosya-kapagi` alias'larını canonical `dogrudan-temin-dosyasi` (`derived` maliyet bağımlılığı) altında topla.

**Açık soru:** `ANCILLARY_MAPPINGS['ihale-kapagi']` kaldırılıp tamamen `dogrudan-temin-dosyasi` mapping'ine mi devredilecek?

---

## Ek: `registry.ts` vs Klasör & Alias İsim Farklılıkları Özeti (Bölüm 3.8)

| Farklılık | Gerçek Kaynaklar | Etki Analizi Canonical Anahtarı |
| --- | --- | --- |
| `luzum_onay_eki` (registry key) vs `luzum-muzekkeresi-onay-eki` (klasör & `id`) | `registry.ts:193-194`, `sourceResolvers.ts:24`, `registerTeminTemplates.ts:159-165` | `luzum-muzekkeresi-onay-eki` (alias: `luzum_onay_eki`) |
| `dogrudan-temin-sonuc-onay-belgesi` (kayıtlı entry) vs `dogrudan-temin-onay-belgesi` (klasör) | `registry.ts:599-621`, `useSiparisDocumentOpener.ts:90-105` | `dogrudan-temin-sonuc-onay-belgesi` (ayrı canonical anahtar) |
| `hakedis-raporu` ikili alias çelişkisi | `registry.ts:1031` (`muayene_kabul_komisyonu`) vs `TemplateRegistry.ts:58-66` (`muayene-kabul-tutanagi`) | Temkinli olarak `muayene-kabul-tutanagi` (veya `unknown`) |
| `ihale-kapagi` / `kapak` ikili alias çelişkisi | `ancillary-mappings.ts:117-119` vs `registry.ts:1022-1025` (`dogrudan_temin_dosyasi`) | `dogrudan-temin-dosyasi` |
| 6 eski alias'ın `muayene_kabul_komisyonu`'na yönlenmesi | `registry.ts:1028-1033` (`ihale-komisyon-karari`, `hizmet-isleri-kabul-*`, `hakedis-raporu`, `tasinir-islem-fisi`, `odeme-emri-belgesi`) | `tasinir-islem-fisi` ve `hakedis-raporu` ayrı ele alınmalı; diğerleri temkinli `unknown` veya kendi hedeflerine ayrılmalı |
| `V2_TEMPLATES_MAP` ölü harita | `DocumentPreviewModalV3/constants.ts:4-62` (0 import) | Yok sayılmalı |
