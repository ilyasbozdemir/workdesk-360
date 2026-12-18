# TEMİN 360 — Aşama 1: İhtiyaç Değişiklik Etki & Bağımlılık Envanter Raporu

> **Üretim:** `node --experimental-strip-types scripts/inventory-impact.ts`
> (Salt okunur statik AST envanteri) **Kapsam:** Tüm belge şablonları
> (`data.mapping.ts` + `ancillary-mappings.ts` + `registry.ts`),
> `DefaultDocumentResolver.ts`, `useMalzemeListesi.ts`, `MalzemeTablosu.tsx`,
> `MalzemeDosyalariPopover.tsx` ve monorepo genelindeki tüm `DATA_TeminKalem`
> yazma yolları.

## 1. Özet Metrikler

| Metrik                                                             | Değer |
| ------------------------------------------------------------------ | ----: |
| Toplam İncelenen Şablon / Mapping                                  |    38 |
| `templateRegistry` Kayıtlı Şablon                                  |    30 |
| `templateRegistry` Dışı Klasör Şablonu                             |     2 |
| Yardımcı (Ancillary) Mapping                                       |     6 |
| `data.mapping.ts` içinde `DATA_TeminKalem` Kullanan Şablon         |    16 |
| `DATA_TeminKalem` Doğrudan Olmadan Maliyet/Kalem Referanslı Şablon |    12 |
| Tespit Edilen `DATA_TeminKalem` Yazma Yolu (Toplam)                |    24 |
| Aktif İş Akışı Yazma Yolu (Seed/Arşiv Hariç)                       |    19 |
| Toplam BELİRSİZ / Netleştirme Gerektiren Bulgu                     |    35 |

## 2. Şablon Bağımlılık Envanteri

