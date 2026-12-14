# TEMİN 360 — P0 Veri Doğruluğu ve Belge Üretim Tutarlılığı Uygulama Raporu

**Tarih:** 2026-12-14  
**Branch:** `fix/p0-data-integrity-and-document-consistency`  
**Temel Commit:** `d6a68e18` (`release/v1.0.0-rc.91`)

---

## 1. Tespit Edilen Problemler

1. **Template Mapping Eksikleri (Sessiz Veri Kırpılması):**
   - `projectTemplateData` (`documentNormalizer.ts:723`) `BASE_TEMPLATE_KEYS` + ilgili şablonun `data.mapping.ts` anahtarları dışındaki her alanı sessizce eliyordu.
   - 29 kayıtlı şablonun taranmasında **26 şablonda** JSX/hook tarafından doğrudan okunan kritik alanların (`muayeneKomisyonu`, `fiyatKomisyonu`, `alimTuru`, `sonTeklifTarihi`, `teslimGunu`, `olurTarihi`, `yukleniciFirma`, `faturaNo`, `odenekTertibi` vb.) `data.mapping.ts` dışında kaldığı tespit edildi.
   - Ayrıca `DocumentLayout.tsx`'in okuduğu `ekstraBosluk`, çoklu sayfa `middlePageLimit`/`lastPageLimit`, `tableFontSize`, `olurBaslik`/`olurGoster`, `alimTuru`/`tur`, `detsisNo` ortak çekirdek listesinde (`BASE_TEMPLATE_KEYS`) yoktu ve `VARIANT_ITEM_PRESERVE_KEYS` içinden hesaplanmış kalem/komisyon alt alanları (`birimFiyat`, `toplamTutar`, `firmaFiyatlari`, `ad_soyad`, `gorev` vb.) eksik olduğu için tablo alt satırları kırpılabiliyordu.
2. **Önizleme vs PDF/DOCX/Yazdır Veri Ayrışması:**
   - `DocumentPreviewCanvas` `projectTemplateData` uygularken; `DocumentRenderer.tsx`, `DocumentEngine.compileHtml` ve `previewExportUtils.ts` (`compileDocumentHtml`) ham/projeksiyonsuz veri geçiriyordu (`DosyaEvrakAkisi` ve `rota-yonetimi` dahil).
3. **Snapshot Kalem Geri-Ezme ve Kimlik Eşleşme Hatası:**
   - `DocumentEngine.loadOrCreateDocument` (`DocumentEngine.ts:435-453`) içinde `smartMergeDocumentData` çalıştıktan sonra `kalemler` ve `ihtiyacKalemleri` dizileri eski snapshot dizisine geri eziliyordu; bu nedenle toplam tutar güncellenirken kalem satırları eski kalıyordu.
   - `smartMerge.ts` içindeki `isSameItem`, farklı `id`'ye sahip iki kalemde (`id: 2` silinip `id: 3` aynı `siraNo: 2` ile eklendiğinde) `siraNo` üzerinden yanlış eşleşme yapıp silinen kalemin `id`'sini koruyordu.
   - `DEFAULT_SOURCE_PRIORITY_FIELDS` içinde kalem adı ve kod alanları (`malzemeAdi`, `kalemAdi`, `pozNo`, `hizmetKodu`, `tasinirKodu`) yoktu.
4. **Personel & Komisyon Snapshot Senkronizasyonu ve Kilit Koruması:**
   - `DocumentEngine.loadOrCreateDocument` kilitsiz taslaklarda personel unvan ve komisyon güncellemelerini senkronize etmiyordu.
   - `syncDossierCommissionSnapshots` (`syncCommissionSnapshots.ts`) `snapshot.locked === true` kontrolü yapmadan tüm snapshot'ları güncelliyordu.
5. **Hatalı KİK Limiti ve Mükerrer Finansal Hesaplar:**
   - `bkmybsDataService.ts:471` sabit ve bayat `864500` / `288100` limitleri ile JS float `Math.round(x * 0.1)` kullanıyordu (Resmî Gazete 2025/1: `800.366` / `266.618`, 2026/1: `1.021.827` / `340.391` yerine).
   - `yapimVePersonelUtils.ts`, `dossierPriceSyncService.ts` ve `invoiceFinancials.ts` çekirdekte mevcut kuralları JS float ile tekrar ediyordu.

---

## 2. Yapılan Düzeltmeler

