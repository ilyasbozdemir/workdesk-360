# TEMİN 360 — Belge Açılışından Şablon Bileşenine Çağrı Zinciri (`*.template.tsx`)

Bu belge, kullanıcı arayüzde bir belgeye tıkladığında
`ArastirmaMektubu.template.tsx`, `FiyatArastirmaMektubu.template.tsx` veya
`BirimFiyatTeklifCetveli.template.tsx` gibi şablon dosyalarının **hangi
katmanlardan geçerek nasıl çağrıldığını**, verinin nasıl çözümlendiğini ve hem
**canlı önizleme** hem **PDF/HTML derleme** hatlarında aynı React bileşeninin
nasıl çalıştırıldığını gösterir.

---

## 1. Uçtan Uca Çağrı Akışı (Mermaid Diyagramı)

```mermaid
flowchart TD
    A["1. Uygulama Açılışı: main.tsx\nconfigureTeminEngine() -> registerTeminTemplates()"] --> B["TemplateRegistry.default\n(her şablon: DefaultDocumentResolver + DefaultDocumentRenderer)"]
    U["2. Kullanıcı Etkileşimi (örn. PiyasaWorkArea)\nhandleOpenSablonByDosyaAdi('arastirma-mektubu', firma)"] --> S["useGlobalDocumentPreviewStore.openDocument()"]
    S --> H["BelgeOnizlemeScreen / GlobalDocumentPreviewHost\n(<DocumentPreviewModalV3 /> mount)"]
    H --> D["loadDocumentPreviewData()\n-> DocumentEngine.loadOrCreateDocument()"]
    D --> R["DefaultDocumentResolver -> TemplateResolver\n(data.mapping.ts + SQLite + smartMerge)"]
    H --> C["DocumentPreviewCanvas\nbuildProjectedDocumentData() -> <DocumentRenderer />"]
    C --> DR["TemplateRegistry.get(key).renderer\n-> <DefaultDocumentRenderer />"]
    DR --> DP["<TemplateEditProvider> + <DocumentPage>\ngetTemplateDefinition(key).component"]
    DP --> T["<ArastirmaMektubu data={...} orientation={...} />\nuseArastirmaMektubu(data)"]

    PDF["PDF / Yazdırma (Main Process)\nTeminDocumentPipelineService"] --> CE["DocumentEngine.compileHtml()"]
    CE --> DR2["renderToString(<SpecificRenderer chrome='bare' />)"]
    DR2 --> DP
```

---

## 2. Adım Adım Gerçek Çağrı Zinciri

### Adım 1 — Uygulama Açılışında Şablonların Motorla Bağlanması (IoC)

Uygulama ilk açıldığında şablon paketi kendisini belge motoruna tanıtır:

