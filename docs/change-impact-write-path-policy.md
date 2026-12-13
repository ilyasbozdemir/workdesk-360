# TEMİN 360 — Change Impact: Kalem Yazma Yolları ve Gateway Politikası

> Aşama 1.5 çıktısı. Yalnızca öneridir; üretim koduna dokunulmamıştır. Kaynak: Aşama 1.5 yazma yolu denetimi, bkz. [change-impact-uncertainty-review.md](change-impact-uncertainty-review.md) Madde 4-5.

## 1. Sınıflandırma ilkesi

Tüm yazma yolları aynı `propose → apply` akışına sokulmamalıdır. Üç sınıf önerilir:

- **A — Gateway zorunlu (etki analizi + onay):** Kullanıcının **mevcut** dosyanın kalemlerini değiştirdiği yollar.
- **B — Gateway'den geçer, farklı politika:** Toplu/yıkıcı ama kullanıcı kaynaklı yollar (sert blokaj veya zorunlu uyarı).
- **C — Gateway dışı (sistem istisnası):** Yeni dosya oluşturan, geliştirici aracı veya tüm-çalışma-alanı işlemleri; **etki analizi anlamsız**, ancak kendi güvenlik kuralları gerekir.

## 2. Yazma yolu envanteri ve politika

| Yazma yolu | Kaynak | İşlem | Tx | Kapsam | Gateway gerekli mi? | Gerekçe |
| --- | --- | --- | --- | --- | --- | --- |
| `useMalzemeListesi.handleSaveEdit` (`:468-531`) | Kullanıcı | UPDATE tekil | Hayır (tek `db:run`) | Mevcut dosya | **A — Evet** | Alan bazlı etki; `itemChangeGuard` zaten kısmen sarıyor |
| `handleDeleteItem` (`:414-457`) | Kullanıcı | DELETE kalem + teklif | **Hayır** (2 ayrı `db:run`) | Mevcut dosya | **A — Evet** | Teklif kaybı; tx yok → kısmi hata riski |
| `useMalzemeTablosuActions.handleDeleteSelected` (`:67-113`) | Kullanıcı | DELETE toplu | **Hayır** (döngü) | Mevcut dosya | **A — Evet** | Toplu silme; `activeDosyaId` boşsa dosya filtresiz siler |
| `handleSaveAllExcelRows` (`:637-720`) | Kullanıcı (grid) | UPDATE toplu | Evet | Mevcut dosya | **A — Evet** | `tipi` farkı değişiklik sayımına dahil değil; değişmeyen satırları da yazıyor |
| `handleReorderItems` / `handleMoveItem` (`:533-558`) | Kullanıcı | UPDATE `sira_no` | Evet | Mevcut dosya | **A — Evet (`reorder`)** | Kabul `siraNo` eşlemesini bozar; şu an guard'sız |
| `handleAddItem` / `handleAddSelected` / `handleBatchInsertItems` | Kullanıcı | INSERT | Evet | Mevcut dosya | **A — Evet (`create`)** | Maliyet/teklif kapsamını değiştirir; şu an guard'sız |
| `handleSyncItemFromLibrary`, `handleApplyKatalogUpdates` | Kullanıcı (katalog) | UPDATE | tekil: Hayır / toplu: **Hayır** (döngü) | Mevcut dosya | **A — Evet** | Kaynak `catalog-sync`; kullanıcı onaylı ama etki analizi gerekir |
| `handleExcelImport` (`:115-170`) | Kullanıcı | INSERT toplu | **Hayır** (döngü) | Mevcut dosya | **A — Evet**, ayrıca **bozuk** | `'open-excel'` buffer döndürmüyor → çalışma zamanı hatası; olay yayınlamıyor |
| `linkManager.linkToDosya` — `replace_all` (`:101-133`) | Kullanıcı | DELETE+INSERT | Evet | Mevcut dosya | **B — Sert blokaj/zorunlu onay** | Teklifleri silmez (yetim bırakır), snapshot/`is_locked` kontrolü yok |
| `linkToDosya` — `append_*` (`:134-201`) | Kullanıcı | INSERT | Evet | Mevcut dosya | **A — Evet (`create`)** | Kalem ekleme |
| `hariciAktarimService.executeDossierEzmeSync` (`:440-993`) | Kullanıcı (harici dosya) | DELETE+INSERT | Evet (dosya başına) | Yeni **veya** mevcut | **Mevcut dosya: B; yeni dosya: C** | Kalem ID'lerini yeniler (`DATA_TIF_Kalem.temin_kalem_id` kırılır); snapshot kontrolü yok |
| `cloneDosya.cloneDosyaWithItems` (`:129-340`) | Kullanıcı | INSERT | **Hayır** | **Yeni** dosya | **C — Hayır** | Etkilenecek belge/teklif yok; ama tx eksikliği ayrı iyileştirme |
| `seedDosyalar.ts`, `seedUtils.ts` | Geliştirici aracı | DELETE/INSERT | Hayır | Tüm DB | **C — Hayır** | Dev aracı; **ayrıca `sqlGuard` WHERE'siz DELETE'i engelliyor → fiilen çalışmıyor** |
| `archive.ts` (`:80-249`) | Kullanıcı (yıllık arşiv) | INSERT arşiv DB + DELETE ana DB (cascade) | Evet | Çoklu dosya | **C — Hayır, ama ön koşul gerekli** | Etki analizi anlamsız; fakat arşiv kopyası hata yutuyorsa (`catch {}`) ana DB silinmemeli |
| Restore / LAN push-pull / GDrive restore | Kullanıcı/uzak | Tüm DB değişimi | Dosya düzeyi | Tüm çalışma alanı | **C — Hayır** | Satır düzeyi analiz anlamsız; sürüm/çakışma kontrolü gerekir |
| `schemaIntegrity` backfill/trigger | Sistem | UPDATE `dosya_id` | Hayır | Tüm DB | **C — Hayır** | Alan değerini anlamsal değiştirmez |
| `useDatabaseBrowser` (4 ham SQL yolu) | Kullanıcı (yönetici aracı) | UPDATE/INSERT/DELETE | Hayır | Herhangi | **B — Kapsam dışı bırak veya salt-okunur** | Gateway'i aşar; karar gerekli (Açık Soru 1) |
| `db:import-table-excel` (genel IPC) | Kullanıcı | Upsert | Evet | Herhangi tablo | **B — `DATA_TeminKalem` için allowlist ile engelle** | Tablo allowlist'i yok |
| `IhtiyacListesiTab.handleDeleteSelected` (`:185-208`) | Kullanıcı | DELETE toplu | Hayır | Dosya filtresiz | **Kaldır** | `@deprecated`, 0 aktif import; teklifleri yetim bırakır |
| `@temin360/direct-procurement-core` | — | **Yazmaz** (yalnız okur) | — | — | Gerekmez | Doğrulandı: `DATA_TeminKalem`'e yazma yok |