- **`BASE_TEMPLATE_KEYS` & `VARIANT_ITEM_PRESERVE_KEYS` Tamamlandı:** Tüm A4 şablonlarının ortak sayfa düzeni/alım türü anahtarları (`ekstraBosluk`, `tableFontSize`, `middlePageLimit`, `lastPageLimit`, `olurBaslik`, `olurGoster`, `alimTuru`, `tur`, `detsisNo`) ve hesaplanmış kalem/komisyon alt anahtarları koruma altına alındı.
- **26 Şablonun `data.mapping.ts` Sözleşmeleri Tamamlandı:** Şablona özel alanlar genel şemaya taşınmadan yalnızca ilgili şablonun kendi `data.mapping.ts` dosyasına eklendi.
- **Ortak Projeksiyon Katmanı Tekilleştirildi:** `DocumentDefinition.dataMapping` kontratı eklendi; `registerTeminTemplates.ts` tüm şablonların `dataMapping` tanımını kayıt defterine bağladı; `DocumentRenderer.tsx`, `DocumentEngine.compileHtml` ve `previewExportUtils.ts` (`compileDocumentHtml`) tek noktadan `projectTemplateData` uygular hale getirildi.
- **Snapshot Kalem ve Personel/Komisyon Senkronu Düzeltildi:**
  - `DocumentEngine.loadOrCreateDocument` içindeki eski kalem geri-ezme bloğu kaldırıldı.
  - `smartMerge.ts`'de `isSameItem` birincil `id` uyuşmazlığında `siraNo` fallback'ine düşmeyecek şekilde düzeltildi; kalem adı/kod alanları `DEFAULT_SOURCE_PRIORITY_FIELDS`'e eklendi; manuel `ozelligi` koruması muhafaza edildi.
  - `overwritePersonnel: 'titles-and-commissions'` modu eklendi: kilitsiz snapshot açılışında komisyon kadroları ve aynı personelin değişen unvanı güncellenirken kullanıcının elle değiştirdiği personel adları korunur.
  - `syncDossierCommissionSnapshots` içine `parsed.snapshot?.locked === true` kilit koruması eklendi.
- **KİK Limitleri ve Finans Hesapları `@temin360/direct-procurement-core`'a Bağlandı:**
  - `bkmybsDataService.ts`: `md22dLimiti`, `KIK_LIMIT_DONEMLERI`, `denetleYuzde10Siniri`, `Money`.
  - `yapimVePersonelUtils.ts`: `denetleYuzde10Siniri`, `Money`.
  - `dossierPriceSyncService.ts`: `PRICING_BASIS_ORTALAMA`, `PRICING_BASIS_EN_DUSUK`, `normalizePricingBasis`.
  - `invoiceFinancials.ts`: BigInt kuruş tabanlı `Money` (`mulRate`, `plus`, `minus`).

---

## 3. Değiştirilen Dosyalar

### `@worksuite-360/document-engine`
- `packages/document-engine/src/types/contracts.ts`
- `packages/document-engine/src/adapters/documentNormalizer.ts`
- `packages/document-engine/src/mergers/smartMerge.ts`
- `packages/document-engine/src/DocumentEngine.ts`
- `packages/document-engine/src/DocumentRenderer.tsx`
- `packages/document-engine/src/__tests__/p0DataIntegrity.test.ts` *(yeni)*

### `@temin360/document-templates`
- `packages/document-templates/src/engine/registerTeminTemplates.ts`
- 26 şablonun `data.mapping.ts` dosyası (bkz. Bölüm 5)
- `packages/document-templates/src/__tests__/p0TemplateMappingCoverage.test.ts` *(yeni)*

### `apps/temin360-desktop`
- `apps/temin360-desktop/src/renderer/src/screens/dosya/components/DocumentPreviewModalV3/hooks/helpers/previewExportUtils.ts`
- `apps/temin360-desktop/src/renderer/src/services/commission/syncCommissionSnapshots.ts`
- `apps/temin360-desktop/src/renderer/src/services/finance/bkmybsDataService.ts`
- `apps/temin360-desktop/src/renderer/src/utils/ihale/yapimVePersonelUtils.ts`
- `apps/temin360-desktop/src/renderer/src/services/dossier/dossierPriceSyncService.ts`
- `apps/temin360-desktop/src/renderer/src/screens/bkmybs-mali-yonetim/utils/invoiceFinancials.ts`
- `apps/temin360-desktop/src/renderer/src/services/finance/__tests__/p0CoreFinancialConsistency.test.ts` *(yeni)*