| templateKey                              | Ad                                                                 |  Kayıtlı  | Tablolar                                                                                                                        | `DATA_TeminKalem` | Kapsam          | Açık Eşlenen `ItemField`                                    | Wildcard (`*`) | Maliyet Türevli / Not            |
| ---------------------------------------- | ------------------------------------------------------------------ | :-------: | ------------------------------------------------------------------------------------------------------------------------------- | :---------------: | --------------- | ----------------------------------------------------------- | :------------: | -------------------------------- |
| `ihtiyac-listesi`                        | İhtiyaç Listesi                                                    |   Evet    | `DATA_IhtiyacRaporu`, `DATA_TeminDosyasi`, `DATA_TeminKalem`, `TANIM_Kurum`, `TANIM_Personel`                                   |       Evet        | `dossier-items` | kalem_adi, aciklama, miktar, birim, kdv, tasinir_kodu       |   Evet (`*`)   | -                                |
| `ihtiyac-talep-formu`                    | İhtiyaç Talep Formu                                                |   Evet    | `DATA_TeminDosyasi`, `DATA_TeminKalem`, `TANIM_Kurum`                                                                           |       Evet        | `dossier-items` | kalem_adi, aciklama, miktar, birim, kdv, tasinir_kodu       |   Evet (`*`)   | -                                |
| `luzum-muzekkeresi`                      | Lüzum Müzekkeresi                                                  |   Evet    | `DATA_TeminDosyasi`, `DATA_TeminKalem`, `TANIM_Kurum`, `TANIM_Personel`                                                         |       Evet        | `dossier-items` | kalem_adi, aciklama, miktar, birim, kdv, tasinir_kodu       |   Evet (`*`)   | -                                |
| `luzum-muzekkeresi-onay-eki`             | Lüzum Müzekkeresi Onay Eki                                         |   Evet    | `DATA_TeminDosyasi`, `DATA_TeminKalem`, `TANIM_Kurum`, `TANIM_Personel`                                                         |       Evet        | `dossier-items` | kalem_adi, aciklama, miktar, birim, kdv, tasinir_kodu       |   Evet (`*`)   | -                                |
| `luzum-muzekkeresi-teslim-tesellum`      | Lüzum Müzekkeresi Teslim Tesellüm Tutanağı                         |   Evet    | `DATA_TeminDosyasi`, `DATA_TeminKalem`, `TANIM_Firma`, `TANIM_Kurum`                                                            |       Evet        | `dossier-items` | kalem_adi, aciklama, miktar, birim, kdv, tasinir_kodu       |   Evet (`*`)   | -                                |
| `harcama-talimati`                       | Harcama Talimatı                                                   |   Evet    | `DATA_TeminDosyasi`, `DATA_TeminKomisyon`, `TANIM_Kurum`                                                                        |       Hayır       | `none`          | -                                                           |     Hayır      | Maliyet: 1 alan; ⚠️ 1 belirsiz   |
| `komisyon-gorevlendirme-onayi`           | Piyasa Fiyat Araştırması ve Muayene Kabul Görevlendirme Onayı      |   Evet    | `DATA_TeminDosyasi`, `DATA_TeminKomisyon`, `TANIM_Kurum`                                                                        |       Hayır       | `none`          | -                                                           |     Hayır      | ⚠️ 1 belirsiz                    |
| `komisyon-gorevlendirme-onayi-eki`       | Görevlendirilen Komisyon ve Personel Listesi Eki                   |   Evet    | `DATA_TeminDosyasi`, `DATA_TeminKomisyon`, `TANIM_Kurum`                                                                        |       Hayır       | `none`          | -                                                           |     Hayır      | -                                |
| `piyasa-fiyat-arastirma-gorevlendirmesi` | Piyasa Fiyat Araştırma Görevlendirme Onayı                         |   Evet    | `DATA_TeminDosyasi`, `DATA_TeminKomisyon`, `TANIM_Kurum`                                                                        |       Hayır       | `none`          | -                                                           |     Hayır      | -                                |
| `son-alim-fiyat-cetveli`                 | Son Alım Fiyat Araştırma ve Mukayese Cetveli                       |   Evet    | `DATA_TeminDosyasi`, `DATA_TeminKalem`, `TANIM_Kurum`, `TANIM_Personel`                                                         |       Evet        | `dossier-items` | kalem_adi, aciklama, miktar, birim, kdv, tasinir_kodu, sira |   Evet (`*`)   | -                                |
| `fiyat-arastirma-mektubu`                | Birim Fiyat Teklif Mektubu ve Fiyat İsteme Formu                   |   Evet    | `DATA_TeminDosyasi`, `DATA_TeminKalem`, `DATA_TeminKomisyon`, `TANIM_Kurum`                                                     |       Evet        | `dossier-items` | kalem_adi, aciklama, miktar, birim                          |   Evet (`*`)   | ⚠️ 1 belirsiz                    |
| `birim-fiyat-teklif-mektubu`             | Birim Fiyat Teklif Mektubu                                         |   Evet    | `DATA_TeminDosyasi`, `DATA_TeminKalem`, `TANIM_Kurum`                                                                           |       Evet        | `dossier-items` | kalem_adi, aciklama, miktar, birim                          |   Evet (`*`)   | ⚠️ 1 belirsiz                    |
| `arastirma-mektubu`                      | Piyasa Fiyat Araştırma ve Teklif İsteme Mektubu                    |   Evet    | `DATA_TeminDosyasi`, `DATA_TeminKalem`, `DATA_TeminKomisyon`, `TANIM_Kurum`                                                     |       Evet        | `dossier-items` | kalem_adi, aciklama, miktar, birim                          |   Evet (`*`)   | ⚠️ 1 belirsiz                    |
| `yaklasik-maliyet-cetveli`               | Yaklaşık Maliyet Hesap Cetveli                                     |   Evet    | `DATA_TeminDosyasi`, `DATA_TeminFirma`, `DATA_TeminKalem`, `DATA_TeminKomisyon`, `TANIM_Kurum`, `TANIM_Personel`                |       Evet        | `dossier-items` | kalem_adi, aciklama, miktar, birim, sira                    |   Evet (`*`)   | Maliyet: 1 alan; DATA_TeminFirma |
| `piyasa-fiyat-arastirma-tutanagi`        | Piyasa Fiyat Araştırması Tutanağı                                  |   Evet    | `DATA_TeminDosyasi`, `DATA_TeminFirma`, `DATA_TeminKalem`, `DATA_TeminKomisyon`, `TANIM_Firma`, `TANIM_Kurum`, `TANIM_Personel` |       Evet        | `dossier-items` | kalem_adi, aciklama, miktar, birim                          |   Evet (`*`)   | Maliyet: 1 alan; DATA_TeminFirma |
| `kabul-edilen-teklif`                    | Sipariş Mektubu ve Tebliğ-Tebellüğ Belgesi                         |   Evet    | `DATA_TeminDosyasi`, `DATA_TeminKalem`, `TANIM_Kurum`                                                                           |       Evet        | `dossier-items` | kalem_adi, aciklama, miktar, birim                          |   Evet (`*`)   | ⚠️ 1 belirsiz                    |
| `dogrudan-temin-onay-belgesi`            | Harcama Talimatı                                                   |   Evet    | `DATA_TeminDosyasi`, `TANIM_Kurum`                                                                                              |   Dolaylı (TSX)   | `uncertain`     | -                                                           |     Hayır      | Maliyet: 1 alan; ⚠️ 3 belirsiz   |
| `dogrudan-temin-sonuc-onay-belgesi`      | Piyasa Fiyat Araştırması Sonuç Onay Belgesi                        |   Evet    | `DATA_TeminDosyasi`, `TANIM_Kurum`                                                                                              |   Dolaylı (TSX)   | `uncertain`     | -                                                           |     Hayır      | Maliyet: 1 alan; ⚠️ 4 belirsiz   |
| `butce-sorgusu`                          | Bütçe Ödenek Kontrol ve Bloke Belgesi                              |   Evet    | `DATA_TeminDosyasi`, `TANIM_Kurum`                                                                                              |       Hayır       | `none`          | -                                                           |     Hayır      | -                                |
| `dogrudan-temin-sozlesmesi`              | Doğrudan Temin Mal / Hizmet Alımı Tip Sözleşmesi                   |   Evet    | `DATA_TeminDosyasi`, `TANIM_Kurum`                                                                                              |   Dolaylı (TSX)   | `uncertain`     | -                                                           |     Hayır      | Maliyet: 1 alan; ⚠️ 3 belirsiz   |
| `sozlesmeye-davet`                       | Sözleşmeye Davet Mektubu                                           |   Evet    | `DATA_TeminDosyasi`, `DATA_TeminKalem`, `TANIM_Kurum`                                                                           |       Evet        | `dossier-items` | kalem_adi, aciklama, miktar, birim                          |   Evet (`*`)   | -                                |
| `muayene-kabul-tutanagi`                 | Mal Alımları Muayene ve Kabul Komisyonu Tutanağı                   |   Evet    | `DATA_TeminDosyasi`, `DATA_TeminKalem`, `TANIM_Kurum`                                                                           |       Evet        | `dossier-items` | kalem_adi, aciklama, miktar, birim                          |   Evet (`*`)   | ⚠️ 1 belirsiz                    |
| `muayene-kabul-komisyonu`                | Muayene ve Kabul Komisyonu Görevlendirmesi                         |   Evet    | `DATA_TeminDosyasi`, `DATA_TeminKomisyon`, `TANIM_Kurum`                                                                        |       Hayır       | `none`          | -                                                           |     Hayır      | -                                |
| `kik048-yapim-gecici-kabul-teklif`       | Yapım İşleri Geçici Kabul Teklif Belgesi                           |   Evet    | `DATA_TeminDosyasi`                                                                                                             |       Hayır       | `none`          | -                                                           |     Hayır      | Maliyet: 1 alan; ⚠️ 1 belirsiz   |
| `kik049-yapim-gecici-kabul-tutanagi`     | Yapım İşleri Geçici Kabul Tutanağı                                 |   Evet    | `DATA_TeminDosyasi`, `TANIM_Kurum`                                                                                              |       Hayır       | `none`          | -                                                           |     Hayır      | Maliyet: 1 alan; ⚠️ 1 belirsiz   |
| `kik050-yapim-kesin-kabul-teklif`        | Yapım İşleri Kesin Kabul Teklif Belgesi                            |   Evet    | `DATA_TeminDosyasi`                                                                                                             |       Hayır       | `none`          | -                                                           |     Hayır      | Maliyet: 1 alan; ⚠️ 1 belirsiz   |
| `kik051-yapim-kesin-kabul-tutanagi`      | Yapım İşleri Kesin Kabul Tutanağı                                  |   Evet    | `DATA_TeminDosyasi`, `TANIM_Kurum`                                                                                              |       Hayır       | `none`          | -                                                           |     Hayır      | Maliyet: 1 alan; ⚠️ 1 belirsiz   |
| `harcama-pusulasi`                       | Harcama Pusulası ve Klasör Dizi Fihristi                           |   Evet    | `DATA_TeminDosyasi`, `TANIM_Kurum`                                                                                              |   Dolaylı (TSX)   | `uncertain`     | -                                                           |     Hayır      | ⚠️ 1 belirsiz                    |
| `odeme-yazisi`                           | Muhasebe / Malmüdürlüğü Ödeme Gönderme Müzekkeresi                 |   Evet    | `DATA_TeminDosyasi`, `TANIM_Kurum`                                                                                              |       Hayır       | `none`          | -                                                           |     Hayır      | ⚠️ 1 belirsiz                    |
| `dogrudan-temin-dosyasi`                 | Doğrudan Temin Dosyası (Dosya Kapağı)                              |   Evet    | `DATA_TeminDosyasi`, `TANIM_Kurum`                                                                                              |       Hayır       | `none`          | -                                                           |     Hayır      | Maliyet: 3 alan; ⚠️ 1 belirsiz   |
| `tasinir-kayit-yetkilisi-gorusu`         | tasinir-kayit-yetkilisi-gorusu (templateRegistry'de kayıtlı değil) | **HAYIR** | `DATA_TeminDosyasi`, `TANIM_Kurum`                                                                                              |   Dolaylı (TSX)   | `uncertain`     | -                                                           |     Hayır      | ⚠️ 2 belirsiz                    |
| `teknik-sartname`                        | teknik-sartname (templateRegistry'de kayıtlı değil)                | **HAYIR** | `DATA_TeminDosyasi`, `DATA_TeminKalem`, `TANIM_Kurum`                                                                           |       Evet        | `dossier-items` | kalem_adi, aciklama, miktar, birim                          |   Evet (`*`)   | ⚠️ 1 belirsiz                    |
| `tasinir-islem-fisi`                     | Taşınır İşlem Fişi (TİF) (Ancillary Mapping)                       |   Evet    | `DATA_TeminKalem`, `TANIM_Kurum`                                                                                                |       Evet        | `dossier-items` | kalem_adi, aciklama, miktar, birim                          |   Evet (`*`)   | ⚠️ 1 belirsiz                    |
| `ihale-kapagi`                           | İhale / Dosya Kapağı (Ancillary Mapping)                           |   Evet    | `DATA_TeminDosyasi`, `TANIM_Kurum`                                                                                              |       Hayır       | `none`          | -                                                           |     Hayır      | Maliyet: 1 alan; ⚠️ 1 belirsiz   |
| `kapak-ici-indeks-sablonu`               | Kapak İçi İndeks Şablonu (Ancillary Mapping)                       | Ancillary | `DATA_TeminDosyasi`, `TANIM_Kurum`                                                                                              |       Hayır       | `none`          | -                                                           |     Hayır      | -                                |
| `klasor-sirtligi-3cm`                    | Klasör Sırtlığı (3 cm) (Ancillary Mapping)                         | Ancillary | `DATA_TeminDosyasi`, `TANIM_Kurum`                                                                                              |       Hayır       | `none`          | -                                                           |     Hayır      | -                                |
| `klasor-sirtligi-5cm`                    | Klasör Sırtlığı (5 cm) (Ancillary Mapping)                         | Ancillary | `DATA_TeminDosyasi`, `TANIM_Kurum`                                                                                              |       Hayır       | `none`          | -                                                           |     Hayır      | -                                |
| `klasor-sirtligi-7-5cm`                  | Klasör Sırtlığı (7.5 cm) (Ancillary Mapping)                       | Ancillary | `DATA_TeminDosyasi`, `TANIM_Kurum`                                                                                              |       Hayır       | `none`          | -                                                           |     Hayır      | -                                |

## 3. `DATA_TeminKalem` Tablosuna Yazan Tüm Kod Yolları

| ID    | Kategori              | Dosya:Satır                                                                                                                                             | Fonksiyon                              |   SQL    | Kanal                  | Teklif Sil/Yaz | Snapshot Kontrol | Eşlenen `ItemField`                                                         | Ek Sütunlar      |
| ----- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- | :------: | ---------------------- | :------------: | :--------------: | --------------------------------------------------------------------------- | ---------------- |
| WP-01 | `bulk-delete`         | `apps/temin360-desktop/src/renderer/src/screens/dosya/sub-screens/components/MalzemeListesi/components/malzeme-tablosu/useMalzemeTablosuActions.ts:84`  | `handleDeleteSelected`                 | `DELETE` | `db:run`               |      Evet      |      Hayır       | -                                                                           | -                |
| WP-02 | `excel-import`        | `apps/temin360-desktop/src/renderer/src/screens/dosya/sub-screens/components/MalzemeListesi/components/malzeme-tablosu/useMalzemeTablosuActions.ts:131` | `handleExcelImport`                    | `INSERT` | `db:run`               |     Hayır      |      Hayır       | kalem_adi, aciklama, miktar, birim, kdv, tasinir_kodu, okas                 | tipi             |
| WP-03 | `create-single`       | `apps/temin360-desktop/src/renderer/src/screens/dosya/sub-screens/components/MalzemeListesi/useMalzemeListesi.ts:307`                                   | `handleAddItem`                        | `INSERT` | `db:transaction`       |     Hayır      |      Hayır       | kalem_adi, aciklama, miktar, birim, kdv, tasinir_kodu, okas                 | tipi             |
| WP-04 | `delete`              | `apps/temin360-desktop/src/renderer/src/screens/dosya/sub-screens/components/MalzemeListesi/useMalzemeListesi.ts:361`                                   | `handleDeleteItem`                     | `DELETE` | `db:run`               |      Evet      |      Hayır       | -                                                                           | -                |
| WP-05 | `single-edit`         | `apps/temin360-desktop/src/renderer/src/screens/dosya/sub-screens/components/MalzemeListesi/useMalzemeListesi.ts:413`                                   | `handleSaveEdit`                       | `UPDATE` | `db:run`               |     Hayır      |       Evet       | kalem_adi, aciklama, miktar, birim, kdv                                     | -                |
| WP-06 | `reorder`             | `apps/temin360-desktop/src/renderer/src/screens/dosya/sub-screens/components/MalzemeListesi/useMalzemeListesi.ts:445`                                   | `handleReorderItems`                   | `UPDATE` | `db:transaction`       |     Hayır      |      Hayır       | sira                                                                        | -                |
| WP-07 | `catalog-sync`        | `apps/temin360-desktop/src/renderer/src/screens/dosya/sub-screens/components/MalzemeListesi/useMalzemeListesi.ts:490`                                   | `handleSyncItemFromLibrary`            | `UPDATE` | `db:run`               |     Hayır      |      Hayır       | kalem_adi, birim, kdv, tasinir_kodu, okas                                   | tipi             |
| WP-08 | `excel-inline-edit`   | `apps/temin360-desktop/src/renderer/src/screens/dosya/sub-screens/components/MalzemeListesi/useMalzemeListesi.ts:525`                                   | `handleSaveAllExcelRows`               | `UPDATE` | `db:transaction`       |     Hayır      |      Hayır       | kalem_adi, aciklama, miktar, birim, kdv, tasinir_kodu, okas, sira           | tipi             |
| WP-09 | `create-library-bulk` | `apps/temin360-desktop/src/renderer/src/screens/dosya/sub-screens/components/MalzemeListesi/useMalzemeListesi.ts:581`                                   | `handleAddSelected`                    | `INSERT` | `db:transaction`       |     Hayır      |      Hayır       | kalem_adi, miktar, birim, kdv, tasinir_kodu, okas                           | tipi             |
| WP-10 | `create-batch`        | `apps/temin360-desktop/src/renderer/src/screens/dosya/sub-screens/components/MalzemeListesi/useMalzemeListesi.ts:695`                                   | `handleBatchInsertItems`               | `INSERT` | `db:transaction`       |     Hayır      |      Hayır       | kalem_adi, aciklama, miktar, birim, kdv, tasinir_kodu, okas                 | tipi             |
| WP-11 | `catalog-sync`        | `apps/temin360-desktop/src/renderer/src/screens/dosya/sub-screens/components/MalzemeListesi/useMalzemeListesi.ts:932`                                   | `handleApplyKatalogUpdates`            | `UPDATE` | `db:run`               |     Hayır      |      Hayır       | kalem_adi, aciklama, birim, kdv, tasinir_kodu, okas, poz_kodu               | tipi             |
| WP-12 | `bulk-delete`         | `apps/temin360-desktop/src/renderer/src/screens/dosyalar/tabs/IhtiyacListesiTab.tsx:199`                                                                | `handleDeleteSelected`                 | `DELETE` | `db:run`               |     Hayır      |      Hayır       | -                                                                           | -                |
| WP-13 | `external-import`     | `apps/temin360-desktop/src/renderer/src/screens/system/harici-aktarim/hariciAktarimService.ts:673`                                                      | `executeDossierEzmeSync`               | `DELETE` | `db:transaction`       |      Evet      |      Hayır       | -                                                                           | -                |
| WP-14 | `external-import`     | `apps/temin360-desktop/src/renderer/src/screens/system/harici-aktarim/hariciAktarimService.ts:696`                                                      | `executeDossierEzmeSync`               | `INSERT` | `db:transaction`       |      Evet      |      Hayır       | kalem_adi, aciklama, miktar, birim, kdv, tasinir_kodu, okas, poz_kodu, sira | tipi             |
| WP-15 | `ihtiyac-raporu-link` | `apps/temin360-desktop/src/renderer/src/services/ihtiyac-raporu/linkManager.ts:103`                                                                     | `linkToDosya`                          | `DELETE` | `dbClient.transaction` |     Hayır      |      Hayır       | -                                                                           | -                |
| WP-16 | `ihtiyac-raporu-link` | `apps/temin360-desktop/src/renderer/src/services/ihtiyac-raporu/linkManager.ts:111`                                                                     | `linkToDosya`                          | `INSERT` | `dbClient.transaction` |     Hayır      |      Hayır       | kalem_adi, aciklama, miktar, birim, kdv, tasinir_kodu, okas, poz_kodu, sira | tipi, updated_at |
| WP-17 | `ihtiyac-raporu-link` | `apps/temin360-desktop/src/renderer/src/services/ihtiyac-raporu/linkManager.ts:147`                                                                     | `linkToDosya`                          | `INSERT` | `dbClient.transaction` |     Hayır      |      Hayır       | kalem_adi, aciklama, miktar, birim, kdv, tasinir_kodu, okas, poz_kodu, sira | tipi, updated_at |
| WP-18 | `ihtiyac-raporu-link` | `apps/temin360-desktop/src/renderer/src/services/ihtiyac-raporu/linkManager.ts:178`                                                                     | `linkToDosya`                          | `INSERT` | `dbClient.transaction` |     Hayır      |      Hayır       | kalem_adi, aciklama, miktar, birim, kdv, tasinir_kodu, okas, poz_kodu, sira | tipi, updated_at |
| WP-19 | `seed-demo`           | `apps/temin360-desktop/src/renderer/src/services/seed/seedDosyalar.ts:51`                                                                               | `enrichExistingDosyalar`               | `DELETE` | `db:run`               |      Evet      |      Hayır       | -                                                                           | -                |
| WP-20 | `seed-demo`           | `apps/temin360-desktop/src/renderer/src/services/seed/seedDosyalar.ts:324`                                                                              | `enrichExistingDosyalar`               | `INSERT` | `db:run`               |      Evet      |      Hayır       | kalem_adi, aciklama, miktar, birim, kdv, tasinir_kodu                       | tipi             |
| WP-21 | `seed-demo`           | `apps/temin360-desktop/src/renderer/src/services/seed/seedDosyalar.ts:541`                                                                              | `deleteIhaleDosyalariFromDb`           | `DELETE` | `db:run`               |      Evet      |      Hayır       | -                                                                           | -                |
| WP-22 | `seed-demo`           | `apps/temin360-desktop/src/renderer/src/services/seed/seedUtils.ts:18`                                                                                  | `cleanExistingSeedData`                | `DELETE` | `db:run`               |      Evet      |      Hayır       | -                                                                           | -                |
| WP-23 | `clone-dossier`       | `apps/temin360-desktop/src/renderer/src/utils/cloneDosya.ts:249`                                                                                        | `cloneDosyaWithItems`                  | `INSERT` | `db:run`               |     Hayır      |      Hayır       | kalem_adi, aciklama, miktar, birim, kdv, tasinir_kodu, okas                 | tipi             |
| WP-24 | `archive-copy`        | `apps/temin360-desktop/src/main/archive.ts:177`                                                                                                         | `archiveDossiers (dynamic table copy)` | `INSERT` | `main-sqlite-direct`   |      Evet      |      Hayır       | kalem_adi, aciklama, miktar, birim, kdv, tasinir_kodu, okas, poz_kodu, sira | -                |

### Yazma Yollarına İlişkin Kritik Bulgular

- **WP-02 (`handleExcelImport` @
  `apps/temin360-desktop/src/renderer/src/screens/dosya/sub-screens/components/MalzemeListesi/components/malzeme-tablosu/useMalzemeTablosuActions.ts:131`):**
  Döngü içinde satır satır db:run INSERT yapar; transaction kullanmaz ve
  items:changed olayı yayınlamaz.
- **WP-05 (`handleSaveEdit` @
  `apps/temin360-desktop/src/renderer/src/screens/dosya/sub-screens/components/MalzemeListesi/useMalzemeListesi.ts:413`):**
  Mevcut koruma yalnızca kalem_adi değişikliğinde ve hasSnapshots=true iken
  confirm() gösterir; miktar/birim/kdv/aciklama değişikliklerinde uyarı yoktur.
  Ayrıca tasinir_kodu/okas_kodu/poz_no bu formdan düzenlenmez.
- **WP-11 (`handleApplyKatalogUpdates` @
  `apps/temin360-desktop/src/renderer/src/screens/dosya/sub-screens/components/MalzemeListesi/useMalzemeListesi.ts:932`):**
  Döngü içinde satır satır db:run UPDATE yapar; toplu transaction kullanmaz.
- **WP-12 (`handleDeleteSelected` @
  `apps/temin360-desktop/src/renderer/src/screens/dosyalar/tabs/IhtiyacListesiTab.tsx:199`):**
  Dosyalar ekranındaki ikincil toplu silme yolu; temin_dosya_id filtresi ve açık
  DATA_TeminKalemTeklif silmesi olmadan döngüde DELETE yapar (FK CASCADE
  bağımlı).
- **WP-24 (`archiveDossiers (dynamic table copy)` @
  `apps/temin360-desktop/src/main/archive.ts:177`):** Aktif çalışma veritabanına
  değil, yeni oluşturulan arşiv SQLite dosyasına kopyalar (gateway kapsamı dışı
  aday).

## 4. Alan Bazlı Eşleme Matrisi (`ItemField`)

| ItemField      | Gerçek DB Sütunu         | Şablon Alias’ları                                                       | Açık Bağımlı Şablon Sayısı | Wildcard (`*`) Şablon Sayısı | Yazan Kod Yolu Sayısı | Açıklama                                                                                                                                         |
| -------------- | ------------------------ | ----------------------------------------------------------------------- | -------------------------: | ---------------------------: | --------------------: | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `kalem_adi`    | `kalem_adi`              | `malzemeAdi`, `kalemAdi`, `imalatAdi`, `hizmetAdi`, `danismanlikKonusu` |                         16 |                            0 |                    18 | Tüm kalem listesi ve teklif/kabul belgelerinde görünür; mevcut handleSaveEdit yalnız bu alan için uyarı verir.                                   |
| `aciklama`     | `aciklama`, `poz_tanimi` | `ozelligi`, `aciklama`, `teknikTarifi`                                  |                         16 |                            0 |                    16 | Teknik şartname ve kalem özellik sütunlarında görünür; Yapım işlerinde poz_tanimi ile birleşir.                                                  |
| `miktar`       | `miktar`                 | `miktar`                                                                |                         16 |                            0 |                    16 | Yaklaşık maliyet, teklif toplamları, sipariş, sözleşme, muayene/kabul ve ödeme tutarlarını doğrudan etkiler.                                     |
| `birim`        | `birim`, `olcu_birimi`   | `birimi`, `birim`, `olcuBirimi`                                         |                         16 |                            0 |                    18 | Ölçü birimi değişimi teklif birim fiyatı ve miktar yorumunu geçersiz kılar.                                                                      |
| `kdv`          | `kdv_orani`              | `kdvOrani`                                                              |                          6 |                           10 |                    18 | KDV dahil/hariç maliyet ve fatura/ödeme hesaplarını etkiler (bazı belgelerde sütun olarak basılır).                                              |
| `tasinir_kodu` | `tasinir_kodu`           | `kodu`, `tasinirKodu`                                                   |                          6 |                           10 |                    17 | Mal alımı ihtiyaç listesi, TİF, taşınır kayıt görüşü ve stok eşleşmesinde kullanılır.                                                            |
| `okas`         | `okas_kodu`              | `okasKodu`                                                              |                          0 |                           16 |                    17 | DATA_TeminKalem.okas_kodu sütununda tutulur; çoğu data.mapping.ts altEslestirme içinde açıkça listelenmemiş (yalnız * wildcard üzerinden gelir). |
| `poz_kodu`     | `poz_no`                 | `kodu`, `pozNo`                                                         |                          0 |                           16 |                    10 | Yapım işleri kalemlerinde DATA_TeminKalem.poz_no; resolveTableArray.ts içinde kodu/pozNo olarak çözülür.                                         |
| `sira`         | `sira_no`                | `siraNo`                                                                |                          2 |                           14 |                    11 | DATA_TeminKalem.sira_no; DocumentTable görsel sıra numarasını 1..N indeksle üretse de ORDER BY COALESCE(sira_no, id) satır sırasını değiştirir.  |

## 5. `MalzemeDosyalariPopover.tsx` ve `DefaultDocumentResolver.ts` İnceleme Notları

- **`MalzemeDosyalariPopover.tsx`:** Salt okunurdur (`DATA_TeminKalem`,
  `DATA_TeminDosyasi`, `DATA_TeminKalemTeklif`, `TANIM_Birim`, `TANIM_Firma`,
  `DATA_TeminFirma` tablolarından yalnızca `SELECT` yapar). `DATA_TeminKalem`
  üzerine yazma yapmaz; çapraz dosya geçmişi ve birlikte alınan kalem analizi
  sunar.
- **`DefaultDocumentResolver.ts`:** `getTemplateMapping(templateKey)` üzerinden
  `TemplateResolver.resolve()` çağırır. `resolveTableArray.ts` içinde
  `DATA_TeminKalem` için `sutun: "*"` kullanıldığında tüm satır alanları +
  `DATA_TeminFirma` + `DATA_TeminKalemTeklif` birleştirilir.
  `IhtiyacListesiResolver`, `LuzumMuzekkeresiResolver` ve
  `IhtiyacTalepFormuResolver` doğrudan `DefaultDocumentResolver` alt
  sınıflarıdır.
- **`MalzemeTablosu.tsx`:** Kendi içinde SQL çalıştırmaz; tüm yazma işlemlerini
  `useMalzemeListesi.ts` (`handleSaveEdit`, `handleDeleteItem`,
  `handleReorderItems`, `handleMoveItem`, `handleSyncItemFromLibrary`,
  `handleSaveAllExcelRows`, `handleApplyKatalogUpdates`) ve
  `useMalzemeTablosuActions.ts` (`handleDeleteSelected`, `handleExcelImport`)
  üzerinden yürütür; ayrıca `IhtiyacRaporuBaglaModal` →
  `services/ihtiyac-raporu/linkManager.ts` yolunu tetikler.

## 6. BELİRSİZ (Doğrulanması / Karar Verilmesi Gerekenler)

Aşağıdaki maddeler statik kod analizinde kesin eşleşmeyen, çelişkili veya Aşama
2+ tasarım kararı gerektiren noktalardır; tahmin yapılmamıştır:

1. **[SCHEMA] `DATA_TeminKalem ek sütunları (ItemField dışında kalanlar)`:**
   DATA_TeminKalem tablosunda ItemField (9 alan) dışında şu sütunlar vardır:
   tipi, barkod_id, poz_yili, poz_tanimi, poz_grubu_ref_id, olcu_birimi,
   yapi_sinifi, hizmet_kodu, hizmet_sinifi, sure, personel_sayisi, meslek_kodu,
   fiyat_donemi, gorsel_url, gorseller. Bunların etki analizine dahil edilip
   edilmeyeceği Aşama 2 öncesi netleştirilmelidir. _(Kaynak:
   `packages/database/src/tables/DATA_TeminKalem.ts`)_
2. **[SCHEMA] `Geri alınamaz işlemlerin (Irreversible) DB kaynakları`:** Aşama 2
   ports.ts içindeki listIrreversibles(dosyaId) için stok düşümü (DATA_TIF /
   DATA_TIF_Kalem / ambar tabloları), kabul tutanağı (DATA_TeminBelge /
   DATA_TeminBelgeSnapshot), ödeme emri ve sonuç onayı durumlarının kesin SQLite
   kaynak tabloları ve durum değerleri Aşama 4 adaptörü öncesi doğrulanmalıdır.
   _(Kaynak: `packages/database/src/tables/`)_
3. **[RESOLVER]
   `DefaultDocumentResolver + resolveFirmsAndItems dolaylı kalem/maliyet enjeksiyonu`:**
   DefaultDocumentResolver.ts data.mapping.ts üzerinde TemplateResolver
   çalıştırır; ancak renderer önizleme hattı (previewDataLoader ->
   resolveFirmsAndItems.ts) data.mapping.ts içinde DATA_TeminKalem tanımı olmasa
   bile dosya kalemlerini ve teklif/kazanan firma özetlerini baseData içine
   enjekte edebilmektedir. Bu nedenle yalnız data.mapping.ts taraması dolaylı
   bağımlı belgeleri eksik gösterebilir. _(Kaynak:
   `packages/document-templates/src/engine/resolvers/DefaultDocumentResolver.ts & packages/document-templates/src/previewData/resolveFirmsAndItems.ts`)_
4. **[WRITE-PATH]
   `IhtiyacListesiTab.tsx ikincil silme yolu & harici aktarım/klonlama/seed ayrımı`:**
   Dosya detayındaki IhtiyacListesiTab.tsx:199 doğrudan DELETE FROM
   DATA_TeminKalem çalıştırmaktadır. Ayrıca hariciAktarimService.ts,
   cloneDosya.ts, linkManager.ts, seedDosyalar.ts ve archive.ts de
   DATA_TeminKalem yazar. Aşama 3 mimari kuralında seed/archive/clone
   dosyalarının istisna mı olacağı yoksa gateway üzerinden mi geçeceği
   netleştirilmelidir. _(Kaynak:
   `apps/temin360-desktop/src/renderer/src/screens/dosyalar/tabs/IhtiyacListesiTab.tsx:199`)_
5. **[WRITE-PATH] `DATA_TeminKalemTeklif üzerindeki doğrudan yazma yolları`:**
   handleDeleteItem (useMalzemeListesi.ts:356) ve handleDeleteSelected
   (useMalzemeTablosuActions.ts:78) kalem silmeden önce DATA_TeminKalemTeklif
   satırlarını da siler. Aşama 3’te silme işlemi gateway üzerinden çalışırken
   eski teklif kayıtlarının korunması vs. FK ON DELETE CASCADE davranışı
   (DATA_TeminKalemTeklif.ts:28) çatışabilir; gerçek şema FK davranışı dikkatle
   ele alınmalıdır. _(Kaynak:
   `packages/database/src/tables/DATA_TeminKalemTeklif.ts:28`)_
6. **[TEMPLATE]
   `registry.ts DEFAULT_CAPS.supportsKalemListesi=true varsayılanı`:** 8 adet
   kayıtlı şablon DEFAULT_CAPS üzerinden supportsKalemListesi=true miras alıyor
   ancak ne data.mapping.ts ne TSX bileşeni DATA_TeminKalem kullanıyor
   (harcama-talimati, butce-sorgusu, muayene-kabul-komisyonu,
   kik048-yapim-gecici-kabul-teklif, kik049-yapim-gecici-kabul-tutanagi,
   kik050-yapim-kesin-kabul-teklif, kik051-yapim-kesin-kabul-tutanagi,
   dogrudan-temin-dosyasi). Aşama 2 registry.ts bu flag'e değil gerçek
   veri/maliyet bağımlılığına göre tanımlanmalıdır. _(Kaynak:
   `packages/document-templates/src/registry.ts:119`)_
7. **[TEMPLATE] `harcama-talimati`:** DATA_TeminKalem doğrudan eşlenmemiş ancak
   kalem miktarı/tekliften türeyen maliyet alanlarına bağlı:
   DATA_TeminDosyasi.yaklasik_maliyet -> yaklasikMaliyet _(Kaynak:
   `packages/document-templates/src/templates/harcama-talimati/data.mapping.ts`)_
8. **[TEMPLATE] `komisyon-gorevlendirme-onayi`:** Aynı data.mapping.ts içinde ek
   mapping export'ları mevcut: IhaleKomisyonKarariMapping _(Kaynak:
   `packages/document-templates/src/templates/komisyon-gorevlendirme-onayi/data.mapping.ts`)_
9. **[TEMPLATE] `fiyat-arastirma-mektubu`:** Aynı data.mapping.ts içinde ek
   mapping export'ları mevcut: FiyatArastirmasiMapping,
   DagitimCizelgesiKarmaMapping _(Kaynak:
   `packages/document-templates/src/templates/fiyat-arastirma-mektubu/data.mapping.ts`)_
10. **[TEMPLATE] `birim-fiyat-teklif-mektubu`:** Aynı data.mapping.ts içinde ek
    mapping export'ları mevcut: BirimFiyatTeklifCetveliMapping,
    TeklifMektubuMapping _(Kaynak:
    `packages/document-templates/src/templates/birim-fiyat-teklif-mektubu/data.mapping.ts`)_
11. **[TEMPLATE] `arastirma-mektubu`:** Aynı data.mapping.ts içinde ek mapping
    export'ları mevcut: TeklifMektubuDagitimCizelgesiMapping,
    DagitimCizelgesiMapping _(Kaynak:
    `packages/document-templates/src/templates/arastirma-mektubu/data.mapping.ts`)_
12. **[TEMPLATE] `kabul-edilen-teklif`:** Aynı data.mapping.ts içinde ek mapping
    export'ları mevcut: KabulEdilenTeklifOdemeMapping _(Kaynak:
    `packages/document-templates/src/templates/kabul-edilen-teklif/data.mapping.ts`)_