1. Renderer giriş noktası
   [main.tsx](file:///d:/Github/ilyas-bozdemir/workdesk-360/apps/temin360-desktop/src/renderer/src/main.tsx#L15-L20):
   - Electron IPC depolama adaptörünü (`createElectronStorageAdapter()`) ve
     sorgu çalıştırıcısını `DocumentEngine.setStorageAdapter(...)` /
     `DocumentEngine.setQueryExecutor(...)` ile bağlar.
   - `configureTeminEngine()` çağrısını yapar.
2. [registerTeminTemplates.ts](file:///d:/Github/ilyas-bozdemir/workdesk-360/packages/document-templates/src/engine/registerTeminTemplates.ts#L41-L204):
   - `configureTeminEngine()` -> `registerTeminTemplates()` fonksiyonunu
     çalıştırır.
   - Pilot 3 şablon (`luzum_muzekkeresi`, `ihtiyac_listesi`,
     `ihtiyac_talep_formu`) dışında kalan **tüm şablonları** (örneğin
     `arastirma_mektubu`, `fiyat_arastirma_mektubu`,
     `birim_fiyat_teklif_mektubu`, `birim_fiyat_teklif_cetveli`)
     [registry.ts](file:///d:/Github/ilyas-bozdemir/workdesk-360/packages/document-templates/src/registry.ts#L424-L535)
     içindeki `templateRegistry` sözlüğünden döner.
   - Her biri için:
     - `resolver`: `new DefaultDocumentResolver()`
     - `renderer`: `<DefaultDocumentRenderer templateKey={key} {...props} />`
     - `dataMapping`: ilgili şablonun `data.mapping.ts` dosyası olarak
       `TemplateRegistry.default` defterine kaydeder ve `baseDef.id` (ör.
       `'arastirma-mektubu'`) değerini alias olarak ekler.

> [!NOTE]
> Main process tarafında da
> [TeminDocumentPipelineService.ts](file:///d:/Github/ilyas-bozdemir/workdesk-360/apps/temin360-desktop/src/main/services/TeminDocumentPipelineService.ts#L82-L87)
> içindeki `ensureTemplatesRegistered()` aynı `registerTeminTemplates()`
> fonksiyonunu çağırır. Böylece Renderer ve Main tarafı aynı kayıt defterini
> görür.

---

### Adım 2 — Ekranda Belge Butonuna Basılması

Örneğin Piyasa Fiyat Araştırması ekranında bir firmaya ait araştırma mektubu
açılırken:

1. [PiyasaWorkArea.tsx](file:///d:/Github/ilyas-bozdemir/workdesk-360/apps/temin360-desktop/src/renderer/src/screens/dosya/sub-screens/DosyaAsamalari/PiyasaFiyatArastirmasi/components/PiyasaWorkArea.tsx#L509-L512)
   içinde kullanıcı _"Yaklaşık Maliyet Araştırma Mektubu"_ veya _"Fiyat
   Araştırma Mektubu"_ aksiyonunu tetikler:
   - `handleOpenSablonByDosyaAdi?.('arastirma-mektubu', f)` çağrılır.
2. [usePiyasaFiyatArastirmasiDashboard.ts](file:///d:/Github/ilyas-bozdemir/workdesk-360/apps/temin360-desktop/src/renderer/src/screens/dosya/sub-screens/DosyaAsamalari/PiyasaFiyatArastirmasi/hooks/usePiyasaFiyatArastirmasiDashboard.ts#L55-L111)
   içindeki `handleOpenSablonByDosyaAdi`:
   - Veritabanı/katalog şablon kaydını bulursa `handleOpenPreviewForSablon(...)`
     üzerinden, bulamazsa doğrudan
     [globalDocumentPreviewStore.ts](file:///d:/Github/ilyas-bozdemir/workdesk-360/apps/temin360-desktop/src/renderer/src/store/globalDocumentPreviewStore.ts#L377)
     içindeki
     `openDocument({ documentId: targetKey, dosyaId, selectedFirma, invitedFirms })`
     metodunu çağırır.
3. Benzer şekilde Dosya Detay ekranında
   ([DosyaDetayScreen.tsx](file:///d:/Github/ilyas-bozdemir/workdesk-360/apps/temin360-desktop/src/renderer/src/screens/dosya/dosyaDetay/DosyaDetayScreen.tsx#L89-L99))
   isim-kimlik haritası (`DOC_NAME_TO_TEMPLATE`) üzerinden `'arastirma-mektubu'`
   gibi şablon anahtarları açılarak aynı store'a düşer.

---

### Adım 3 — Önizleme Kabının Açılması ve Verinin Çözümlenmesi

1. Store'da sekme açılınca:
   - Normal ekran modunda
     [BelgeOnizleme.screen.tsx](file:///d:/Github/ilyas-bozdemir/workdesk-360/apps/temin360-desktop/src/renderer/src/screens/dosya/BelgeOnizleme.screen.tsx#L10-L60),
   - Yüzen balon (`isBalloon`) modunda ise
     [GlobalDocumentPreviewHost.tsx](file:///d:/Github/ilyas-bozdemir/workdesk-360/apps/temin360-desktop/src/renderer/src/components/layout/GlobalDocumentPreviewHost.tsx#L35-L61)
     tarafından
     [DocumentPreviewModalV3/index.tsx](file:///d:/Github/ilyas-bozdemir/workdesk-360/apps/temin360-desktop/src/renderer/src/screens/dosya/components/DocumentPreviewModalV3/index.tsx#L12-L85)
     bileşeni render edilir.
2. Veri yükleme katmanı
   [previewDataLoader.ts](file:///d:/Github/ilyas-bozdemir/workdesk-360/apps/temin360-desktop/src/renderer/src/screens/dosya/components/DocumentPreviewModalV3/hooks/helpers/previewDataLoader.ts#L17-L76)
   içindeki `loadDocumentPreviewData()`:
   - [DocumentEngine.ts](file:///d:/Github/ilyas-bozdemir/workdesk-360/packages/document-engine/src/DocumentEngine.ts#L332-L420)
     içindeki `DocumentEngine.loadOrCreateDocument(...)` metodunu çağırır.
   - `DocumentEngine` şu sırayı çalıştırır:
     1. `canonicalKey = this.resolveKey(templateKey)` (örn.
        `'arastirma-mektubu'` -> `'arastirma_mektubu'`).
     2. `InstitutionalHeaderProvider` üzerinden antet/evrak sayısı/makam
        bilgisini çözer (`resolveHeaderData`).
     3. Kayıtlı snapshot (`DATA_TeminBelgeSnapshot`) varsa adaptör üzerinden
        okur.
     4. Şablonun kayıtlı çözümleyicisini (`DefaultDocumentResolver`) çalıştırır
        ([DefaultDocumentResolver.ts](file:///d:/Github/ilyas-bozdemir/workdesk-360/packages/document-templates/src/engine/resolvers/DefaultDocumentResolver.ts#L31-L52)):
        - İlgili şablonun `data.mapping.ts` dosyasını
          (`getTemplateMapping(templateKey)`) okur.
        - `TemplateResolver.resolve(...)`
          ([TemplateResolver.ts](file:///d:/Github/ilyas-bozdemir/workdesk-360/packages/document-templates/src/resolver/TemplateResolver.ts#L24-L35))
          ile SQLite tablolarından (`TANIM_Kurum`, `DATA_TeminDosyasi`,
          `DATA_TeminKalem`, `DATA_TeminKomisyon`, vb.) deklaratif veri çeker.
     5. Kullanıcının elle değiştirdiği alanları koruyarak
        `smartMergeDocumentData` uygular ve sonucu `formData` olarak modal
        state'ine verir.

---

### Adım 4 — `ArastirmaMektubu.template.tsx` Dosyasının Render Edilmesi (Canlı UI)

Önizleme tuvali
[DocumentPreviewCanvas.tsx](file:///d:/Github/ilyas-bozdemir/workdesk-360/apps/temin360-desktop/src/renderer/src/screens/dosya/components/DocumentPreviewModalV3/components/DocumentPreviewCanvas.tsx#L157-L223)
şu zinciri kurar:

1. `buildProjectedDocumentData(...)` ile `formData`, `documentLayers`, logolar
   ve `orientation` birleştirilir.
2. `@worksuite-360/document-engine` içindeki
   `<DocumentRenderer templateKey={effectiveTemplateKey} data={mergedData} ... />`
   çağrılır
   ([DocumentRenderer.tsx](file:///d:/Github/ilyas-bozdemir/workdesk-360/packages/document-engine/src/DocumentRenderer.tsx#L19-L53)):
   - `registry.get(templateKey)` ile tanımı alır.
   - `definition.dataMapping` varsa `projectTemplateData(...)` ile şablona ait
     veri projeksiyonunu yapar.
   - `definition.renderer` bileşenini (`DefaultDocumentRenderer`) oluşturur.
3. `<DefaultDocumentRenderer>`
   ([DefaultDocumentRenderer.tsx](file:///d:/Github/ilyas-bozdemir/workdesk-360/packages/document-templates/src/engine/renderers/DefaultDocumentRenderer.tsx#L15-L73)):
   - A4 kâğıt ölçekleme / düzenleme yetkisi (`isEditing`, `onFieldChange`) ve
     `personelListesi`, `firmaListesi`, `birimListesi` havuzlarını
     `<TemplateEditProvider>` içine koyar.
   - İçine
     `<DocumentPage templateKey={templateKey} data={data} orientation={orientation} />`
     koyar.
4. `<DocumentPage>`
   ([DocumentPage.tsx](file:///d:/Github/ilyas-bozdemir/workdesk-360/packages/document-templates/src/DocumentPage.tsx#L38-L91)):
   - `getTemplateDefinition(templateKey)` ile
     [registry.ts](file:///d:/Github/ilyas-bozdemir/workdesk-360/packages/document-templates/src/registry.ts#L510-L535)
     kaydından `definition.component` alanını okur.
   - `'arastirma-mektubu'` için bu bileşen **`ArastirmaMektubu`**
     ([ArastirmaMektubu.template.tsx](file:///d:/Github/ilyas-bozdemir/workdesk-360/packages/document-templates/src/templates/arastirma-mektubu/ArastirmaMektubu.template.tsx#L18-L37))
     bileşenidir.
   - `<Component data={data} orientation={effectiveOrientation} />` olarak
     doğrudan JSX içinde render eder.
5. `ArastirmaMektubu` bileşeni çalışırken:
   - İlk satırlarda `useArastirmaMektubu(data)` hook'unu çağırır
     ([ArastirmaMektubu.hook.ts](file:///d:/Github/ilyas-bozdemir/workdesk-360/packages/document-templates/src/templates/arastirma-mektubu/ArastirmaMektubu.hook.ts#L30-L80)).
   - Hook, `useTemplateEdit()` context'inden canlı `personelListesi` havuzunu
     alıp `komisyon` üyelerini (`enrichCommissionMembersFromPersonel`)
     zenginleştirir, `firmaUnvani` / `sayinIlgili` hedeflerini ve sayfa bölme
     (`page1Items` / `page2Items`) sınırlarını hesaplar.
   - `ArastirmaMektubu.template.tsx` de `EditableField`, `DocumentLayout`,
     `MetadataBlock` gibi belge yapıtaşlarıyla A4 çıktısını çizer.

---

### Adım 5 — PDF / Yazdırma Yolunda Nasıl Çağrılıyor? (Main Process SSR)

PDF oluştururken ekran DOM'u ekran görüntüsü olarak alınmaz; **birebir aynı
React bileşeni** sunucu tarafında saf HTML'e derlenir:

1. [TeminDocumentPipelineService.ts](file:///d:/Github/ilyas-bozdemir/workdesk-360/apps/temin360-desktop/src/main/services/TeminDocumentPipelineService.ts#L166-L255):
   - `ensureTemplatesRegistered()` -> `DocumentContext` ->
     `DATA_TeminBelgeSnapshot` okuma -> `smartMergeDocumentData` ->
     `projectTemplateData` adımlarını işletir.
   - `DocumentEngine.compileHtml({ templateKey: canonicalKey, data: viewModel, ... })`
     çağrısını yapar.
2. `DocumentEngine.compileHtml`
   ([DocumentEngine.ts](file:///d:/Github/ilyas-bozdemir/workdesk-360/packages/document-engine/src/DocumentEngine.ts#L1063-L1105)):
   - `TemplateRegistry.get(canonicalKey).renderer` (`DefaultDocumentRenderer`)
     bileşenini `chrome: "bare"`, `isEditing: false` ile `react-dom/server`
     `renderToString(...)` üzerinden HTML'e çevirir.
   - Bu da yine `<DocumentPage>` -> `<ArastirmaMektubu data={projectedData} />`
     çağrısını çalıştırır ve oluşan HTML `@temin360/pdf-generator`
     (`renderPdfBuffer`) ile PDF'e dönüştürülür.

---

## 3. Bir Şablon Klasöründeki Dosyaların Görev Dağılımı

`packages/document-templates/src/templates/arastirma-mektubu/` örneğinde tüm
dosyalar şu sözleşmeyle bağlanır:

| Dosya                                                                                                                                                                           | Sorumluluğu                                                                         | Kim Tüketir?                                                                                                 |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| [index.ts](file:///d:/Github/ilyas-bozdemir/workdesk-360/packages/document-templates/src/templates/arastirma-mektubu/index.ts#L1-L6)                                            | Şablon modülünün tek dışa aktarım kapısı                                            | [registry.ts](file:///d:/Github/ilyas-bozdemir/workdesk-360/packages/document-templates/src/registry.ts#L21) |
| [ArastirmaMektubu.template.tsx](file:///d:/Github/ilyas-bozdemir/workdesk-360/packages/document-templates/src/templates/arastirma-mektubu/ArastirmaMektubu.template.tsx#L1-L37) | Yalnızca görsel A4 JSX çizimi (SQL içermez)                                         | `<DocumentPage>` (`registry.ts` -> `component`)                                                              |
| [ArastirmaMektubu.hook.ts](file:///d:/Github/ilyas-bozdemir/workdesk-360/packages/document-templates/src/templates/arastirma-mektubu/ArastirmaMektubu.hook.ts#L30-L80)          | Context (`TemplateEditContext`), komisyon/personel zenginleştirme, sayfalama hesabı | `ArastirmaMektubu.template.tsx`                                                                              |
| `ArastirmaMektubu.schema.ts`                                                                                                                                                    | Zod / TypeScript veri şeması (`ArastirmaMektubuType`)                               | Template, Hook ve validasyon                                                                                 |
| [data.mapping.ts](file:///d:/Github/ilyas-bozdemir/workdesk-360/packages/document-templates/src/templates/arastirma-mektubu/data.mapping.ts#L1-L90)                             | Hangi alanın hangi SQLite tablosu/kolonundan geleceği + projeksiyon izin listesi    | `DefaultDocumentResolver`, `TemplateResolver`, `projectTemplateData`                                         |
| `definition.ts`                                                                                                                                                                 | Şablon meta bilgileri                                                               | Paket içi tanım / testler                                                                                    |
| `route.definition.ts`                                                                                                                                                           | İmza rotası ve onay/dağıtım katılımcı tanımları                                     | `route-registry.ts`, `DocumentPreviewRotaSection`                                                            |

---

## 4. Örnek 3 Şablonun Registry Eşleşmeleri ([registry.ts](file:///d:/Github/ilyas-bozdemir/workdesk-360/packages/document-templates/src/registry.ts#L424-L535))

| Klasör                       | `id` (Kebab-Case / UI Çağrısı) | `registry` Anahtarı          | React Bileşen Adı                                                               |
| ---------------------------- | ------------------------------ | ---------------------------- | ------------------------------------------------------------------------------- |
| `arastirma-mektubu`          | `arastirma-mektubu`            | `arastirma_mektubu`          | `ArastirmaMektubu`                                                              |
| `fiyat-arastirma-mektubu`    | `fiyat-arastirma-mektubu`      | `fiyat_arastirma_mektubu`    | `FiyatArastirmaMektubu`                                                         |
| `birim-fiyat-teklif-mektubu` | `birim-fiyat-teklif-mektubu`   | `birim_fiyat_teklif_mektubu` | `BirimFiyatTeklifMektubu` _(dosya adı: `BirimFiyatTeklifCetveli.template.tsx`)_ |
| `birim-fiyat-teklif-cetveli` | `birim-fiyat-teklif-cetveli`   | `birim_fiyat_teklif_cetveli` | `BirimFiyatCetveli`                                                             |

---

## Özet

1. UI butonu yalnızca **`'arastirma-mektubu'` gibi bir `documentId` +
   `dosyaId` + opsiyonel `selectedFirma`** verip `openDocument()` çağırır.
2. Veri her zaman **`DocumentEngine` -> `DefaultDocumentResolver` ->
   `TemplateResolver` (`data.mapping.ts`) + `smartMerge`** hattından gelir.
3. Görsel çizim hem ekranda (`DocumentPreviewCanvas`) hem PDF'te
   (`DocumentEngine.compileHtml`) **`<DocumentRenderer>` ->
   `<DefaultDocumentRenderer>` -> `<DocumentPage>` -> `definition.component`**
   zinciri üzerinden doğrudan `*.template.tsx` React bileşenini çağırır.
