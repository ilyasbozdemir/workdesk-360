# TEMİN 360 — Change Impact: Doğrudan ve Dolaylı Bağımlılık Modeli

> Aşama 1.5 çıktısı. Yalnızca öneridir; üretim koduna eklenmemiştir. Kaynak bulgular: [change-impact-uncertainty-review.md](change-impact-uncertainty-review.md).

## 1. Mevcut modelin yeterliliği

Aşama 1'deki taslak kayıt modeli (`table`, `fields`, `scope`, `severity`, `recalc`) **tek hop'lu doğrudan bağımlılık** için yeterlidir (örn. `ihtiyac-listesi` → `DATA_TeminKalem.kalem_adi`). Ancak gerçek kodda doğrulanan şu durumları ifade edemez:

| Gerçek durum | Kanıt | Mevcut model |
| --- | --- | --- |
| Belge kalemi okumaz, `yaklasik_maliyet` okur; o da kalem × teklif'ten türer | Madde 7, 14, 17, 21 | İfade edilemez |
| Mapping `odenek_tutari` der, çözümleyici `yaklasik_maliyet`'e çevirir | `resolveSingleColumn.ts:81-82` (Madde 28) | İfade edilemez (gizli takma ad) |
| `poz_tanimi` / `olcu_birimi`, `aciklama` / `birim` yerine öncelikli okunur | `resolveTableArray.ts:409-414` (Madde 1) | Sütun→alan eşlemesi yok |
| TSX kalem bekler ama mapping boş (bozuk sözleşme) | Madde 20, 28 | Doğrulanmış/doğrulanmamış ayrımı yok |
| Mapping `DATA_TeminDosyasi`'nde olmayan sütunu okur (`sozlesme_bedeli`) | Madde 24-27, 30 | Şema boşluğu ifade edilemez |
| Snapshot'taki değer taze DB'den farklı güncellenir | `smartMerge.ts:170-186` vs `refreshPolicy.ts:79-91` (Madde 3) | Yenileme politikası yok |

**Karar:** Model, çok-hop'lu **grafik** olarak genişletilmeli. Gerekçe ve alternatifler ADR-1'dedir ([change-impact-decision-record.md](change-impact-decision-record.md)).

## 2. Kavramlar