13. **[TEMPLATE] `dogrudan-temin-onay-belgesi`:** data.mapping.ts içinde
    DATA_TeminKalem tanımı yok ancak şablon bileşeni kalem/tablo alanlarını
    referanslıyor
    (packages/document-templates/src/templates/dogrudan-temin-onay-belgesi/DogrudanTeminOnayBelgesi.hook.ts:110);
    veri previewData fallback veya snapshot üzerinden geliyor olabilir.
    _(Kaynak:
    `packages/document-templates/src/templates/dogrudan-temin-onay-belgesi/data.mapping.ts`)_
14. **[TEMPLATE] `dogrudan-temin-onay-belgesi`:** DATA_TeminKalem doğrudan
    eşlenmemiş ancak kalem miktarı/tekliften türeyen maliyet alanlarına bağlı:
    DATA_TeminDosyasi.yaklasik_maliyet -> yaklasikMaliyet _(Kaynak:
    `packages/document-templates/src/templates/dogrudan-temin-onay-belgesi/data.mapping.ts`)_
15. **[TEMPLATE] `dogrudan-temin-onay-belgesi`:** Aynı data.mapping.ts içinde ek
    mapping export'ları mevcut: DogrudanTeminSonucOnayBelgesiMapping,
    IdareOnayBelgesiMapping _(Kaynak:
    `packages/document-templates/src/templates/dogrudan-temin-onay-belgesi/data.mapping.ts`)_
