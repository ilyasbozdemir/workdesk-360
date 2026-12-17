# TEMİN 360 — P1 Performans Optimizasyonu Kapanış Raporu

**Branch:** `fix/production-document-pipeline-c`

**HEAD:** `18a83409`

**Tarih:** 2026-12-17

**Kapsam:** Yalnızca TEMİN 360 belge veri çözümleme hattı. İhale/Personel/Süreç/Belge/Arşiv/Dosya/FlowDesk/2886 kapsam dışıdır.

## 1) Başlangıç Git durumu

- Başlangıç ve çalışma sonu HEAD commit'i `18a83409` (`fix/production-document-pipeline-c`).
- Çalışma ağacında **26 değiştirilmiş izlenen dosya** ve **10 izlenmeyen dosya** korunuyor; staged alan boş.
- Commit, push, tag, release, publish, reset, clean, stash, checkout veya geri alma işlemi yapılmadı. Mevcut WIP ve `18a83409` korundu.
- P1 kapsamında değişen dosyalar:
  - `packages/document-templates/src/resolver/mappingResolver.ts`
  - `packages/document-templates/src/resolver/helpers/resolveSingleColumn.ts`
  - `packages/document-templates/src/resolver/helpers/resolveAntetSatirlari.ts`
  - `packages/document-templates/src/resolver/helpers/resolveFormula.ts`
  - `packages/document-templates/src/resolver/helpers/resolveEvrakSayisi.ts`
  - `packages/document-templates/src/__tests__/p1PrefetchRegression.test.ts` (yeni)
  - `packages/document-templates/src/__tests__/p1MappingPerformance.test.ts` (yalnızca ek assertion'larla güçlendirildi)
  - `docs/reports/P1-performance-optimization-report.md` (bu rapor)
- `mappingResolver.test.ts` değiştirilmedi; mevcut 24 testi olduğu gibi korundu.

## 2) Önceki 19 sorguluk senaryonun yeniden üretim sonucu

Geçici envanter koşucusu `p1full.ts` ile `FiyatArastirmasiMapping` (`fiyat-arastirma-mektubu`) `kurumEmpty` senaryosunda (`TANIM_Kurum` sorgularına karşılık her seferinde `[]` dönen mock, `activeDosyaId = 42`) senaryo birebir üretildi.

### Değişiklik öncesi (kanıt: `p1full.now.out`, `kurumEmpty`)

- Toplam SQL: **19**
- Tekil `SELECT <kolon> AS res_val FROM TANIM_Kurum LIMIT 1` sorgusu: **6**

Sorgu sırası:

1. `SELECT * FROM DATA_TeminDosyasi WHERE id = ? LIMIT 1`
2. `SELECT * FROM TANIM_Kurum WHERE COALESCE(is_deleted, 0) = 0 ORDER BY id ASC LIMIT 1` (aktif kurum prefetch)
3. `SELECT * FROM TANIM_Personel WHERE id IN (?, ?, ?, ?, ?, ?, ?, ?)`
4. `SELECT * FROM TANIM_Firma WHERE id = ? LIMIT 1`
5. `SELECT * FROM TANIM_Birim WHERE id = ? LIMIT 1`
6. `SELECT * FROM TANIM_Kurum LIMIT 1` (`resolveEvrakSayisi` fallback probu)
7. `SELECT b.detsis_kodu, b.dtvt_kodu FROM DATA_TeminDosyasi d JOIN TANIM_Birim b ON d.birim_id = b.id WHERE d.id = ? LIMIT 1`
8. `SELECT makam_adi AS res_val FROM TANIM_Kurum LIMIT 1`
9. `SELECT kurum_adi, ust_kurum_adi, makam_adi, sunulacak_makam_secimi, sunulacak_kurum_adi, makam_adi_custom FROM TANIM_Kurum LIMIT 1`
10. `SELECT adres AS res_val FROM TANIM_Kurum LIMIT 1`
11. `SELECT eposta AS res_val FROM TANIM_Kurum LIMIT 1`
12. `SELECT faks AS res_val FROM TANIM_Kurum LIMIT 1`
13. `SELECT telefon AS res_val FROM TANIM_Kurum LIMIT 1`
14. `SELECT kep_adresi AS res_val FROM TANIM_Kurum LIMIT 1`
15. `SELECT tk.* ... FROM DATA_TeminKalem tk WHERE tk.temin_dosya_id = ? ...`
16. `SELECT df.id ... FROM DATA_TeminFirma df LEFT JOIN TANIM_Firma f ...`
17. `SELECT temin_kalem_id, temin_firma_id, birim_fiyat FROM DATA_TeminKalemTeklif ...`
18. `SELECT logo_sol, logo_sag FROM TANIM_Kurum LIMIT 1`
19. `SELECT key, value FROM settings WHERE key IN ('logoLeft', 'sol_logo', 'logoRight', 'sag_logo')`

### Değişiklik sonrası (kanıt: `p1full.after.detail.out`, aynı senaryo)

- Toplam SQL: **10** (19 → 10)
- Tekil `SELECT <kolon> AS res_val FROM TANIM_Kurum LIMIT 1` sorgusu: **0** (6 → 0)
- Kalan 10 sorgu: dosya prefetch, aktif kurum prefetch, personel toplu prefetch, firma prefetch, birim prefetch, `SELECT * FROM TANIM_Kurum LIMIT 1` tek seferlik filtresiz fallback probu, kalem toplu sorgusu, firma LEFT JOIN, teklif toplu sorgusu, `settings` logo fallback.
- Fonksiyonel değerler korunur: `kurumAdres/kurumTelefon/kurumEposta/kurumFaks/kurumKep = ""`, `sunulacakMakamAdi` dosyadaki `sunulacak_makam` değerini alır, `evrakSayisi = "96904102-934.01-0042"`, settings logo fallback'i çalışır. `p1PrefetchRegression.test.ts` ilgili testi bu değerleri doğrular.

## 3) Altı tek kolon sorgusunun ayrı ayrı analizi

Altı sorgunun tamamı aynı kök nedenin farklı kolon adlarıyla tekrarıdır: aktif kurum prefetch'i boş döndüğünde `prefetched.kurumRow = null` kalıyor; eski `resolveSingleColumn` yalnızca `prefetched.kurumRow` doluysa bellekten okuyordu. Boş prefetch'i "yüklendi ve boş" ayırt eden bir bayrak olmadığı için her alan kendi tekil `LIMIT 1` sorgusunu üretiyordu.

| # | Alan / kolon | Mapping dosyası ve yaklaşık satır | Önce üretilen SQL | Neden oluştu | Sonraki davranış |
|---|---|---|---|---|---|
| 1 | `sunulacakMakamAdi` → `makam_adi` | `packages/document-templates/src/templates/fiyat-arastirma-mektubu/data.mapping.ts` L135–138 (`sutun: "makam_adi"`) | `SELECT makam_adi AS res_val FROM TANIM_Kurum LIMIT 1` | `prefetched.kurumRow` boş; tekil kolon yolu tetiklendi. Ardından aynı alan için `SELECT kurum_adi, ust_kurum_adi, makam_adi, sunulacak_makam_secimi, sunulacak_kurum_adi, makam_adi_custom FROM TANIM_Kurum LIMIT 1` dinamik fallback sorgusu da çalıştı. | `kurumRowLoaded + kurumPrefetchCompleted` ile tekil SELECT atlanır; dinamik fallback da `kurumRowLoaded` görüldüğü için atlanır; değer dosyadaki `sunulacak_makam` alanından gelir. |
| 2 | `kurumAdres` → `adres` | Aynı dosya L150–153 (`sutun: "adres"`) | `SELECT adres AS res_val FROM TANIM_Kurum LIMIT 1` | Aktif prefetch boş (`[]`); `prefetched.kurumRow` null; kolon satırda olmadığından tekil sorguya düşüldü. | Loaded-empty durumunda bellekten `undefined` döner, SQL atılmaz; sonuç `""` olarak normalize edilir. |
| 3 | `kurumEposta` → `eposta` | Aynı dosya L155–158 (`sutun: "eposta"`) | `SELECT eposta AS res_val FROM TANIM_Kurum LIMIT 1` | Aynı prefetch boşluk durumu. | Loaded-empty atlaması; ek sorgu yok. |
| 4 | `kurumFaks` → `faks` | Aynı dosya L160 (`sutun: "faks"`) | `SELECT faks AS res_val FROM TANIM_Kurum LIMIT 1` | Aynı prefetch boşluk durumu. | Loaded-empty atlaması; ek sorgu yok. |
| 5 | `kurumTelefon` → `telefon` | Aynı dosya L161–164 (`sutun: "telefon"`) | `SELECT telefon AS res_val FROM TANIM_Kurum LIMIT 1` | Aynı prefetch boşluk durumu. | Loaded-empty atlaması; ek sorgu yok. |
| 6 | `kurumKep` → `kep_adresi` | Aynı dosya L166–169 (`sutun: "kep_adresi"`) | `SELECT kep_adresi AS res_val FROM TANIM_Kurum LIMIT 1` | Aynı prefetch boşluk durumu. | Loaded-empty atlaması; ek sorgu yok. |

Not: `dataMapping` / `FiyatArastirmaMektubuMapping` içindeki aynı `makam_adi`, `adres`, `telefon`, `eposta`, `faks` alanları da aynı `resolveSingleColumn` yolunu kullanır; `FiyatArastirmaMektubuMapping` `kurumEmpty` senaryosunda 22 → 13 SQL ve 5 → 0 tekil kolon sorgusuna indi.

## 4) `TANIM_Kurum` fallback kök nedenleri

1. **Aktif prefetch boş sonucu "satır yok" ile "prefetch başarısız" arasında ayrılmıyordu.** `mappingResolver.ts` içindeki `SELECT * FROM TANIM_Kurum WHERE COALESCE(is_deleted, 0) = 0 ORDER BY id ASC LIMIT 1` sorgusu `[]` döndüğünde `kurumRow = null` oluyor; tüketici yardımcılar prefetch'in başarıyla tamamlandığını bilmediği için eski SQL fallback'lerini tekrar çalıştırıyordu.
2. **`resolveSingleColumn` tekil kolon fallback'i:** `prefetched.kurumRow` yoksa `SELECT <kolon> AS res_val FROM TANIM_Kurum LIMIT 1` üretiliyordu. Bu, altı tek kolon sorgusunun doğrudan kaynağıdır. `sunulacakMakamAdi` ayrıca `SELECT kurum_adi, ust_kurum_adi, makam_adi, ... FROM TANIM_Kurum LIMIT 1` dinamik fallback'ini ve `ihtiyacYeri` için `SELECT alt_kurum_bizim, alt_kurum_bulunma, alt_kurum_tipi, kurum_tipi, kurum_adi FROM TANIM_Kurum LIMIT 1` fallback'ini üretiyordu.
3. **`resolveEvrakSayisi` fallback'i:** `prefetched.kurumRow` boşsa `SELECT * FROM TANIM_Kurum LIMIT 1` sorgusu her çağrıda tekrar çalışıyordu.
4. **`resolveAntetSatirlari` fallback'i:** `SELECT kurum_anteti, ust_kurum_adi, kurum_adi FROM TANIM_Kurum LIMIT 1` sorgusu prefetch boşken tekrar çalışıyordu.
5. **`resolveFormula` fallback'i:** `{{TANIM_Kurum.<kolon>}}` token'ları için `SELECT <kolon> FROM TANIM_Kurum LIMIT 1` fallback'i çalışıyordu.
6. **Logo fallback'i:** `SELECT logo_sol, logo_sag FROM TANIM_Kurum LIMIT 1` sorgusu aktif prefetch boşken de çalışıyordu.

### Soft-delete / filtresiz fallback semantic sınırı

Aktif prefetch `COALESCE(is_deleted, 0) = 0` filtresi uygular; eski tekil fallback sorguları filtresizdi. Bu nedenle "aktif prefetch başarıyla boş döndü" bilgisini doğrudan "tabloda hiç satır yok" kabul etmek, yalnızca soft-deleted satırı bulunan bir kurumda eski davranışı (filtresiz fallback ile o satırın okunmasını) değiştirebilirdi. Bu riski kapatmak için:

- `kurumRowLoaded`: Prefetch veya ilk filtresiz fallback'in kesin sonuç verdiğini gösterir.
- `kurumPrefetchCompleted`: Prefetch'in hata vermeden tamamlandığını gösterir. Yalnızca bu koşulda ve `kurumRow` hâlâ boşken, ilk filtresiz fallback sorgusuna bir kez izin verilir.
- İlk filtresiz fallback de boş dönerse `kurumRowLoaded = true` yapılır ve sonraki alanlar aynı sorguyu tekrarlamaz.
- Prefetch hata verirse (`catch`) `completed = false`, `loaded = false` kalır; eski fallback yolu tamamen korunur.
- `p1PrefetchRegression.test.ts` içindeki `prefetch aktif kurum bulamazsa filtresiz fallback satırı korunur ve tekrar sorgulanmaz` testi, aktif prefetch boşken filtresiz fallback'in `${KURUM_ROW}` değerini tek sorguda koruduğunu doğrular.

## 5) Yapılan değişiklikler ve dosya/fonksiyon/satır bilgileri

| Dosya | Fonksiyon / bölüm | Satır(lar) | Değişiklik ve gerekçe |
|---|---|---|---|
| `packages/document-templates/src/resolver/helpers/resolveSingleColumn.ts` | `PrefetchedTableContext` | L4–30 | Mevcut bağlama `kurumRowLoaded`, `kurumPrefetchCompleted`, `personelFirstRow`, `personelFirstRowLoaded` alanları eklendi. Yeni global cache oluşturulmadı. |
| `packages/document-templates/src/resolver/helpers/resolveSingleColumn.ts` | `resolveSingleColumn` — `TANIM_Kurum` prefetch okuma | L184–203 | `kurumRow` doluysa bellekten okur; loaded-empty ise tekil SELECT atmaz. Prefetch tamamlanmamışsa eski sorgu yolu korunur. |
| `packages/document-templates/src/resolver/helpers/resolveSingleColumn.ts` | `resolveSingleColumn` — filtresiz `TANIM_Personel` | L207–220 | `personelFirstRowLoaded` ise kolon başına `SELECT <kolon> AS res_val FROM TANIM_Personel LIMIT 1` yerine prefetch satırını kullanır; kolon eksikse eski yola düşer. |
| `packages/document-templates/src/resolver/helpers/resolveSingleColumn.ts` | Filtresiz fallback sonrası işaretleme | L253–269 | `TANIM_Kurum` tekil fallback'i de boş dönerse `kurumRowLoaded = true` yapılarak sonraki alanlarda tekrar sorgu engellenir. |
| `packages/document-templates/src/resolver/helpers/resolveSingleColumn.ts` | `sunulacakMakamAdi` dinamik fallback | L281–297 | `kurumRowLoaded` iken dinamik `SELECT kurum_adi, ust_kurum_adi, ...` sorgusu atlanır; dosya `sunulacak_makam` varsayılanı korunur. |
| `packages/document-templates/src/resolver/helpers/resolveSingleColumn.ts` | `ihtiyacYeri` `TANIM_Kurum` fallback | L440–457 | Loaded-empty durumunda `SELECT alt_kurum_bizim, ...` fallback'i atlanır; mevcut fallback hiyerarşisi korunur. |
| `packages/document-templates/src/resolver/mappingResolver.ts` | `resolveTemplateData` — prefetch bağlamı | L59–68 | `kurumRowLoaded`, `kurumPrefetchCompleted` ve `personelFirstRow` alanları başlatılır. |
| `packages/document-templates/src/resolver/mappingResolver.ts` | `resolveTemplateData` — `TANIM_Personel` ilk satır prefetch'i | L86–90, L119–120 | Mapping filtresiz `TANIM_Personel` kolonu içeriyorsa yalnız bir kez `SELECT * FROM TANIM_Personel LIMIT 1` çalıştırılır; ihtiyaç yoksa çalıştırılmaz. |
| `packages/document-templates/src/resolver/mappingResolver.ts` | `resolveTemplateData` — `TANIM_Kurum` prefetch sonucu | L92–117 | Aktif prefetch L99–102 `{loaded, completed, row}` döndürür; hata halinde filtresiz `SELECT * FROM TANIM_Kurum ORDER BY id ASC LIMIT 1` L104–110 denenir; başarısızlıkta `completed = false` kalır. |
| `packages/document-templates/src/resolver/mappingResolver.ts` | `resolveTemplateData` — yardımcı çağrılar | L200–233 | `prefetched` bağlamı `resolveEvrakSayisi`, `resolveAntetSatirlari` ve `resolveFormula` çağrılarına geçirilir. |
| `packages/document-templates/src/resolver/mappingResolver.ts` | Otomatik logo fallback'i | L299–311 | `kurumRowLoaded` ise `SELECT logo_sol, logo_sag FROM TANIM_Kurum LIMIT 1` atlanır; `settings` logo fallback'i korunur. |
| `packages/document-templates/src/resolver/helpers/resolveAntetSatirlari.ts` | `AntetSatirlariPrefetchedContext` ve kurum prefetch okuma | L3–8, L30–50 | Prefetch satırı eksiksizse 0 SQL; loaded-empty ise `SELECT kurum_anteti, ust_kurum_adi, kurum_adi ...` atlanır; eksik kolon fallback'i korunur. |
| `packages/document-templates/src/resolver/helpers/resolveAntetSatirlari.ts` | Dosya/birim satırı kullanımı | L124–160 | `dosyaRow` + `birimById` mevcutsa `SELECT d.antet_ek_satir ... LEFT JOIN TANIM_Birim` tekrarı atlanır; `antet_birim_gosterilsin=0` kuralı korunur. |
| `packages/document-templates/src/resolver/helpers/resolveFormula.ts` | `FormulaPrefetchedContext` ve token çözümü | L1–6, L48–90 | Dosya/kurum token'ları prefetch satırından okunur; loaded-empty kurum token'ında fallback SELECT atılmaz; kolon eksikse eski SELECT yolu ve `detsis_kodu = 0000000000`, `temin_no_clean` kuralları korunur. |
| `packages/document-templates/src/resolver/helpers/resolveEvrakSayisi.ts` | `EvrakSayisiPrefetchedContext` ve kurum/dosya probu | L72–107, L120–145, L183–190 | Aktif prefetch bağlamı kullanılır; loaded-empty sonrası gereksiz `SELECT * FROM TANIM_Kurum LIMIT 1` ve birim DETSİS JOIN tekrarları önlenir; gerektiğinde tek filtresiz prob korunur. |
| `packages/document-templates/src/__tests__/p1PrefetchRegression.test.ts` | Yeni regresyon testleri | L194–831 (15 test) | Antet, formül, personel prefetch; `FiyatArastirmasiMapping` kurum boş senaryosu (L485); `YaklasikMaliyetCetveliMapping` loaded-empty (L525); aktif prefetch boş + filtresiz fallback satırı (L557); prefetch hata fallback'i (L587); gerçek SQLite (`node:sqlite`) regresyonu (L661 ve devamı). |
| `packages/document-templates/src/__tests__/p1MappingPerformance.test.ts` | Performans assertion'ları | L110–117 | Mevcut assertion'lar korundu; ek olarak `executedSqls.length <= 10`, `SELECT * FROM TANIM_Kurum LIMIT 1` yokluğu ve `evrakSayisi` doğrulaması eklendi. Hiçbir mevcut assertion gevşetilmedi. |

Ek güvenceler:

- Şablon `.tsx` dosyalarına veya React/renderer katmanına SQL eklenmedi.
- Yeni resolver sınıfı, paralel registry veya global cache oluşturulmadı; mevcut `PrefetchedTableContext` genişletildi.
- `p1MappingPerformance.test.ts` içindeki `<= 25`, `<= 10`, `singleColNPlusOne === 0`, `elapsedMs < 100` eşikleri korundu.
- Zorunlu fallback ve iş kuralları (`T.C.` anteti, evrak sayısı formatı, `antet_birim_gosterilsin`, DETSİS varsayılanları, soft-delete filtresiz fallback uyumluluğu) korundu.

## 6) Önceki ve sonraki SQL sorgu sayısı

### Anahtar `kurumEmpty` senaryoları (aynı zenginleştirilmiş mock)

| Mapping | Önce SQL | Sonra SQL | Önce tekil `AS res_val` | Sonra tekil `AS res_val` |
|---|---:|---:|---:|---:|
| `FiyatArastirmasiMapping` | 19 | **10** | 6 | **0** |
| `FiyatArastirmaMektubuMapping` | 22 | **13** | 5 | **0** |
| `YaklasikMaliyetCetveliMapping` | 20 | **14** | 3 | **0** |
| `PiyasaFiyatArastirmaTutanagiMapping` | 21 | **15** | 3 | **0** |
| `DogrudanTeminOnayBelgesiMapping` | 15 | **10** | 3 | **1** (tek seferlik filtresiz `ust_kurum_adi` probu; toplam `<= 10`) |

### 78 mapping export'u genel envanteri (`p1full.ts`)

| Senaryo | Önce maksimum | Sonra maksimum | Not |
|---|---:|---:|---|
| `normal` | 12 | **12** | 0 tekil kolon sorgusu; değişim yok |
| `kurumEmpty` | 22 | **15** | Detaylı son çalıştırmada 78 kayıtta toplam 29 tek seferlik filtresiz prob; hedef senaryoda 6 → 0 |
| `dosyaEmpty` | 25 | **25** | Değişim yok; kurum verisi mevcut olduğu için tekil kurum sorgusu yok |

Önceki envanter çıktısı (`p1full.now.out`) ayrıntı satırlarını yalnızca 10 üzeri kayıtlar için bastığından, bu çıktıdaki 258 tekil sorgu 69 detaylı kaydı kapsar; eşik altındaki 9 kayıt detaysızdır. Sonraki tam detaylı çalıştırmada (`p1full.after.detail.out`) 78 kaydın tamamı basılmış ve toplam 29 tek seferlik prob görülmüştür. Bu problar `FiyatArastirmasiMapping` gibi hedef senaryoda oluşmaz; `DogrudanTeminOnayBelgesiMapping`, `YaklasikMaliyetCetveliMapping` ve benzeri bazı mapping'lerde `TANIM_Kurum` için ilk alan doğrudan `resolveSingleColumn` yoluna girdiğinde filtresiz fallback'i bir kez doğrulamak içindir.

## 7) Regresyon test sonuçları

| Kontrol | Sonuç |
|---|---|
| `pnpm --filter @temin360/document-templates test` | **79 test dosyası / 583 test geçti, 0 başarısız** |
| `pnpm --filter @temin360/document-templates typecheck` | **Geçti** |
| `pnpm --filter @worksuite-360/document-engine test` | **8 test dosyası / 50 test geçti, 0 başarısız** |
| `pnpm --filter @worksuite-360/document-engine typecheck` | **Geçti** |
| Desktop ilgili 8 test dosyası (P1/P2 belge okuma, preview, refresh, cleared fields, workspace evrak sayısı, lifecycle) | **8 test dosyası / 44 test geçti, 0 başarısız** |
| `pnpm --filter temin360-desktop typecheck:node` | **Geçti (exit 0)** |
| `pnpm --filter temin360-desktop typecheck:web` | **Geçti (exit 0)** |
| `node scripts/check-schema.mjs` | **Geçti** (58 tablo doğrulandı) |
| `node scripts/sync-manifests.mjs --check` | **Geçti** (manifest/YAML uyumlu) |
| `mappingResolver.test.ts` | 24/24 geçti (önceki 3 kırılma giderildi, fixture/assertion değiştirilmedi) |
| `p1PrefetchRegression.test.ts` | 15/15 geçti |
| `p1MappingPerformance.test.ts` | 1/1 geçti |
| `readPathSqlContract.test.ts` | 3/3 geçti |

Gerçek SQLite regresyonu `p1PrefetchRegression.test.ts` içinde Node 22 `node:sqlite` (`DatabaseSync`, bellek içi veritabanı) ile çalışır: gerçek tablolar, gerçek SQL yürütücü ve gerçek veri satırlarıyla `dogrudan-temin-onay-belgesi` ile `son-alim-fiyat-cetveli` akışları doğrulanır; `TANIM_Kurum` boş bırakıldığında `FiyatArastirmasiMapping` için tekil `AS res_val FROM TANIM_Kurum` sorgusu oluşmadığı ve `<= 10` SQL kaldığı kanıtlanır.

## 8) Performans ölçümleri ve ölçüm koşulları

- **SQL sayımı:** `p1full.ts` / `p1full.after.detail.out` geçici ölçüm düzeneği; Windows, Node v22.21.0, `tsx`; 39 şablon dizinindeki 78 mapping export'u (her `data.mapping.ts` için `Mapping` ve `dataMapping` export'ları) × `normal`, `kurumEmpty`, `dosyaEmpty` senaryoları. Zenginleştirilmiş mock, her SQL çağrısını kaydeder ve eksik/boş tablo durumunu kontrollü döndürür.
- **Birim testi eşiği:** `p1MappingPerformance.test.ts` içinde `DogrudanTeminOnayBelgesiMapping` için 25+ SQL tabanlı alan, `executedSqls.length <= 25`, ek güçlendirme `executedSqls.length <= 10`, `singleColNPlusOne === 0` ve `elapsedMs < 100` kontrolleri **geçti**. Vitest raporunda ilgili testin toplam süresi yaklaşık **20 ms** ölçüldü; `elapsedMs` değeri test tarafından ayrıca yazdırılmadığından bu süre Electron/gerçek kullanıcı algısı ölçümü olarak yorumlanmamalıdır.
- **Gerçek SQLite:** Node 22 `node:sqlite` `DatabaseSync` bellek içi modunda çalıştırıldı; paketlenmiş Electron uygulaması, Electron GUI, gerçek PDF motoru veya gerçek `better-sqlite3` runtime'ı ölçülmedi. `better-sqlite3` ABI uyuşmazlığı (140/127) nedeniyle bu ortamda gerçek Electron SQLite çalıştırması yapılmadı.
- **Sonuç:** Hedef `FiyatArastirmasiMapping` senaryosunda SQL 19 → 10, tekil kolon sorgusu 6 → 0; `normal` yolda maksimum 12 ve 0 tekil sorgu korundu; tüm ilgili test ve tip kontrolleri geçti.