---

## 4. Kullanılan Core Fonksiyonları (`@temin360/direct-procurement-core`)

- `md22dLimiti` & `KIK_LIMIT_DONEMLERI` (Resmî Gazete 2025/1 ve 2026/1 parasal limitleri)
- `denetleYuzde10Siniri` (4734 Md. 62/ı muhafazakâr aşağı yuvarlama tavan kontrolü)
- `Money` (`Money.fromTL`, `Money.ZERO`, `mulRate`, `plus`, `minus`)
- `PRICING_BASIS_ORTALAMA`, `PRICING_BASIS_EN_DUSUK`, `normalizePricingBasis`

---

## 5. Düzeltilen Template'ler (26 Şablon)

`arastirma-mektubu`, `birim-fiyat-teklif-mektubu`, `butce-sorgusu`, `dogrudan-temin-dosyasi`, `dogrudan-temin-onay-belgesi`, `dogrudan-temin-sozlesmesi`, `fiyat-arastirma-mektubu`, `harcama-pusulasi`, `harcama-talimati`, `ihtiyac-listesi`, `ihtiyac-talep-formu`, `kabul-edilen-teklif`, `kik048-yapim-gecici-kabul-teklif`, `kik049-yapim-gecici-kabul-tutanagi`, `kik050-yapim-kesin-kabul-teklif`, `kik051-yapim-kesin-kabul-tutanagi`, `komisyon-gorevlendirme-onayi`, `luzum-muzekkeresi`, `luzum-muzekkeresi-onay-eki`, `luzum-muzekkeresi-teslim-tesellum`, `muayene-kabul-komisyonu-gorevlendirmesi`, `muayene-kabul-tutanagi`, `odeme-yazisi`, `piyasa-fiyat-arastirma-gorevlendirmesi`, `son-alim-fiyat-cetveli`, `sozlesmeye-davet`.

---

## 6. Preview / PDF / DOCX / Print Veri Akışının Son Durumu

| Çıktı Yolu | Veri Projeksiyonu | Durum |
|---|---|---|
| `DocumentPreviewCanvas` (Modal & Inline) | `projectTemplateData` + `DocumentRenderer` | Tek sözleşme |
| `compileDocumentHtml` (PDF / DOCX / Yazdır) | `projectTemplateData` + `DocumentRenderer` | Tek sözleşme |
| `DocumentEngine.compileHtml` (Motor HTML) | `projectTemplateData` (`definition.dataMapping`) | Tek sözleşme |
| `DosyaEvrakAkisi` & `rota-yonetimi` | `DocumentRenderer` (`definition.dataMapping`) | Tek sözleşme |
| `saveDocumentToDb` (`DATA_TeminBelgeSnapshot`) | `projectTemplateData` + `normalizeDocumentForStorage` | Tek sözleşme |

---

## 7. Snapshot Senkronizasyonunun Son Durumu

- **Kilitsiz snapshot açılışı (`!snapshot.locked`):** `DocumentEngine.loadOrCreateDocument`, `smartMergeDocumentData(..., { overwritePersonnel: 'titles-and-commissions' })` çalıştırır; yeni eklenen/silinen/adı veya miktarı değişen kalemler, güncel toplamlar, güncel komisyon kadroları ve aynı personelin değişen unvanı yansır; kullanıcının manuel notları, özel kalem özellikleri ve elle değiştirdiği personel isimleri korunur.
- **Kilitli snapshot (`snapshot.locked === true`):** Hem `DocumentEngine.loadOrCreateDocument` hem `syncDossierCommissionSnapshots` tarafından değiştirilmez.

---

## 8. KİK Limit ve Finansal Hesaplama Düzeltmeleri

- `bkmybsDataService.ts`'teki hatalı `864500` / `288100` sabitleri kaldırılarak `md22dLimiti` (2025/1: `800.366`/`266.618`, 2026/1: `1.021.827`/`340.391`) ve `denetleYuzde10Siniri` bağlandı.
- `yapimVePersonelUtils.ts` (`denetleButceYuzdeOnSiniri`), `dossierPriceSyncService.ts` (`normalizeHesaplamaEsasi`) ve `invoiceFinancials.ts` (`calculateInvoiceFinancials`) doğrudan `@temin360/direct-procurement-core` fonksiyonlarına/BigInt `Money` yapısına bağlandı.
- *Mevzuat notu:* `parametreDeposu.ts` ve `usulBelirleyici.ts` içindeki kullanıcı tarafından özelleştirilebilen/tarihsel parametre ekranları P0 kapsamında tahminle değiştirilmedi; P2 konsolidasyonunda core limit dönemleriyle entegre edilmesi önerilir.