16. **[TEMPLATE] `dogrudan-temin-sonuc-onay-belgesi`:** data.mapping.ts içinde
    DATA_TeminKalem tanımı yok ancak şablon bileşeni kalem/tablo alanlarını
    referanslıyor
    (packages/document-templates/src/templates/dogrudan-temin-onay-belgesi/DogrudanTeminOnayBelgesi.hook.ts:110);
    veri previewData fallback veya snapshot üzerinden geliyor olabilir.
    _(Kaynak:
    `packages/document-templates/src/templates/dogrudan-temin-onay-belgesi/data.mapping.ts`)_
17. **[TEMPLATE] `dogrudan-temin-sonuc-onay-belgesi`:** DATA_TeminKalem doğrudan
    eşlenmemiş ancak kalem miktarı/tekliften türeyen maliyet alanlarına bağlı:
    DATA_TeminDosyasi.yaklasik_maliyet -> yaklasikMaliyet _(Kaynak:
    `packages/document-templates/src/templates/dogrudan-temin-onay-belgesi/data.mapping.ts`)_
18. **[TEMPLATE] `dogrudan-temin-sonuc-onay-belgesi`:** Aynı data.mapping.ts
    içinde ek mapping export'ları mevcut: DogrudanTeminSonucOnayBelgesiMapping,
    IdareOnayBelgesiMapping _(Kaynak:
    `packages/document-templates/src/templates/dogrudan-temin-onay-belgesi/data.mapping.ts`)_