- **Source field:** `DATA_TeminKalem` üzerindeki fiziksel sütun (canonical `ItemField`'a eşlenmiş).
- **Calculation node:** Kalem verisinden hesaplanan ara değer (`bid-total`, `estimated-cost`, `contract-amount`).
- **Derived field:** Hesaplama düğümünün kalıcı hedefi (`DATA_TeminDosyasi.yaklasik_maliyet`, `DATA_TeminFirma.teklif_toplami`).
- **Template consumer:** Derived/source alanı okuyan belge (`templateKey`).
- **Dependency edge:** `direct` (consumer → source) veya `derived` (consumer → derived → node → source).
- **Dependency chain:** Source'tan consumer'a giden kenar dizisi.
- **Verification:** `verified` (kodda izlendi) | `contract-gap` (TSX bekler, mapping boş) | `schema-gap` (okunan sütun şemada yok) | `unverified`.

## 3. Önerilen TypeScript tipleri (yalnızca taslak)

```ts
export type ItemField =
  | 'kalem_adi' | 'aciklama' | 'miktar' | 'birim' | 'kdv'
  | 'tasinir_kodu' | 'okas' | 'poz_kodu' | 'sira';

/** Fiziksel sütun → canonical alan. poz_tanimi→aciklama, olcu_birimi→birim eşlemesi zorunlu. */
export interface ColumnBinding {
  table: 'DATA_TeminKalem';
  column: string;
  field: ItemField;
  /** Okuma önceliği: resolveTableArray.ts'te poz_tanimi, aciklama'dan önce okunur. */
  readPriority?: number;
}

export type Verification =
  | { status: 'verified'; evidence: string[] }       // dosya:satır
  | { status: 'contract-gap'; evidence: string[] }   // TSX bekler, mapping yok
  | { status: 'schema-gap'; evidence: string[] }     // sütun şemada yok
  | { status: 'unverified'; reason: string };

export type CalcNodeId =
  | 'bid-total'          // DATA_TeminFirma.teklif_toplami
  | 'estimated-cost'     // DATA_TeminDosyasi.yaklasik_maliyet
  | 'contract-amount';   // genelToplam (yaklasik_maliyet takma adı)

export interface CalculationNode {
  id: CalcNodeId;
  /** Hangi kaynak alanlar bu düğümü etkiler. */
  inputs: ItemField[];
  /** Ek girdi: DATA_TeminKalemTeklif.birim_fiyat vb. */
  externalInputs: string[];
  /** Kalıcı hedef (derived field). */
  persistedAt: { table: string; column: string }[];
  /** Hesaplamayı yapan servis. */
  producedBy: string; // 'dossierPriceSyncService.ts:340'
  /** Başka düğümü besliyor mu? */
  feeds?: CalcNodeId[];
}

export type ChangeKind = 'update' | 'delete' | 'create' | 'reorder';

export interface DirectDependency {
  kind: 'direct';
  templateKey: string;
  fields: ItemField[];
  /** 'dossier-items' | 'single-item' */
  scope: 'dossier-items' | 'single-item';
  severity: Severity;
  verification: Verification;
}

export interface DerivedDependency {
  kind: 'derived';
  templateKey: string;
  /** Tüketilen derived alan (mapping'deki takma ad çözülmüş hâli). */
  consumes: { table: string; column: string; alias?: string };
  chain: CalcNodeId[];            // örn. ['bid-total','estimated-cost']
  /** Hangi değişiklikler zinciri tetikler. */
  triggers: { fields: ItemField[]; kinds: ChangeKind[] };
  recalc: CalcNodeId[];
  severity: Severity;
  verification: Verification;
}

export type Severity = 'none' | 'info' | 'warning' | 'critical' | 'unknown';
export type TemplateDependency = DirectDependency | DerivedDependency;
```

## 4. Örnek zincirler

### 4.1 Doğrulanmış (verified)

**Z1 — Maliyet zinciri:** `DATA_TeminKalem.miktar` ──× `DATA_TeminKalemTeklif.birim_fiyat` → `bid-total` (`DATA_TeminFirma.teklif_toplami`, `dossierPriceSyncService.ts:270-275`) → `estimated-cost` (`DATA_TeminDosyasi.yaklasik_maliyet`, `dossierPriceSyncService.ts:340,740`; `usePiyasaFiyatCalculation.ts:129,190`) → belgeler:

| Belge | Tüketim noktası | Tür |
| --- | --- | --- |
| `harcama-talimati` | `yaklasik_maliyet`, `odenek_tutari→yaklasik_maliyet` (`HarcamaTalimati.template.tsx:443,468`) | derived |
| `dogrudan-temin-onay-belgesi` / `-sonuc-onay-belgesi` | `yaklasikMaliyet`, `odenekTutari` (`...template.tsx:174-227`) | derived |
| `dogrudan-temin-sozlesmesi` | `genelToplam` ← `yaklasik_maliyet` (`data.mapping.ts:22-26`) | derived |
| `harcama-pusulasi` | `tutar` ← `odenek_tutari→yaklasik_maliyet` | derived |
| `dogrudan-temin-dosyasi` | `yaklasik_maliyet` (+ bozuk `sozlesme_bedeli` fallback) | derived |

**Z2 — Doğrudan mapping:** `DATA_TeminKalem` (`sutun:'*'`) → `resolveTableArray.ts:226-289` → 16 şablon (envanter bölüm 2). `poz_tanimi`, `olcu_birimi`, `hizmet_kodu` bu yolla belgeye girer.

**Z3 — Snapshot yolu:** `DATA_TeminBelgeSnapshot.veri_json` → `DocumentEngine.loadOrCreateDocument` (`DocumentEngine.ts:379-406`). Snapshot'ta kalem varsa **olduğu gibi döner** (taze DB okunmaz); kalem yoksa `smartMergeDocumentData` yalnız `sourceAmountFields`'ı tazeler. Sonuç: kalem içeren snapshot'lar kalem değişikliğinden **sessizce bayatlar**.

### 4.2 Bozuk / doğrulanmamış (ayrı işaretlenmeli)

| Zincir | Durum | Kanıt |
| --- | --- | --- |
| `kik048..051` → `sozlesme_bedeli` | `schema-gap` — sütun `DATA_TeminDosyasi`'nde yok, `""` döner | Madde 24-27 |
| `dogrudan-temin-sozlesmesi` TSX → `ihtiyacKalemleri` | `contract-gap` — mapping'de `DATA_TeminKalem` yok | Madde 20 |
| `harcama-pusulasi` TSX → `ihtiyacKalemleri` | `contract-gap` | Madde 28 |
| `tasinir-islem-fisi` → `DATA_TIF_Kalem.temin_kalem_id` | `verified` ama şablon `muayene_kabul_komisyonu`'na yönlenir | Madde 34 |
| `hakedis-raporu` → ? | `unverified` — iki çelişen alias | Madde 23 |
| `initialData` ile kalem enjeksiyonu | **Çalışmıyor** — prop düşürülüyor | Madde 3 |

### 4.3 Gerçek bağımlılık olmayanlar (yanlış pozitif riski)

`butce-sorgusu`, `muayene-kabul-komisyonu` ve komisyon görevlendirme şablonları: `supportsKalemListesi: true` yalnızca `DEFAULT_CAPS` mirası (`registry.ts:119`); kalem ve maliyet okumazlar (Madde 6). `previewData/resolve*` fonksiyonları üretimde çağrılmaz (Madde 3).

## 5. Alan bazlı tetikleme matrisi (öneri)

| Alan | Doğrudan etki | Derived zincir (`estimated-cost`) |
| --- | --- | --- |
| `kalem_adi` | kalem tablolu belgeler, `teknik-sartname` | Hayır |
| `aciklama` (+`poz_tanimi`) | `teknik-sartname`, özellik sütunlu belgeler | Hayır |
| `miktar` | kalem tablolu belgeler | **Evet** |
| `birim` (+`olcu_birimi`) | kalem tablolu belgeler | **Evet** (fiyat yorumu) |
| `kdv` | kalem tablolu belgeler (6 açık / 10 wildcard) | **Evet** (KDV dahil toplam) |
| `tasinir_kodu` | `ihtiyac-*`, `tasinir-islem-fisi`, `DATA_TIF_Kalem` | Hayır |
| `okas`, `poz_kodu` | yalnız wildcard şablonlar | Hayır |
| `sira` | sıralı çıktılar; kabul tutanağı `siraNo` eşlemesi | Hayır (**kabul için kritik**) |

## 6. Doğrulanmamış kalan noktalar

1. `DATA_TeminKalem.sira_no` değişiminin `kabulTutanaklari[].kalemler[].siraNo` eşlemesini bozması koddan kesin (Madde 2), ama gerçek kullanıcı verisinde sıklığı bilinmiyor.
2. `kdv_orani` değişiminin `yaklasik_maliyet`'i etkilediği: maliyet servisinde `kdv_tutari` teklif satırından geliyor; `DATA_TeminKalem.kdv_orani` değişince teklif satırlarının **otomatik** yeniden hesaplanıp hesaplanmadığı bu aşamada doğrulanmadı → **BELİRSİZ**.
3. `DATA_TeminDosyasi.sablon_tercihleri` içindeki `faturalar[]` tutarlarının kalemden türeyip türemediği doğrulanmadı → **BELİRSİZ**.