---

## 9. Eklenen Testler

1. `packages/document-engine/src/__tests__/p0DataIntegrity.test.ts` (3 test):
   - Kalem ekleme/silme/miktar/ad değişikliği + personel unvan & komisyon senkronu + manuel not/özellik koruması
   - Kilitli (`snapshot.locked: true`) snapshot koruması
   - `DocumentRenderer` (Preview) ile `DocumentEngine.compileHtml` (PDF) projeksiyon eşitliği
2. `packages/document-templates/src/__tests__/p0TemplateMappingCoverage.test.ts` (2 test):
   - 29/29 kayıtlı şablonun `dataMapping` doğrulaması
   - 5 kritik şablonda alan koruma ve alakasız alan eleme testi
3. `apps/temin360-desktop/src/renderer/src/services/finance/__tests__/p0CoreFinancialConsistency.test.ts` (4 test):
   - `calculateKikKotaFromData` ↔ core `md22dLimiti` & `denetleYuzde10Siniri` eşitliği
   - `denetleButceYuzdeOnSiniri` ↔ core `denetleYuzde10Siniri` eşitliği
   - `calculateInvoiceFinancials` BigInt `Money` kuruş hassasiyeti
   - `syncDossierCommissionSnapshots` kilitli snapshot koruması

---

## 10. Test Sonuçları

| Paket / Komut | Sonuç |
|---|---|
| `packages/document-engine` (`npx vitest run`) | **5/5 dosya, 26/26 test GEÇTİ** |
| `packages/direct-procurement-core` (`src/domain/kik` vitest) | **2/2 dosya, 15/15 test GEÇTİ** |
| `packages/document-templates` (`stage5DocumentLifecycle` + `snapshot` + `p0TemplateMappingCoverage`) | **3/3 dosya, 20/20 test GEÇTİ** |
| `apps/temin360-desktop` (`p0CoreFinancialConsistency` + `dossierPriceSyncService`) | **2/2 dosya, 12/12 test GEÇTİ** |
| `apps/temin360-desktop` (`DocumentEngineIntegration.test.ts`) | **1/1 dosya, 10/10 test GEÇTİ** |
| `apps/temin360-desktop` (`typecheck:web` & `typecheck:node`) | **0 hata** |
| `packages/document-engine` & `packages/document-templates` (`tsc --noEmit`) | **0 hata** |

---

## 11. Kalan Problemler (P0 Dışı / Sonraki Fazlar)

- `snapshot.locked = true` bayrağını belge imzalandığında / onaylandığında otomatik set eden iş akışı tetikleyicisi henüz üretim UI akışına bağlanmamıştır (altyapı artık kilitli snapshot'ı tam koruyor).
- Çoklu firma teklif mektupları (`fiyat-arastirma-mektubu`, `birim-fiyat-teklif-mektubu`) hâlâ `UNIQUE(dosya_id, sablon_kodu)` üzerinde tek satır paylaşmaktadır.
- `CiktiMerkezi.mediator.ts` içindeki 7 şablonluk eski whitelist ve kayıt dışı 2 şablon klasörü (`tasinir-kayit-yetkilisi-gorusu`, `teknik-sartname`) P2 kapsamında netleştirilmelidir.

---

## 12. P1 Performans Fazına Geçiş İçin Öneriler

1. `mappingResolver.ts` / `resolveSingleColumn.ts` içinde ön-çekilmiş `DATA_TeminDosyasi` ve `TANIM_Kurum` satırlarından doğrudan okuma yaparak belge başına 20–40 sıralı IPC SQL çağrısını 2'ye indirmek.
2. `useDocumentPreviewData.ts` içindeki `buildComparableSnapshot` çağrısını `useMemo` içine alıp `solLogo`/`sagLogo` base64 verilerini kirli-kontrol serileştirmesinden çıkarmak.
3. Aynı dosya içi şablon geçişlerinde `loadDosyaLists(dosyaId)` sonucunu önbellekleme (`commissions:changed` / `dossier:updated` ile geçersiz kılma).
4. `DATA_TeminBelge(temin_dosya_id)` üzerine `CREATE INDEX IF NOT EXISTS` eklemek.