19. **[TEMPLATE] `dogrudan-temin-sonuc-onay-belgesi`:** Şablon kimliği
    (dogrudan-temin-sonuc-onay-belgesi) ile data.mapping.ts klasörü
    (dogrudan-temin-onay-belgesi) farklıdır; paylaşımlı mapping kullanılıyor.
    _(Kaynak:
    `packages/document-templates/src/templates/dogrudan-temin-onay-belgesi/data.mapping.ts`)_
20. **[TEMPLATE] `dogrudan-temin-sozlesmesi`:** data.mapping.ts içinde
    DATA_TeminKalem tanımı yok ancak şablon bileşeni kalem/tablo alanlarını
    referanslıyor
    (packages/document-templates/src/templates/dogrudan-temin-sozlesmesi/DogrudanTeminSozlesmesi.template.tsx:18);
    veri previewData fallback veya snapshot üzerinden geliyor olabilir.
    _(Kaynak:
    `packages/document-templates/src/templates/dogrudan-temin-sozlesmesi/data.mapping.ts`)_
21. **[TEMPLATE] `dogrudan-temin-sozlesmesi`:** DATA_TeminKalem doğrudan
    eşlenmemiş ancak kalem miktarı/tekliften türeyen maliyet alanlarına bağlı:
    DATA_TeminDosyasi.yaklasik_maliyet -> genelToplam _(Kaynak:
    `packages/document-templates/src/templates/dogrudan-temin-sozlesmesi/data.mapping.ts`)_
