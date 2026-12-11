# WorkDesk 360 / TEMİN 360 — Template Hook Tekrarları, Ortak Data Resolution Altyapısı ve Koşum Yönetimi Denetimi

**Tarih:** 2026-12-06  
**Kapsam:** TEMİN 360 belge şablonları, React hook'ları, ortak veri çözümleme / normalizasyon / formatlama / sayfalama altyapısı ve koşum/log hijyeni  
**Durum:** Salt okunur mimari analiz ve fazlı geçiş planı *(bu aşamada hiçbir üretim kodu, şema, bağımlılık veya git durumu değiştirilmemiştir).*

---

## 1. Mevcut Ortak Altyapının Doğrulanmış Envanteri

Monorepo `packages/` altında 11 paket doğrulanmıştır:
`change-impact-core`, `core`, `database`, `direct-procurement-core`, `document-engine`, `document-templates`, `ecosystem-contracts`, `export`, `pdf-generator`, `template-platform`, `workflow-engine`.

> [!WARNING]
> **`@temin360/template-platform` Kullanım Durumu:** `packages/template-platform/package.json:2` içinde tanımlı olan bu paket (Handlebars runtime, `src/normalizers/{commission,company,document}.normalizer.ts`, `src/helpers/formatting/*`, `src/form-builder/*`, `src/document-designer/*`), monorepo içindeki **hiçbir aktif paket veya ekran tarafından import edilmemektedir**. Aktif belge motoru React + `@worksuite-360/document-engine` + `@temin360/document-templates` hattı üzerinde çalışmaktadır.