## 9) Çözülemeyen sorunlar

1. **Soft-deleted yalnızca satır bulunan `TANIM_Kurum` durumu:** Aktif prefetch `[]` dönerken eski filtresiz fallback soft-deleted satırı okuyabiliyordu. Bu davranışı bozmamak için filtresiz prob bir kez çalışır; bazı mapping'lerde `kurumEmpty` altında kalan 29 tek seferlik `AS res_val` probu bu bilinçli uyumluluk kararının sonucudur. Bunlar kolon başına tekrar (N+1) değildir. Sıfır prob istenirse, aktif filtrenin soft-deleted satırları tamamen dışlayan otorite sayılması ürün kararı olarak ayrıca ele alınmalıdır; bu P1 değişikliği kapsamında mevcut sözleşme bozulmadı.
2. **Gerçek Electron SQLite runtime doğrulaması:** `better-sqlite3` Node/Electron ABI uyumsuzluğu (140/127) devam ediyor; gerçek SQLite kanıtı `node:sqlite` ile alındı. Paketlenmiş Electron uygulamasında gecikme/PDF üretim ölçümü bu turda kapsam dışıdır.
3. **Önceden bilinen, bu P1 değişiklikleriyle ilişkisiz desktop tam-suite hataları:** `MainSqlExecutor.test.ts` (`TANIM_Firma` eksik), `productionBackupAndIdentity.test.ts` (schema 51 `MIGRATION_REQUIRED`), `saveAsRegression.test.ts` (50 vs 53), `hariciAktarimRealSqlite.test.ts` (`teklif_toplami_kurus` ghost column), `KomisyonAtamaTable.test.tsx` (eski `Yeni Üye Ekle` etiketi). Bu turda ilgili 8 desktop test dosyası çalıştırıldı ve geçti; tam-suite hataları kapsam dışı ve açık kayıtlıdır.
4. **P2/P3 kapsamındaki açık işler:** Preview resolution / `DossierDocumentContext` örtüşmesi, `DocumentPage.tsx` içindeki sabit A4/`p-8`, P5 assertion eksikleri (`evrakSayisi`/`_clearedFields`/fiyat detayları) ve tarihsel E2 proof boşlukları bu P1 performans kapanışının dışındadır; ayrı takip gerektirir.

## 10) P1 kapanış değerlendirmesi

**P1 performans hedefi kanıtlanmış şekilde tamamlandı (proven complete).** Önceki 19 SQL / 6 tekil kolon senaryosu birebir yeniden üretildi ve 10 SQL / 0 tekil kolon sorgusuna indirildi; `FiyatArastirmaMektubuMapping`, `YaklasikMaliyetCetveliMapping`, `PiyasaFiyatArastirmaTutanagiMapping` ve `DogrudanTeminOnayBelgesiMapping` dahil anahtar mapping'lerde belirgin düşüş sağlandı. `normal` yol regresyonu oluşmadı; `document-templates` 583/583, `document-engine` 50/50, ilgili desktop testleri 44/44 geçti; typecheck, schema ve manifest kontrolleri temiz. Mevcut assertion'lar gevşetilmedi, SQL template/renderer katmanına taşınmadı, yeni global cache eklenmedi ve zorunlu fallback/soft-delete davranışları regresyon testleriyle korundu. P1 kapsamında açık blokör yoktur; kalan 29 tek seferlik prob, Electron ABI kısıtı ve P2/P3 işleri P1 kapanışını bloklamaz.