22. **[TEMPLATE] `dogrudan-temin-sozlesmesi`:** Aynı data.mapping.ts içinde ek
    mapping export'ları mevcut: DogrudanTeminSozlesmesiAlternatifMapping,
    DogrudanTeminSozlesmesiUzunMapping _(Kaynak:
    `packages/document-templates/src/templates/dogrudan-temin-sozlesmesi/data.mapping.ts`)_
23. **[TEMPLATE] `muayene-kabul-tutanagi`:** Aynı data.mapping.ts içinde ek
    mapping export'ları mevcut: HizmetIsleriKabulTeklifBelgesiMapping,
    HizmetIsleriKabulTutanagiMapping, HakedisRaporuMapping _(Kaynak:
    `packages/document-templates/src/templates/muayene-kabul-tutanagi/data.mapping.ts`)_
24. **[TEMPLATE] `kik048-yapim-gecici-kabul-teklif`:** DATA_TeminKalem doğrudan
    eşlenmemiş ancak kalem miktarı/tekliften türeyen maliyet alanlarına bağlı:
    DATA_TeminDosyasi.sozlesme_bedeli -> sozlesmeBedeli _(Kaynak:
    `packages/document-templates/src/templates/kik048-yapim-gecici-kabul-teklif/data.mapping.ts`)_