| # | Yetenek | Durum | Doğrulanmış Dosya, Sınıf/Fonksiyon ve Satır Aralığı | Aktif Akışta Kullanılıyor mu? |
|---|---|---|---|---|
| 1 | **Data Binding / Mapping** | **Mevcut** | `packages/document-templates/src/constants/all-templates.mapping.ts`<br>`packages/document-templates/src/resolver/types.ts` (`ProcessMapping`, `TableColumnMapping`)<br>`packages/document-templates/src/engine/resolvers/DefaultDocumentResolver.ts:36-44` | **Evet.** `DefaultDocumentResolver.resolve`, `getTemplateMapping(templateKey)` ile mapping'i alıp `TemplateResolver.resolve` üzerinden çalıştırır. |
| 2 | **Data Resolution** | **Mevcut** | `packages/document-engine/src/DocumentEngine.ts:206-256` (`resolveDocumentData`), `:304-480` (`loadOrCreateDocument`)<br>`packages/document-templates/src/resolver/TemplateResolver.ts:7-36`<br>`packages/document-templates/src/resolver/mappingResolver.ts:32-270` (`resolveTemplateData`)<br>`packages/document-templates/src/engine/resolvers/DefaultDocumentResolver.ts:22-268` | **Evet.** `apps/temin360-desktop/src/renderer/src/main.tsx:15-20` (`configureTeminEngine`) motoru kurar; `DocumentPreviewModalV3` (`sourceResolvers.ts:122`, `previewDataLoader.ts:29`) doğrudan `DocumentEngine.loadOrCreateDocument` çağırır. |
| 3 | **Schema Tabanlı Normalizasyon** | **Eksik** | `packages/document-templates/src/base.schema.ts:3-136` (`BaseTemplateSchema`)<br>`packages/document-templates/src/templates/*/*.schema.ts`<br>`packages/template-platform/src/normalizers/*` (kullanılmıyor) | **Hayır.** Zod şemaları aktif `DocumentEngine` / `DefaultDocumentResolver` / `DocumentPreviewModalV3` akışında `parse`/`safeParse` veya dönüştürücü olarak çağrılmamaktadır (yalnızca tip üretimi ve şema unit testlerinde kullanılır). |
| 4 | **Ortak Alan Alias Çözümleme** | **Mevcut** | `packages/document-engine/src/TemplateRegistry.ts:57-79` (`LEGACY_ALIASES`, `normalizeKey`)<br>`packages/document-templates/src/constants/template-constants.ts:5` (`CANONICAL_TEMPLATE_ALIASES`)<br>`packages/document-templates/src/resolver/helpers/resolveSingleColumn.ts:14-95`<br>`packages/document-templates/src/constants/tableColumns.constants.ts:71-160` (`COLUMN_ALIAS_MAP`, `resolveRowCellValue`)<br>`packages/document-templates/src/engine/resolvers/DefaultDocumentResolver.ts:52-61,186-265` | **Evet (dağınık).** Şablon kimliği, DB sütunu, tablo hücresi ve payload alias'ları farklı katmanlara dağılmış durumdadır; buna rağmen pek çok hook içinde tekrar fallback zinciri yazılmaktadır. |
| 5 | **Kurum ve Personel Provider/Resolver** | **Mevcut** | `packages/document-templates/src/header/InstitutionalHeaderProvider.ts:119-716+` (`InstitutionalHeaderProvider`, `resolveDynamicHeader`, `resolveBirimSelection`)<br>`packages/document-engine/src/DocumentEngine.ts:119-129,175-191` (`setHeaderProvider`, `resolveHeaderData`)<br>`packages/document-templates/src/resolver/helpers/resolveCommissionMembers.ts:4-150+`<br>`packages/document-templates/src/services/commissionResolver.ts:15-59` (`KOMISYON_TURLERI`, `KOMISYON_GOREVLERI`, `findMemberByCommissionRole`) | **Evet.** `registerTeminTemplates.ts:61` `InstitutionalHeaderProvider`'ı `DocumentEngine`'e bağlar; her `loadOrCreateDocument` ve `resolveDocumentData` çağrısında çalışır. |
| 6 | **Evrak Numarası Çözümleme** | **Mevcut** | `packages/document-templates/src/resolver/helpers/resolveEvrakSayisi.ts:4-45` (`formatOfficialEvrakSayisi`), `:50-199` (`resolveEvrakSayisi`) | **Evet.** `registerTeminTemplates.ts:39` ile `InstitutionalHeaderProvider.setEvrakSayisiResolver` üzerinden bağlanır ve `mappingResolver.ts:66-73,254-267` içinde çalışır. |
| 7 | **Para, Tarih ve Sayı Formatlama** | **Mevcut** | `packages/document-templates/src/utils/textHelpers.ts:109-253` (`formatCurrency`, `formatMoney`, `toIsoDate`, `toTrDate`/`formatDateTR`, `getDativeSuffix`)<br>`packages/core/src/text/turkishGrammar.ts:15-53` (`getDativeSuffix`, `withDativeSuffix`)<br>`packages/document-templates/src/resolver/helpers/resolveTableArray.ts:194-199` (`formatTR`)<br>`packages/document-templates/src/previewData/previewDataUtils.ts:6-31,74-91`<br>`packages/document-templates/src/document/sayiyiYaziyaCevir.ts` (`amountToWordsTL`) | **Evet (dağınık).** Birden fazla yerde paralel formatlayıcı mevcuttur (`formatMoney` vs `formatCurrency` vs hook içi `formatTurkishNumber` vs `formatTR`). |
| 8 | **Kalem Listesi Ortak Normalizasyonu** | **Mevcut** | `packages/document-templates/src/resolver/helpers/resolveTableArray.ts:205-596` (`:471-582` kalem/teklif normalizasyonu, `:592-595` `kalemler`/`items` alias'ları)<br>`packages/document-engine/src/mergers/smartMerge.ts:144-180` | **Kısmen hook'larla çakışıyor.** `resolveTableArray` DB'den kalemleri normalize etse de, `IhtiyacListesi`, `IhtiyacTalepFormu`, `LuzumMuzekkeresi`, `LuzumMuzekkeresiOnayEki`, `LuzumMuzekkeresiTeslimTesellum`, `PiyasaFiyatArastirmaTutanagi` ve `YaklasikMaliyetCetveli` hook'ları kendi kalem normalizasyonlarını tekrar çalıştırır. |
| 9 | **Validation** | **Kısmi** | `packages/document-engine/src/DocumentEngine.ts:78-92` (`validate`), `:498-509` (`saveDocument` içi kontrol)<br>`packages/document-templates/src/services/documentValidationService.ts:26-189` (`DocumentValidationService`)<br>`packages/document-templates/src/engine/registerTeminTemplates.ts:42-58` (`setValidator`) | **Kısmi / Devre dışı.** Motor bağlıdır ancak testler dışında `registerRule` çağrısı yoktur ve `DocumentPreviewModalV3` kaydetmede `validateBeforeSave: false` geçer (`previewExportUtils.ts:198`, `useDocumentPreviewData.ts:746`). |
| 10 | **Snapshot ve Template Veri Sürümleme** | **Kısmi** | `packages/document-engine/src/DocumentEngine.ts:304-480,485-545,586-627`<br>`packages/document-engine/src/mergers/smartMerge.ts:61-209`<br>`packages/document-templates/src/previewData/refreshPolicy.ts:140-206`<br>`apps/temin360-desktop/src/renderer/src/services/commission/syncCommissionSnapshots.ts` | **Kısmi.** Snapshot okuma/yazma, `smartMergeDocumentData` ve komisyon değişikliklerinde anlık JSON senkronizasyonu aktiftir; ancak `sablonVersiyon` tüm çağrılarda sabit `1` olarak yazılır (`DocumentEngine.ts:340,427,450,492,622`), sürüm migrasyonu yoktur. |
| 11 | **Sayfalama / İmza Alanı Hesaplama** | **Kısmi** | `packages/document-templates/src/document/DynamicPaginatedTable.tsx:10-120+` (`DEFAULT_LIMITS`, `LANDSCAPE_LIMITS`, `resolveSignatureAwareLimits`, `paginateData`) | **Kısmi.** `IhtiyacListesi` ve `IhtiyacTalepFormu` hook'ları `resolveIhtiyacListesiLimits` üzerinden kullanırken; `LuzumMuzekkeresi` statik `DEFAULT_LIMITS`, `LuzumMuzekkeresiOnayEki` sabit `15/18/12`, `LuzumMuzekkeresiTeslimTesellum` sabit `10/15/8` kullanır. |
| 12 | **Renderer'a Hazır View Model Üretimi** | **Kısmi** | `packages/document-engine/src/types/contracts.ts:197-215` (`DocumentRecord`)<br>`packages/document-templates/src/engine/renderers/DefaultDocumentRenderer.tsx:15-104`<br>`apps/temin360-desktop/.../helpers/previewDataLoader.ts:17-77`<br>`apps/temin360-desktop/.../hooks/useDocumentPreviewData.ts:242-312` (`applyDefaultRotaToFormData`)<br>`apps/temin360-desktop/.../helpers/previewExportUtils.ts:62-78` (`compileDocumentHtml`) | **Kısmi.** Tek bir saf ViewModel üreticisi yoktur; veri şekillendirme `DefaultDocumentResolver` → `previewDataLoader.ts` → `useDocumentPreviewData.ts` (`applyDefaultRotaToFormData`) → `*.hook.ts` arasında 4 katmana bölünmüştür. |

---

## 2. Aktif Kullanım Zincirleri

### A. Belge Önizleme ve Kaydetme Akışı (`DocumentPreviewModalV3`)
1. `apps/temin360-desktop/src/renderer/src/main.tsx:15-20` → `configureTeminEngine` (`registerTeminTemplates.ts`) ile `TemplateRegistry`, `DefaultDocumentResolver`, `InstitutionalHeaderProvider`, `DocumentValidationService` ve IPC `storageAdapter` motora bağlanır.
2. `useDocumentPreviewData.ts:484` → `sourceResolvers.ts:122` → `previewDataLoader.ts:29` (`loadDocumentPreviewData`) → `DocumentEngine.loadOrCreateDocument({ dosyaId, templateKey })`.
3. `DocumentEngine.loadOrCreateDocument`:
   - `InstitutionalHeaderProvider` üzerinden antet ve kurum üst verilerini (`headerData`) çözer.
   - `DATA_TeminBelgeSnapshot` kaydı varsa `DefaultDocumentResolver.resolve` (`resolveTemplateData` → `mappingResolver.ts`) ile taze DB verisini çeker ve `smartMergeDocumentData(..., { overwritePersonnel: true })` ile birleştirir.
4. `useDocumentPreviewData.ts:504` → `applyDefaultRotaToFormData` (`rotaDefaultsService.ts:405` `resolveTemplateRouteForDocument`) ile rota/slot ve canlı komisyon eklemesi yapar.
5. `DefaultDocumentRenderer.tsx` → İlgili `*.template.tsx` bileşenini render eder → Şablon kendi `use<Template>()` hook'unu çağırarak son alias, formatlama ve sayfalama dönüşümlerini yapar.

### B. PDF Üretimi ve Toplu Çıktı Akışı
- `previewExportUtils.ts:62-78` (`compileDocumentHtml`) → `DocumentEngine.compileHtml` → `@temin360/pdf-generator` (`packages/pdf-generator/src/pdfGenerator.ts:25-75`).
- Burada da aynı React şablon bileşeni ve içindeki `*.hook.ts` çalıştığı için hook içindeki her tekrar PDF çıktısını doğrudan etkiler.

---

## 3. Tüm Template ve Hook Envanteri (`packages/document-templates`)

`packages/document-templates/src/templates/` altında **31 şablon klasörü** bulunmaktadır. Bunların **13 tanesinde** özel `*.hook.ts` dosyası mevcuttur; **18 tanesinde** (`arastirma-mektubu`, `birim-fiyat-teklif-mektubu`, `butce-sorgusu`, `dogrudan-temin-dosyasi`, `dogrudan-temin-sozlesmesi`, `fiyat-arastirma-mektubu`, `harcama-pusulasi`, `kabul-edilen-teklif`, `kik048-yapim-gecici-kabul-teklif`, `kik049-yapim-gecici-kabul-tutanagi`, `kik050-yapim-kesin-kabul-teklif`, `kik051-yapim-kesin-kabul-tutanagi`, `muayene-kabul-tutanagi`, `odeme-yazisi`, `son-alim-fiyat-cetveli`, `sozlesmeye-davet`, `tasinir-kayit-yetkilisi-gorusu`, `teknik-sartname`) ayrı hook dosyası yoktur.

| # | Şablon / Hook Dosyası (Satır) | Gelen Veri & Alias Fallback | Normalizasyon / Formatlama / Default | Sayfalama / İmza | Kullanılan Ortak Servis / Helper | Hook İçi İş Mantığı & `any` Kullanımı |
|---|---|---|---|---|---|---|
| 1 | `dogrudan-temin-onay-belgesi/DogrudanTeminOnayBelgesi.hook.ts` (253) — `useDogrudanTeminOnayBelgesi` | `idareAdi \|\| kurumAdi \|\| antetSatirlari[1]`; `butceTertibi \|\| odenekTertibi \|\| butce_tertibi \|\| butceKodu \|\| kalemler[].butce_kodu`; `odenekTutari \|\| kullanilabilirOdenek \|\| yaklasikMaliyet` | Yerel `formatCurrency` wrapper (L53); `butceTertibi` string/dizi split; `customRows` desteği | Yok | `formatCurrency` (`textHelpers`) | 11 satırlık onay cetveli üretimi + select seçenek sabitleri; `Record<string, any>`, `k: any` |
| 2 | `harcama-talimati/HarcamaTalimati.hook.ts` (159) — `useHarcamaTalimati` | `muhasebeYetkilisiAdi \|\| muhasebeYetkilisi \|\| mutemetAdi`; `isTutari ?? yaklasikMaliyet`; `harcamaYetkilisiAdi \|\| onaylayanPersonelAdi \|\| baskanAdi`; `teminSekli \|\| ihaleSekli \|\| kanunMaddesi \|\| maddeNo` | Parantez temizleme (`split("(")[0]`); `getDativeSuffix`; `formatCurrency`; `evrakNo` `E-` kontrolü + `formatOfficialEvrakSayisi`; `shouldHideHeader/Footer` default `true` | Yok | `formatCurrency`, `getDativeSuffix`, `formatOfficialEvrakSayisi` | `HARCAMA_BUDGET_PRESETS`, `formatGerceklestirmeUsulu`; **`console.log(data)` (L65)**; `Record<string, any>` |
| 3 | `ihtiyac-listesi/IhtiyacListesi.hook.ts` (272) — `useIhtiyacListesi` | `ihtiyacKalemleri \|\| kalemler \|\| malzemeler \|\| items`; kalem kod/ad/tarif/birim çoklu alias'ları; `sunulacakMakamAdi \|\| sunulacakMakam`; `dosyaTarihi \|\| tarih` | Yerel `formatTurkishNumber`; `normalizeIhtiyacKalemleri`; `kdvOrani` default `"20"`; `miktar` default `1`; `dosyaKonusu = "İhtiyaç Listesi"`; `KANUN_DAYANAGI = "ilgili"` | `resolveSignatureAwareLimits` (`hasOlur`, `hasHazirlayan`) + `paginateData` | `getTemplateTableColumns`, `resolveSignatureAwareLimits`, `paginateData`, `ALIM_USULLERI`, `KANUN_MADDELERI` | `ProcessedIhtiyacKalem` (`[key: string]: any`), `Record<string, any>` |
| 4 | `ihtiyac-talep-formu/IhtiyacTalepFormu.hook.ts` (209) — `useIhtiyacTalepFormu` | `talepEdenPersonelAdi \|\| hazirlayanPersonelAdi`; `onaylayanPersonelAdi \|\| harcamaYetkilisiAdi \|\| baskanAdi`; `talepEdenBirim \|\| birimAdi \|\| ... \|\| kurum_adi`; `tarih \|\| onayaSunulanTarih \|\| dosyaTarihi` | `personelListesi` üzerinde ad-soyad eşleştirip `SelectedId` türetir; `ekler` default; `getDynamicAltNotlar` içinde birim adına manuel Türkçe yönelme eki | `resolveIhtiyacListesiLimits` (imza opsiyonsuz) + `paginateData` | `getTemplateTableColumns`, `paginateData`, `toTrDate`, `normalizeIhtiyacKalemleri`, `resolveIhtiyacListesiLimits` | `getDynamicAltNotlar`; `personelList: any[]`, `Record<string, any>` |
| 5 | `komisyon-gorevlendirme-onayi/KomisyonGorevlendirmeOnayi.hook.ts` (210) — `useKomisyonGorevlendirmeOnayi` | `baskanAdi \|\| onaylayanPersonelAdi \|\| harcamaYetkilisiAdi`; `fiyatKomisyonu \|\| gorevliler`; `muayeneKomisyonu`; `idareAdi \|\| sunulacakMakamAdi \|\| antetSatirlari[1] \|\| kurumAdi`; `altKurumBizim \|\| kurumBizim` | `isExcludedFromCommissionTable`, yerel `normalizeMember` ve `dedupe`; `evrakNo` `E-` kontrolü; `kurumumuzMetni` filtreleme | Yok | `formatOfficialEvrakSayisi` | `kapanisMetni` (`olurYazisi`); `Record<string, any>`, `any` helper'lar |
| 6 | `komisyon-gorevlendirme-onayi-eki/KomisyonGorevlendirmeOnayiEki.hook.ts` (118) — `useKomisyonGorevlendirmeOnayiEki` | `baskanAdi \|\| onaylayanPersonelAdi \|\| harcamaYetkilisiAdi`; `fiyatKomisyonu \|\| gorevliler`; `muayeneKomisyonu`; `kurumumuz ?? (kurumAdi \|\| "Kurumumuz")` | Yerel `formatAlimTuru`; yerel `normalizeMember` + `dedupe`; `ekNo` default `"2"` | Yok | `isExcludedFromCommissionTable` (`KomisyonGorevlendirmeOnayi.hook`) | Üst hook ile `normalizeMember`/`dedupe` tekrarı; `Record<string, any>`, `u: any` |
| 7 | `luzum-muzekkeresi/LuzumMuzekkeresi.hook.ts` (259) — `useLuzumMuzekkeresi` | `ihtiyacKalemleri \|\| kalemler \|\| malzemeler \|\| items`; `tarih \|\| dosya_acilis_tarihi \|\| dosyaAcilisTarihi \|\| dosyaTarihi`; `sunulacakMakamAdi \|\| sunulacakMakam \|\| muhatap` | Yerel `formatTurkishNumber`; yerel `normalizeLuzumKalemleri`; `kdvOrani` `"%20"` formatı; `KANUN_DAYANAGI = "ilgili"`; boşsa fallback kolonlar | Statik `DEFAULT_LIMITS` / `LANDSCAPE_LIMITS` + `paginateData` (imza duyarlı değil) | `getTemplateTableColumns`, `paginateData`, `toTrDate` | `ProcessedLuzumKalem` (`[key: string]: any`), `Record<string, any>` |
| 8 | `luzum-muzekkeresi-onay-eki/LuzumMuzekkeresiOnayEki.hook.ts` (147) — `useLuzumMuzekkeresiOnayEki` | `ihtiyacKalemleri`; `dosyaTarihi \|\| tarih`; `kurumMetni ?? (kurumumuz \|\| altKurumBizim \|\| getKurumName(kurumAdi, altKurumTipi))` | Yerel `getKurumName` (iyelik eki türetme); yerel `normalizeOnayEkiKalemleri`; `ekNo = "1"` | Sabit `15 / 18 / 12` + `paginateData` | `toTrDate`, `paginateData` | `normalizeOnayEkiKalemleri(): any[]`, `Record<string, any>` |
| 9 | `luzum-muzekkeresi-teslim-tesellum/LuzumMuzekkeresiTeslimTesellum.hook.ts` (277) — `useLuzumMuzekkeresiTeslimTesellum` | `tarih \|\| dosyaTarihi \|\| onayaSunulanTarih`; `yukleniciFirma \|\| kazananFirma \|\| firmaAdi \|\| winnerFirm.unvan`; `teslimEdenler` / `teslimAlanlar` + indeksli override'lar | Yerel `formatTurkishNumber`; yerel `normalizeTeslimKalemleri`; `kdvOrani` `"%X"`/`"-"`; teslim eden/alan taraf listesi kurulumu | Sabit `10 / 15 / 8` + `paginateData` | `paginateData`, `toTrDate` *(import edilen `getTemplateTableColumns` kullanılmıyor)* | Teslim eden/alan indeksli alan çözümü; `[key: string]: any`, `Record<string, any>` |
| 10 | `muayene-kabul-komisyonu/MuayeneKabulKomisyonu.hook.ts` (444) — `useMuayeneKabulKomisyonu` | `muayeneKomisyonu \|\| gorevlendirilenler \|\| komisyonUyeleri \|\| komisyon \|\| gorevliler \|\| dagitimListesi`; `personelListesi` (`params`/`data`/`editContext`/`window.__activePersonelListesi`) | Yerel `isRoleTitleString`, `normalizeTurkishName`, `isExcludedMuayeneOfficer`; 4 kademeli unvan çözümü (`"Bld. Personeli"` fallback); `evrakNo` `E-` kontrolü | Yok | `formatOfficialEvrakSayisi`, `cleanKanunMaddesi`, `useTemplateEdit`, `buildMergedPersonelList`, `cleanPersonelName` | `commissionResolver.ts` yerine yerel rol/unvan çözümü; `any` havuzlar |
| 11 | `piyasa-fiyat-arastirma-gorevlendirmesi/PiyasaFiyatArastirmaGorevlendirmesi.hook.ts` (292) — `usePiyasaFiyatArastirmaGorevlendirmesi` | `gorevlendirilenler \|\| fiyatKomisyonu \|\| komisyon \|\| komisyonUyeleri \|\| gorevliler \|\| dagitimListesi`; `onaylayanPersonelAdi \|\| harcamaYetkilisiAdi \|\| baskanAdi` | `resolveCommissionCategory` + `isAdministrativeNonCommissionRole` ile sızıntı engeli; `sanitizeCommissionMemberUnvan`; `evrakNo` `E-` kontrolü | Yok | `formatOfficialEvrakSayisi`, `useTemplateEdit`, `commissionResolver` (`isAdministrativeNonCommissionRole`, `normalizePersonelLookupKey`, `resolveCommissionCategory`, `sanitizeCommissionMemberUnvan`), `cleanPersonelName` | En temiz komisyon çözümleme örneği; ancak yine de `evrakNo` ve `personelPool` (`any[]`) kurulumu hook içinde |
| 12 | `piyasa-fiyat-arastirma-tutanagi/PiyasaFiyatArastirmaTutanagi.hook.ts` (426) — `usePiyasaFiyatArastirmaTutanagi` | `fiyatArastirmaGorevlileri \|\| komisyon \|\| fiyatKomisyonu \|\| ... \|\| personelListesi.slice(0,2)`; `ihtiyacKalemleri \|\| kalemler \|\| items`; `firmalar \|\| invitedFirms \|\| fileFirms \|\| istekliler \|\| firmaListesi` | Teklif/kalem eşleştirme, en düşük birim fiyat & `toplamBedel`, firma toplamları (`displayFirmaToplamlari`), `formattedGenelToplam`, `komisyon.${idx}.*` override'ları, `hesaplamaEsasiText` | Yok | `formatMoney`, `useTemplateEdit`, `enrichCommissionMembersFromPersonel` | Yaklaşık Maliyet Cetveli hook'u ile neredeyse birebir aynı teklif/toplam motorunu tekrarlar (`Record<string, any>`, `any[]`) |
| 13 | `yaklasik-maliyet-cetveli/YaklasikMaliyetCetveli.hook.ts` (577) — `useYaklasikMaliyetCetveli` | Logolar (`solLogo \|\| institutionLogo \|\| ...`), `antetSatirlari \|\| institutionLetterhead`, `ihtiyacKalemleri \|\| ... \|\| fiyatKalemleri`, `firmalar \|\| ... \|\| calculatedTeklifler`, komisyon havuzları | Firma eşleştirme (`firmId` → `firmTitle` → `fIdx`), `enDusukFiyat`, `toplamBedel`, firma toplamları, `formattedGenelToplam`, `toTrDate`, `hesaplamaEsasiText` | Yok | `formatMoney`, `toTrDate`, `useTemplateEdit`, `enrichCommissionMembersFromPersonel` | 577 satır ile en ağır hook; Piyasa Fiyat Araştırma Tutanağı ile büyük oranda örtüşen hesaplama + antet/logo çözümleme |

---

## 4. Örnek Hook'larda Detaylı Analiz ve Çapraz Tekrarlar

### A. `useHarcamaTalimati` (`HarcamaTalimati.hook.ts:1-159`)
1. **Ortak Altyapıda Zaten Mevcut Olanlar (Hook'tan Çıkarılmalı):**
   - `muhasebeYetkilisiAdi || muhasebeYetkilisi || mutemetAdi` ve `harcamaYetkilisiAdi || onaylayanPersonelAdi || baskanAdi`, `gerceklestirmeGorevlisiAdi || hazirlayanPersonelAdi`: `resolveCommissionMembers.ts` ve `DefaultDocumentResolver` bu alanları standart kanonik adlarla üretmelidir; hook içinde 3-4 kademeli alias zinciri tutulmamalıdır.
   - Parantez temizleme (`rawMuhasebe.split("(")[0].trim()`, L68): `cleanPersonelName` (`textHelpers.ts`) ve `resolveCommissionMembers.ts` zaten bu temizliği yapar.
   - `getDativeSuffix` (L3, L70): `@worksuite-360/core` (`turkishGrammar.ts`) üzerinden `textHelpers.ts`'e re-export edilmiştir (ortak altyapıda mevcut; hook yerine ViewModel/formatter aşamasında üretilebilir).
   - Yaklaşık maliyet ve iş tutarı formatlama (`formatCurrency`, L75-85): Merkezi `FormatterRegistry` / resolver çıktısı olarak `formattedYaklasikMaliyet` / `formattedIsTutari` sağlanabilir.
   - `shouldHideHeader` / `shouldHideFooter` (L87-97): Ortak `BaseTemplateParams` / `DocumentPage` katmanında çözülmelidir.
   - `idareAdi || antetSatirlari[1]` (L99-101): `InstitutionalHeaderProvider` zaten otoritedir.
   - `evrakNo` (`String(data.evrakSayisi).startsWith("E-") && !includes("/") ? ... : formatOfficialEvrakSayisi(...)`, L127-136): **4 ayrı hook'ta (`HarcamaTalimati`, `KomisyonGorevlendirmeOnayi`, `MuayeneKabulKomisyonu`, `PiyasaFiyatArastirmaGorevlendirmesi`) birebir tekrarlanmaktadır.** Doğrudan `InstitutionalHeaderProvider` / `resolveEvrakSayisi` çıktısı tek tip `E-...` formatında gelmelidir.
2. **Template'e Özel Kalması Gerekenler:**
   - `HARCAMA_BUDGET_PRESETS` (L6-18): Harcama Talimatı şablonuna özgü bütçe tertibi hazır listesi.
   - `formatGerceklestirmeUsulu` (L45-52): `"4734 Sayılı Kanunun ${text} maddesi gereğince Doğrudan Temin"` hukuki ifade şablonu.

### B. `useIhtiyacListesi` (`IhtiyacListesi.hook.ts:1-272`)
1. **Ortak Altyapıya Taşınabilecekler:**
   - `formatTurkishNumber` (L59-81): `LuzumMuzekkeresi.hook.ts:63` ve `LuzumMuzekkeresiTeslimTesellum.hook.ts:64` içinde **birebir kopyalanmıştır**. `textHelpers.ts` altında tek bir `formatTurkishNumber` fonksiyonuna taşınmalıdır.
   - `normalizeIhtiyacKalemleri` (L86-158) ve `ihtiyacKalemleri || kalemler || malzemeler || items` çözümlemesi: Kalem kodu (`pozNo / kodu / tasinirKodu / hizmetKodu / kod`), kalem adı (`imalatAdi / hizmetAdi / danismanlikKonusu / malzemeAdi / kalemAdi / ad`), teknik tarif (`teknikTarifi / kapsam / ozelligi / aciklama / tanim`) ve ölçü birimi (`olcuBirimi / birimi / birim`) alias eşlemesi `IhtiyacTalepFormu`, `LuzumMuzekkeresi`, `LuzumMuzekkeresiOnayEki` ve `LuzumMuzekkeresiTeslimTesellum` içinde tekrar edilmektedir. Bunlar **ortak `ItemNormalizer` / `resolveTableArray` çıkış kontratına** taşınabilir (`resolveTableArray.ts:471-582` zaten aynı işi veritabanı katmanında başlatmaktadır).
   - `siraNo ?? idx + 1` ve `id ?? idx + 1` default değerleri: Ortak kalem normalizer'ında üretilmelidir.
   - `resolveIhtiyacListesiLimits` + `resolveSignatureAwareLimits` + `paginateData` + `getStartIndex`: Tüm sayfalı şablonlar (`LuzumMuzekkeresi`, `LuzumMuzekkeresiOnayEki`, `LuzumMuzekkeresiTeslimTesellum` dahil) ortak `usePaginatedDocument` / `DocumentPaginationService` üzerinden imza duyarlı sayfalama almalıdır.
2. **Template'e Özel Kalması Gerekenler:**
   - `getTemplateTableColumns("ihtiyac-listesi")`: Şablona özgü kolon seti ve sırası (`DocumentTable.tsx`).
   - `dosyaKonusu = "İhtiyaç Listesi"` (L240) ve `KANUN_DAYANAGI = "ilgili"` (L205) gibi belgeye özgü sabit metinler/default değerler.
   - `ALIM_USULU` / `MADDE_NO` seçimine bağlı belge özel metin kuralları.

### C. Şablonlar Arası Tekrar Matrisi

| Tekrarlanan Davranış | Tekrarlandığı Dosyalar | Mevcut Ortak Karşılığı |
|---|---|---|
| `formatTurkishNumber` | `IhtiyacListesi.hook.ts`, `LuzumMuzekkeresi.hook.ts`, `LuzumMuzekkeresiTeslimTesellum.hook.ts` | Yok (kısmen `textHelpers.ts` `formatCurrency`/`formatMoney`) |
| Kalem listesi alias + alan normalizasyonu | `IhtiyacListesi`, `IhtiyacTalepFormu`, `LuzumMuzekkeresi`, `LuzumMuzekkeresiOnayEki`, `LuzumMuzekkeresiTeslimTesellum` | `resolveTableArray.ts` (eksik alias'lar var) |
| `evrakNo` `E-` kontrolü + `formatOfficialEvrakSayisi` | `HarcamaTalimati`, `KomisyonGorevlendirmeOnayi`, `MuayeneKabulKomisyonu`, `PiyasaFiyatArastirmaGorevlendirmesi` | `resolveEvrakSayisi.ts` |
| Komisyon üyesi filtreleme / `normalizeMember` / `dedupe` | `KomisyonGorevlendirmeOnayi`, `KomisyonGorevlendirmeOnayiEki`, `MuayeneKabulKomisyonu` | `commissionResolver.ts` (`resolveDossierCommissionForTemplate`, `sanitizeCommissionMemberUnvan`) |
| Firma teklifi eşleştirme + en düşük fiyat + toplam bedel hesabı | `PiyasaFiyatArastirmaTutanagi.hook.ts`, `YaklasikMaliyetCetveli.hook.ts` | Kısmen `resolveTableArray.ts` (`DATA_TeminKalemTeklif`) |
| Türkçe yönelme eki (`'a/'e`) | `HarcamaTalimati.hook.ts` (`getDativeSuffix`), `IhtiyacTalepFormu.hook.ts:28-41` (manuel sesli harf mantığı!) | `@worksuite-360/core` (`getDativeSuffix`) |
| Sayfalama `getStartIndex` ve sabit limitler | `IhtiyacListesi`, `IhtiyacTalepFormu`, `LuzumMuzekkeresi`, `LuzumMuzekkeresiOnayEki`, `LuzumMuzekkeresiTeslimTesellum` | `DynamicPaginatedTable.tsx` (`paginateData`, `resolveSignatureAwareLimits`) |

---

## 5. Mimari Sınırlar (Ortak Altyapı vs Template'e Özel)

### Ortak Altyapıda Olması Beklenenler
- **Alan alias çözümleme:** Farklı tablo/kaynak isimlerinin (`kalemler/items/ihtiyacKalemleri`, `mutemetAdi/muhasebeYetkilisiAdi`) şablon öncesinde kanonik anahtarlara indirilmesi. *Gerekçe:* Her hook'un 4-7 elemanlı `||` zinciri yazması tip güvenliğini bozar ve eksik alias kaynaklı veri kaybı üretir.
- **Ortak kurum / personel / komisyon / evrak resolution:** `InstitutionalHeaderProvider`, `resolveEvrakSayisi`, `commissionResolver` (`KOMISYON_GOREVLERI`). *Gerekçe:* `AGENTS.md` Kural 6 gereği kurum anteti ve personel hiyerarşisi tek otoritede olmalıdır.
- **Standart para, tarih ve sayı formatter'ları:** `formatTurkishNumber`, `formatMoney`, `formatCurrency`, `toTrDate`, `getDativeSuffix`. *Gerekçe:* Yüzde (`%20` vs `20`) veya binlik ayraç tutarsızlıklarını önler.
- **Kalem ve firma teklif normalizasyonu:** Ortak `ItemNormalizer` ve `QuoteMatrixCalculator`. *Gerekçe:* 5 kalem tabanlı belge ile 2 fiyat tutanağı arasındaki hesaplama farklarını sıfırlar.
- **Schema, Validation ve ViewModel üretimi:** Zod şema doğrulama + varsayılan değer enjeksiyonu + genel sayfalama (`resolveSignatureAwareLimits` + `paginateData`).

### Template'e Özel Kalabilecekler
- **Belgeye özgü özel metinler ve hukuki ifadeler:** `formatGerceklestirmeUsulu`, `getDynamicAltNotlar`, `hesaplamaEsasiText` metin kalıpları, `kapanisMetni`.
- **Belgeye özgü default değerler ve sabitler:** `dosyaKonusu = "İhtiyaç Listesi"`, `HARCAMA_BUDGET_PRESETS`, `DEFAULT_TALEP_FORMU_EKLER`, `ekNo = "1" / "2"`.
- **Template'e özgü kolonlar ve sıralama:** `getTemplateTableColumns(templateId)`, `DogrudanTeminOnayBelgesi` 11 satırlık form düzeni.
- **Belgeye özel görünüm/sayfa kararları:** Yönlendirme (`portrait`/`landscape`), özel satır/hücre vurgulama ve teslim-tesellüm taraf listesi kuralları.

---

## 6. Hedef Mimari Önerisi

Mevcut `@worksuite-360/document-engine` + `@temin360/document-templates` hattını kırmadan şu 9 aşamalı boru hattına hizalamak en düşük riskli yoldur (bkz. `packages/template-platform` yeniden kullanılmamalı, aktif motor genişletilmelidir):

```text
1. Template Definition / Schema (*.schema.ts + route.definition.ts)  [Mevcut]
2. Input Mapping (data.mapping.ts)                                    [Mevcut]
3. Data Resolution (DefaultDocumentResolver + InstitutionalHeader)    [Mevcut]
4. Validation (DocumentValidationService — aktif edilmeli)            [Kısmi]
5. Normalization (CanonicalAliasMapper + ItemNormalizer + QuoteCalc)  [Eksik / Hook'lara dağılmış]
6. Formatter Registry (textHelpers + core/turkishGrammar)             [Kısmi / Dağınık]
7. Template ViewModel (prepareBaseDocumentViewModel + paginate)       [Eksik]
8. Renderer Adapter (DefaultDocumentRenderer + ince *.hook.ts)        [Kısmi]
9. PDF / HTML Çıktı (DocumentEngine.compileHtml + pdf-generator)      [Mevcut]
```

**Temel İlke:** `use<Template>()` hook'ları veri toplayan ve normalize eden katman olmaktan çıkıp, `DocumentEngine`'den gelen normalize edilmiş `ViewModel` üzerine yalnızca şablona özel metin/kolon/düzen kararlarını ekleyen **ince (<60 satır) UI adapter** haline gelmelidir.

---

## 7. Paket ve Bağımlılık Sınırları

```text
@worksuite-360/core (saf yardımcılar: turkishGrammar, sayı/tarih saf formatlayıcılar)
   ↑
@temin360/direct-procurement-core (domain sözleşmeleri: ALIM_USULLERI, KANUN_MADDELERI, tip/portlar)
   ↑
@worksuite-360/document-engine (motor kontratları, smartMerge, DocumentEngine)
   ↑
@temin360/document-templates (mapping, resolver, normalizer, formatter, pagination, şablonlar, ince hook'lar)
   ↑
apps/temin360-desktop (IPC adaptörleri, previewDataLoader, DocumentPreviewModalV3)
```

- `*.template.tsx` ve `*.hook.ts` dosyaları asla SQL veya doğrudan IPC içermez (`AGENTS.md` Kural 1).
- `packages/template-platform` aktif bağımlılık grafiğinin dışındadır; yeni kod buraya değil `@worksuite-360/core` ve `@temin360/document-templates` içine konumlandırılmalıdır.

---

## 8. Fazlı Refactoring Planı (Kod Değişikliği Öncesi Yol Haritası)

| Faz | Kapsam | Değişecek Paket/Dosyalar | Eklenecek / Taşınacak API'ler | Hook'ta Kalacaklar | Geriye Uyumluluk & Risk |
|---|---|---|---|---|---|
| **Faz 1: Ortak Formatter, Türkçe Dilbilgisi & Alias Konsolidasyonu** | Formatlayıcı ve metin tekrarlarının tekilleştirilmesi | `packages/core/src/text/*`, `packages/document-templates/src/utils/textHelpers.ts`, `resolveEvrakSayisi.ts` | `formatTurkishNumber`, `formatKdvOrani`, `getDativeSuffix` (IhtiyacTalepFormu'ndaki manuel ek mantığı yerine) | `formatGerceklestirmeUsulu`, `HARCAMA_BUDGET_PRESETS` | **Çok Düşük Risk.** Eski hook fonksiyonları geçici re-export ile korunur. |
| **Faz 2: Merkezi Kalem & Teklif Normalizer + Komisyon Birleştirme** | 5 kalem hook'u + 2 fiyat tutanağı + 3 komisyon hook'unun ortak normalizer'a bağlanması | `packages/document-templates/src/resolver/helpers/resolveTableArray.ts`, `services/commissionResolver.ts`, yeni `normalizers/itemNormalizer.ts` ve `normalizers/quoteMatrixNormalizer.ts` | `normalizeProcurementItems(data, options)`, `computeQuoteComparisonMatrix(items, firms)`, `resolveFormattedEvrakNo` | Belgeye özgü satır vurgusu, `hesaplamaEsasiText` metin seçimi | **Orta Risk.** `kdvOrani` (`"20"` vs `"%20"`) ve `miktar` string/raw farkları golden-master testleriyle korunmalıdır. |
| **Faz 3: Ortak Sayfalama & ViewModel Hazırlama + Hook İnceltme** | Tüm hook'ların ince ViewModel adaptörüne dönüştürülmesi; `useDocumentPreviewData` içindeki duplicate veri şekillendirmenin sadeleşmesi | `DynamicPaginatedTable.tsx`, `DefaultDocumentResolver.ts`, 13 adet `*.hook.ts`, `apps/temin360-desktop/.../previewDataLoader.ts` | `usePaginatedDocumentItems(...)`, `prepareBaseDocumentData(...)`; hook parametre imzalarının `{ data }` standardına çekilmesi (`PiyasaFiyatArastirmaTutanagi`, `YaklasikMaliyetCetveli`) | Yalnızca şablon özel metinleri, sabit default'lar ve kolon tanımları | **Orta-Yüksek Risk.** `any` yerine tipli kontratlara geçişte tüm test fixture'ları doğrulanmalıdır. |
| **Faz 4: Şema Doğrulama (Zod) & `sablonVersiyon` Aktifleştirme** | `BaseTemplateSchema` + şablon şemalarının resolver çıkışında `safeParse` ile doğrulanması ve `DocumentValidationService` kurallarının bağlanması | `DocumentEngine.ts`, `DefaultDocumentResolver.ts`, `documentValidationService.ts` | `validateAndNormalizePayload(schema, payload)` | Şablon özel Zod şema kuralları | **Düşük-Orta Risk.** İlk aşamada uyarı (`warn`) modunda açılıp mevcut eksik snapshot'ları kırmadan geçiş yapılır. |

---

## 9. Koşum Yönetimi, Log Hijyeni ve Bilgi Kirliliğinin Azaltılması

### A. Gereksiz Log / Debug ve Hassas Veri Sızıntısı Envanteri

| Seviye | Dosya ve Satır | Mevcut Çağrı | Risk / Sorun |
|---|---|---|---|
| **Kritik (Hassas Veri)** | `packages/document-templates/src/templates/harcama-talimati/HarcamaTalimati.hook.ts:65` | `console.log(data);` | **Her render / memo yenilemesinde** tüm belge payload'ını (personel adları, bütçe tutarları, kurum bilgileri, açıklamalar) tarayıcı/test konsoluna basar; test çıktısını kirletir. |
| **Gürültülü / Tekrarlı Uyarı** | `packages/document-templates/src/header/InstitutionalHeaderProvider.ts:991, 995`<br>`packages/document-templates/src/previewData/resolveAntetAndBirim.ts:35, 175`<br>`packages/document-templates/src/resolver/mappingResolver.ts:177, 209, 231`<br>`packages/document-templates/src/document/DocumentHeader.tsx:75` | `console.warn(...)` | Fallback mekanizmaları beklenen şema farklılıklarında bile her çağrıda `console.warn` üretir (test loglarında sıkça `stderr` kirliliği yaratır). |
| **Motor Uyarıları** | `packages/document-engine/src/DocumentEngine.ts:332, 465, 536` | `console.warn(...)` | Hata nesnelerinin tamamını (`saveErr`, `err`) doğrudan basar. |
| **Desktop Önizleme Uyarıları** | `DocumentPreviewRotaSection.tsx:690`, `previewExportUtils.ts:218, 242, 364`, `sourceResolvers.ts:47` | `console.warn(...)` | Ham exception nesneleri (`e`, `err`) basılır. |
| **Benchmark Logu** | `packages/document-templates/src/__tests__/documentEnginePerformance.test.ts:73` | `console.log(...)` | Test koşumu sırasında performans başlığı basar. |

### B. Build, Test ve E2E Script Envanteri
- Kök `package.json`, `packages/document-templates/package.json`, `packages/document-engine/package.json` ve `apps/temin360-desktop/package.json` içindeki `test` (`vitest run`), `typecheck` (`tsc --noEmit`) ve `test:e2e` (`playwright test`) komutlarında `--verbose` veya `DEBUG=*` bayrağı yoktur.
- `apps/temin360-desktop/package.json:24, 26` içinde `dev` ve `build` sırasında `node scripts/count-loc.js` çalıştırılır.
- **Test Koşumu Gürültü Sorunu:** Testlerde `console.warn` / `console.log(data)` bastırılmadığı için `mappingResolver.test.ts` ve `template.test.tsx` koşumlarında gerçek test hataları (ör. kırmızı `FAIL` blokları) uzun `stderr` ve `stdout` JSON dökümleri arasında kaybolmaktadır.

### C. Önerilen Çıktı Politikası (Normal vs Verbose)
1. **Merkezi Hafif Logger (`@worksuite-360/core` veya `document-templates/utils/logger.ts`):**
   - `TEMIN_DEBUG=1` / `localStorage.temin_debug` aktif değilken debug ve beklenen fallback uyarıları bastırılmalı; yalnızca gerçek kritik hatalar (`error`) kısa ve bağlamlı (dosya/şablon anahtarı ile, **ham `data` payload'ı ve kişisel veri olmadan**) basılmalıdır.
2. **Hassas Veri Maskeleme Kuralı:**
   - Hiçbir `console.log(data)` veya ham SQL satırı logda yer almamalıdır; yalnızca `templateKey`, `dosyaId` ve hata mesajı (`err.message`) yazılmalıdır.
3. **Test Koşumu Politikası:**
   - Normal koşumda (`vitest run --reporter=dot` veya varsayılan özet) yalnızca başarısız testler ve kısa özet gösterilmeli; `HarcamaTalimati.hook.ts:65` kaldırıldığında `template.test.tsx` kaynaklı dev JSON çıktıları tamamen kaybolacaktır.

---

## 10. Test Stratejisi, Riskler ve Açık Mimari Kararlar

### Test Stratejisi
- **Golden-Master HTML Karşılaştırması:** Mevcut tüm 31 şablonun (özellikle 13 hook'lu şablonun) `renderToStaticMarkup` HTML çıktıları refactoring öncesi snapshot'lanıp, fazlar sonrası birebir eşleşme doğrulanmalıdır.
- **Birim & Regresyon Testleri:**
  - Alias çözümleme (`kalemler / items / ihtiyacKalemleri`, `mutemetAdi / muhasebeYetkilisiAdi`).
  - Boş / `null` / `undefined` / `""` veri ve default değer testleri (`smartMerge` + `refreshPolicy` dahil).
  - Türkçe sayı/para (`1.250,50`), yüzde (`%20` vs `20`) ve yönelme eki (`getDativeSuffix`) testleri.
  - Evrak numarası (`E-DETSIS-SDP-SAYI`) format testleri.
  - İmza duyarlı sayfalama (`resolveSignatureAwareLimits` + `paginateData`) sınır testleri.
  - PDF/HTML derleme (`DocumentEngine.compileHtml`) bütünlük testleri.

### Açık Mimari Kararlar (Uygulamaya Geçmeden Önce Netleştirilecekler)
1. **`packages/template-platform` paketi** arşivlenip monorepo'dan çıkarılacak mı, yoksa gelecekteki Handlebars dışa aktarımı için ayrı mı tutulacak? (Aktif React akışı ile birleştirilmemesi önerilir.)
2. **`kdvOrani` formatı** (`"20"` mı, `"%20"` mi?) tüm şablonlarda tek bir standarda çekilip görünümde yalnızca gösterim aşamasında mı `%` eklenecek?
3. **`DocumentValidationService`** kaydetme sırasında bloklayıcı (`error`) mı, yoksa uyarıcı (`warning`) mı çalışacak?
4. **Hook parametre imzaları** (`usePiyasaFiyatArastirmaTutanagi(data)` ve `useYaklasikMaliyetCetveli(data)` vs diğer 11 hook'un `useX({ data })` imzası) tek standarda çekilirken geçici aşırı yükleme (overload) bırakılacak mı?