## 3. Kullanıcı ve sistem işlemleri ayrımı

- **Kullanıcı kaynaklı, mevcut dosya** → Gateway (`propose` → onay → `apply`). Kaynak etiketi (`ChangeSource`) ile politika ayrılır: `single-edit`, `delete`, `bulk-delete`, `excel`, `catalog-sync`, `reorder`, `create`, `ihtiyac-link`, `external-import`.
- **Sistem/yeni nesne** (`clone`, `seed`, `archive`, `restore`, `schemaIntegrity`) → Gateway dışı; etki analizi uygulanmaz. Bu istisnalar **mimari testte açık allowlist** ile tutulmalı (yeni bir yazma yolu sessizce istisna olamasın).
- **Bypass riski:** `useDatabaseBrowser` ve `db:import-table-excel` kullanıcı kaynaklıdır ve gateway'i tamamen atlar. Allowlist veya salt-okunur yapılmadıkça "tüm kalem yazmaları gateway'den geçer" garantisi **verilemez**.

## 4. Mevcut kusurlar (gateway tasarımının ön koşulları)

1. **Transaction yok:** `handleDeleteItem`, `handleDeleteSelected`, `handleApplyKatalogUpdates`, `handleExcelImport`, `cloneDosya` — kısmi hata durumunda tutarsızlık. Gateway tek `db:transaction` kullanmalı.
2. **Olay tutarsızlığı:** `handleReorderItems` yalnız `items:changed` yayınlar; `handleExcelImport`, `hariciAktarimService`, `DosyaBaglamaModal` hiç yayınlamaz. Gateway olayı tek noktadan yayınlamalı.
3. **`db:transaction` sonucu denetlenmiyor** (`handleReorderItems:552`): `{success:false}` dönse bile iyimser UI güncellenir.
4. **`PRAGMA foreign_keys` kapalı** (bkz. §5): FK'ya güvenen hiçbir akış çalışmaz.
5. **Snapshot / kilit kontrolü yok:** `linkManager`, `hariciAktarimService` `is_locked` ve snapshot'a bakmaz.

## 5. Teklif kayıtlarını koruma değerlendirmesi (`DATA_TeminKalemTeklif`)

**Doğrulanan fiili durum:**
- DDL `ON DELETE CASCADE` içerir (`DATA_TeminKalemTeklif.ts:28`).
- Normal oturumda `PRAGMA foreign_keys = ON` **çalıştırılmaz** (`DtmWorkspace.ts:410,426,626`); yalnız `replaceDatabase:958` ve `archive.ts:235`. Dolayısıyla **CASCADE fiilen kapalı**.
- Uygulama kalem silerken teklifleri **elle** siler (`handleDeleteItem:440`, `handleDeleteSelected:93`); `linkManager replace_all` ve `IhtiyacListesiTab` silmez → **yetim teklif**.
- Soft-delete sütunu yok (`DATA_TeminKalem`, `DATA_TeminKalemTeklif`). `sys_audit_logs` yalnızca adli iz tutar, geri yükleme sağlamaz.
- Yetim teklifleri toplayan sorgular: `PiyasaFiyatArastirmasiScreen.tsx:154`, `PillarsPiyasaFiyatTable.tsx:146`, `PiyasaFiyatArastirmasiModal.tsx:161`, `DosyaHizliIcerikPopover.tsx:124` (`COALESCE(tk.miktar,1)` ile şişirir), `useMalzemeListesi.ts:237` (hayalet uyarı).

**Sonuç:** Mevcut şemayla "kalem silinsin, teklifler canlı tabloda kalsın" **güvenle mümkün değil**: FK açılırsa teklifler gider, kapalıyken yetim kalıp 5 ekranı bozar. Seçenekler ve öneri: [change-impact-decision-record.md](change-impact-decision-record.md) ADR-4.

## 6. Açık sorular

1. `useDatabaseBrowser` ve `db:import-table-excel` gateway kapsamında mı, allowlist/salt-okunur mu olacak?
2. `hariciAktarimService` mevcut dosya üzerine yazma modu (`B`) sert blokaj mı yoksa zorunlu onay mı olacak?
3. Gateway öncesi düzeltilecek kusurlar (§4) Aşama 3'ün ön koşulu mu, yoksa gateway içinde mi çözülecek?