25. **[TEMPLATE] `kik049-yapim-gecici-kabul-tutanagi`:** DATA_TeminKalem
    doğrudan eşlenmemiş ancak kalem miktarı/tekliften türeyen maliyet alanlarına
    bağlı: DATA_TeminDosyasi.sozlesme_bedeli -> sozlesmeBedeli _(Kaynak:
    `packages/document-templates/src/templates/kik049-yapim-gecici-kabul-tutanagi/data.mapping.ts`)_
26. **[TEMPLATE] `kik050-yapim-kesin-kabul-teklif`:** DATA_TeminKalem doğrudan
    eşlenmemiş ancak kalem miktarı/tekliften türeyen maliyet alanlarına bağlı:
    DATA_TeminDosyasi.sozlesme_bedeli -> sozlesmeBedeli _(Kaynak:
    `packages/document-templates/src/templates/kik050-yapim-kesin-kabul-teklif/data.mapping.ts`)_
27. **[TEMPLATE] `kik051-yapim-kesin-kabul-tutanagi`:** DATA_TeminKalem doğrudan
    eşlenmemiş ancak kalem miktarı/tekliften türeyen maliyet alanlarına bağlı:
    DATA_TeminDosyasi.sozlesme_bedeli -> sozlesmeBedeli _(Kaynak:
    `packages/document-templates/src/templates/kik051-yapim-kesin-kabul-tutanagi/data.mapping.ts`)_
28. **[TEMPLATE] `harcama-pusulasi`:** data.mapping.ts içinde DATA_TeminKalem
    tanımı yok ancak şablon bileşeni kalem/tablo alanlarını referanslıyor
    (packages/document-templates/src/templates/harcama-pusulasi/HarcamaPusulasi.template.tsx:51);
    veri previewData fallback veya snapshot üzerinden geliyor olabilir.
    _(Kaynak:
    `packages/document-templates/src/templates/harcama-pusulasi/data.mapping.ts`)_
29. **[TEMPLATE] `odeme-yazisi`:** Aynı data.mapping.ts içinde ek mapping
    export'ları mevcut: OdemeEmriBelgesiMapping _(Kaynak:
    `packages/document-templates/src/templates/odeme-yazisi/data.mapping.ts`)_
30. **[TEMPLATE] `dogrudan-temin-dosyasi`:** DATA_TeminKalem doğrudan eşlenmemiş
    ancak kalem miktarı/tekliften türeyen maliyet alanlarına bağlı:
    DATA_TeminDosyasi.yaklasik_maliyet -> yaklasikMaliyet,
    DATA_TeminDosyasi.sozlesme_bedeli -> sozlesmeBedeli,
    DATA_TeminDosyasi.sozlesme_bedeli -> toplamTutar _(Kaynak:
    `packages/document-templates/src/templates/dogrudan-temin-dosyasi/data.mapping.ts`)_
31. **[TEMPLATE] `tasinir-kayit-yetkilisi-gorusu`:** data.mapping.ts içinde
    DATA_TeminKalem tanımı yok ancak şablon bileşeni kalem/tablo alanlarını
    referanslıyor
    (packages/document-templates/src/templates/tasinir-kayit-yetkilisi-gorusu/TasinirKayitYetkilisiGorusu.template.tsx:3);
    veri previewData fallback veya snapshot üzerinden geliyor olabilir.
    _(Kaynak:
    `packages/document-templates/src/templates/tasinir-kayit-yetkilisi-gorusu/data.mapping.ts`)_
32. **[TEMPLATE] `tasinir-kayit-yetkilisi-gorusu`:** Şablon klasörü ve
    data.mapping.ts mevcut ancak packages/document-templates/src/registry.ts
    (templateRegistry) içine kayıtlı değil. _(Kaynak:
    `packages/document-templates/src/templates/tasinir-kayit-yetkilisi-gorusu/data.mapping.ts`)_
33. **[TEMPLATE] `teknik-sartname`:** Şablon klasörü ve data.mapping.ts mevcut
    ancak packages/document-templates/src/registry.ts (templateRegistry) içine
    kayıtlı değil. _(Kaynak:
    `packages/document-templates/src/templates/teknik-sartname/data.mapping.ts`)_
34. **[TEMPLATE] `tasinir-islem-fisi`:** registry.ts içinde "tasinir-islem-fisi"
    alias'ı "muayene_kabul_komisyonu" şablonuna yönleniyor; ancak
    ancillary-mappings.ts içinde ayrı TasinirIslemFisiMapping (DATA_TeminKalem
    bağımlı) tanımlı. _(Kaynak:
    `packages/document-templates/src/constants/ancillary-mappings.ts`)_
35. **[TEMPLATE] `ihale-kapagi`:** DATA_TeminKalem doğrudan eşlenmemiş ancak
    kalem miktarı/tekliften türeyen maliyet alanlarına bağlı:
    DATA_TeminDosyasi.yaklasik_maliyet -> yaklasikMaliyet _(Kaynak:
    `packages/document-templates/src/constants/ancillary-mappings.ts`)_
