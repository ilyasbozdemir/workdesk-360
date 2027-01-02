/* eslint-disable */
import Database from "better-sqlite3";
import {
  initSessionContext,
  registerDefaultAuditTriggers,
} from "./audit-trail";
import {
  recreateTableSafely,
  type SchemaSyncResult,
  syncDatabaseSchema,
} from "./schema-sync";
import {
  buildSqliteIndexDdl,
  createRegisteredIndexes,
  INDEX_REGISTRY,
  IndexCreationError,
  type IndexExecutionReport,
} from "./schema";
import type { LogicalIndex } from "./schema/types";
// ============================================================================
// 1. KURUM, TEŞKİLAT VE PERSONEL TANIMLARI
// ============================================================================
import { TANIM_Kurum } from "./tables/tanim-kurum.table";
import { TANIM_Birim } from "./tables/tanim-birim.table";
import { TANIM_Personel } from "./tables/tanim-personel.table";
import { TANIM_PersonelUnvanGecmisi } from "./tables/tanim-personel-unvan-gecmisi.table";
import { TANIM_Roller } from "./tables/tanim-roller.table";

// ============================================================================
// 2. MEVZUAT, SÜREÇ AŞAMALARI VE LİMİTLER
// ============================================================================
import { TANIM_Mevzuat } from "./tables/tanim-mevzuat.table";
import { TANIM_Asama } from "./tables/tanim-asama.table";
import { TANIM_AlimTuru } from "./tables/tanim-alim-turu.table";
import { TANIM_KikLimitDonemleri } from "./tables/tanim-kik-limit-donemleri.table";
import { TANIM_SurecTaslak } from "./tables/tanim-surec-taslak.table";

// ============================================================================
// 3. FİRMA VE TEDARİKÇİ YÖNETİMİ
// ============================================================================
import { TANIM_Firma } from "./tables/tanim-firma.table";
import { TANIM_FirmaKisi } from "./tables/tanim-firma-kisi.table";
import { TANIM_FirmaBankaHesabi } from "./tables/tanim-firma-banka-hesabi.table";
import { TANIM_FirmaIletisimNotu } from "./tables/tanim-firma-iletisim-notu.table";
import { ensureFirmaSchemaObjects } from "./migrations/schema-v53-firma-expansion";

// ============================================================================
// 4. MALZEME, POZ, TAŞINIR VE BÜTÇE KODLARI
// ============================================================================
import { TANIM_Kalem } from "./tables/tanim-kalem.table";
import { TANIM_Poz } from "./tables/tanim-poz.table";
import { TANIM_OlcuBirimi } from "./tables/tanim-olcu-birimi.table";
import { TANIM_BirimDonusum } from "./tables/tanim-birim-donusum.table";
import { TANIM_TasinirKod } from "./tables/tanim-tasinir-kod.table";
import { TANIM_OkasKod } from "./tables/tanim-okas-kod.table";
import { TANIM_ButceKod } from "./tables/tanim-butce-kod.table";
import { TANIM_ButceOdenek } from "./tables/tanim-butce-odenek.table";
import { TANIM_KodSozlugu } from "./tables/tanim-kod-sozlugu.table";
import { TANIM_Proje } from "./tables/tanim-proje.table";

// ============================================================================
// 5. KOMİSYON VE HEYET TANIMLARI
// ============================================================================
import { TANIM_KomisyonGorevi } from "./tables/tanim-komisyon-gorevi.table";
import { TANIM_Komisyon } from "./tables/tanim-komisyon.table";
import { TANIM_KomisyonUye } from "./tables/tanim-komisyon-uye.table";
import { TANIM_Komisyon_Sablon } from "./tables/tanim-komisyon-sablon.table";

// ============================================================================
// 6. AMBAR VE DEPO YÖNETİMİ TANIMLARI
// ============================================================================
import { TANIM_Ambar } from "./tables/tanim-ambar.table";

// ============================================================================
// 7. ŞABLON VE YER TUTUCU (PLACEHOLDER) TANIMLARI
// ============================================================================
import { TANIM_Sablon } from "./tables/tanim-sablon.table";
import { TANIM_Placeholder } from "./tables/tanim-placeholder.table";
import { TANIM_AlimTuru_Sablon } from "./tables/tanim-alim-turu-sablon.table";
import { SABLON_Placeholder } from "./tables/sablon-placeholder.table";

// ============================================================================
// 8. TEMİN DOSYASI VE İHALE SÜREÇ VERİLERİ (DATA_)
// ============================================================================
import { DATA_TeminDosyasi } from "./tables/data-temin-dosyasi.table";
import { DATA_TeminKalem } from "./tables/data-temin-kalem.table";
import { DATA_TeminFirma } from "./tables/data-temin-firma.table";
import { DATA_TeminKalemTeklif } from "./tables/data-temin-kalem-teklif.table";
import { DATA_TeminKomisyon } from "./tables/data-temin-komisyon.table";
import { DATA_TeminBelge } from "./tables/data-temin-belge.table";
import { DATA_DosyaSablonVeri } from "./tables/data-dosya-sablon-veri.table";
import { DATA_TeminBelgeSnapshot } from "./tables/data-temin-belge-snapshot.table";
import { DATA_TeminBelgeRevizyon } from "./tables/data-temin-belge-revizyon.table";
import { DATA_DosyaRevizyon } from "./tables/data-dosya-revizyon.table";
import { DATA_SablonDogrulama } from "./tables/data-sablon-dogrulama.table";
import { ensureDocumentInstanceSchemaObjects } from "./migrations/schema-v54-document-instance";
import { ensureSablonDogrulamaSchemaObjects } from "./migrations/schema-v55-sablon-dogrulama";
import { ensureFieldEncryptionSchemaObjects } from "./migrations/schema-v57-field-encryption";
import { DATA_IhtiyacRaporu } from "./tables/data-ihtiyac-raporu.table";
import { DATA_IhtiyacRaporuKalem } from "./tables/data-ihtiyac-raporu-kalem.table";
import { DATA_IhaleDosyasi } from "./tables/data-ihale-dosyasi.table";
import { DATA_IhaleKalem } from "./tables/data-ihale-kalem.table";
import { DATA_IhaleFirma } from "./tables/data-ihale-firma.table";

// ============================================================================
// 9. TAŞINIR (TİF) VE AMBAR STOK HAREKETLERİ (DATA_)
// ============================================================================
import { DATA_TIF } from "./tables/data-tif.table";
import { DATA_TIF_Kalem } from "./tables/data-tif-kalem.table";
import { DATA_AmbarStok } from "./tables/data-ambar-stok.table";
import { DATA_AmbarHareket } from "./tables/data-ambar-hareket.table";

// ============================================================================
// 10. GÖREVLER, NOTLAR VE SERBEST KÜTÜPHANE VERİLERİ (DATA_)
// ============================================================================
import { DATA_NotVeGorev } from "./tables/data-not-ve-gorev.table";
import { DATA_KutuphaneGrup } from "./tables/data-kutuphane-grup.table";
import { DATA_KutuphaneBelge } from "./tables/data-kutuphane-belge.table";
import { DATA_KutuphaneBelgeSurum } from "./tables/data-kutuphane-belge-surum.table";
import { DATA_KutuphaneYerTutucu } from "./tables/data-kutuphane-yer-tutucu.table";

// ============================================================================
// 11. SİSTEM DENETİM VE GÜNLÜK KAYITLARI (LOG_)
// ============================================================================
import { LOG_SystemLog } from "./tables/log-system-log.table";

import {
  CURRENT_SCHEMA_VERSION,
  getAppSchemaMax,
  runMigrations,
} from "./migrate";
import { defineTable } from "./BaseTable";

/**
 * Sistemde kayıtlı tüm veritabanı tablo tanımları listesi.
 * Kurumsal tanımlar (`TANIM_*`), süreç verileri (`DATA_*`) ve denetim loglarını (`LOG_*`) kapsar.
 * Her tanım SQLite DDL oluşturucu (`defineTable`) tarafından işlenir.
 */
export const rawTables = [
  // =========================================================================
  // 1. KURUM, TEŞKİLAT VE PERSONEL TANIMLARI
  // =========================================================================

  /**
   * **TANIM_Kurum**: İdari Kurum Kimlik Bilgileri
   * - **İş İhtiyacı:** Resmi yazışma antetleri, vergi no/dairesi, harcama ve muhasebe birimi kodları ile kurum logosunu saklar.
   * - **Kritik Sütunlar:** `id` (PK), `kurum_adi`, `vergi_no`, `harcama_birimi_kodu`, `muhasebe_birimi_kodu`, `antet_satir_1`, `antet_satir_2`, `aktif_mi`.
   * - **İlişkiler:** Evrak üretiminde `settings.activeKurumId` üzerinden tekil aktif idare olarak referans alınır.
   */
  TANIM_Kurum,

  /**
   * **TANIM_Mevzuat**: Kamu İhale Mevzuatı Parametreleri
   * - **İş İhtiyacı:** 4734, 4735, 5018 ve 2886 sayılı kanunların maddeleri, açıklamaları ve geçerlilik kurallarını tutar.
   * - **Kritik Sütunlar:** `id` (PK), `kanun_adi`, `madde_no`, `baslik`, `icerik`, `parametreler_json`, `aktif_mi`.
   */
  TANIM_Mevzuat,

  /**
   * **TANIM_Birim**: Kurum Harcama ve Talep Birimleri
   * - **İş İhtiyacı:** Müdürlükler, şube müdürlükleri ve alt servisleri tanımlar.
   * - **Kritik Sütunlar:** `id` (PK), `ad`, `kod`, `muhasebe_birimi_kodu`, `harcama_birimi_kodu`, `aktif_mi`.
   * - **İlişkiler:** `DATA_TeminDosyasi.birim_id` ve `DATA_IhtiyacRaporu.talep_eden_birim_id` buraya bağlanır.
   */
  TANIM_Birim,

  /**
   * **TANIM_Personel**: Kurum Personel Sicil Havuzu
   * - **İş İhtiyacı:** İhale yetkilisi, gerçekleştirme görevlisi, komisyon üyeleri ve muayene kabul raportörlerini tanımlar.
   * - **Kritik Sütunlar:** `id` (PK), `ad_soyad`, `unvan`, `tc_kimlik`, `telefon`, `eposta`, `aktif_mi`.
   * - **İlişkiler:** `TANIM_Roller`, `TANIM_KomisyonUye` ve `DATA_TeminKomisyon` tablolarının birincil personel kaynağıdır.
   */
  TANIM_Personel,

  /**
   * **TANIM_PersonelUnvanGecmisi**: Personel Kadro ve Unvan Geçmişi
   * - **İş İhtiyacı:** Personelin terfi veya unvan değişikliklerini tarihsel olarak izler; geçmiş tarihli belgelerde o tarihteki unvanın korunmasını sağlar.
   * - **Kritik Sütunlar:** `id` (PK), `personel_id` (FK), `unvan`, `baslangic_tarihi`, `bitis_tarihi`, `aktif_mi`.
   * - **İlişkiler:** `personel_id` -> `TANIM_Personel(id)` ON DELETE CASCADE.
   */
  TANIM_PersonelUnvanGecmisi,

  /**
   * **TANIM_Roller**: Süreç ve İmza Rolleri Eşleştirme
   * - **İş İhtiyacı:** İhale/temin süreçlerindeki standart rollerin (Harcama Yetkilisi, Gerçekleştirme Görevlisi, vb.) varsayılan personelle eşleştirilmesini sağlar.
   * - **Kritik Sütunlar:** `id` (PK), `rol_kodu` (UNIQUE), `rol_adi`, `varsayilan_personel_id` (FK), `sira`.
   * - **İlişkiler:** `varsayilan_personel_id` -> `TANIM_Personel(id)`.
   */
  TANIM_Roller,

  // =========================================================================
  // 2. SÜREÇ AŞAMALARI, ALIM TÜRLERİ VE LİMİTLER
  // =========================================================================

  /**
   * **TANIM_Asama**: İş Akışı Süreç Aşamaları (Status)
   * - **İş İhtiyacı:** Bir dosyanın baştan sona ilerlediği standart aşamaları (Hazırlık, Piyasa Fiyat Araştırması, Onay, Sipariş/Sözleşme, Muayene/Ödeme) tanımlar.
   * - **Kritik Sütunlar:** `id` (PK), `kod` (UNIQUE, örn: 'HAZIRLIK'), `ad`, `sira`, `zorunlu_mu`, `aktif_mi`.
   * - **İlişkiler:** `DATA_TeminDosyasi.asama` ile eşleşir.
   */
  TANIM_Asama,

  /**
   * **TANIM_Firma**: İstekli ve Tedarikçi Firma Havuzu
   * - **İş İhtiyacı:** Teklif veren, ihalelere katılan ve sözleşme yapılan tedarikçi firmaların yasal ve iletişim kayıtlarını saklar.
   * - **Kritik Sütunlar:** `id` (PK), `unvan`, `vergi_no` (indeksli), `vergi_dairesi`, `adres`, `telefon`, `eposta`, `iban`, `kara_listede_mi`.
   * - **İlişkiler:** `DATA_TeminFirma.firma_id` üzerinden dosyalara bağlanır.
   */
  TANIM_Firma,

  /**
   * **TANIM_FirmaKisi**: Firma İlgili Kişileri ve Yetkililer (N adet)
   * - **İlişkiler:** `firma_id` -> `TANIM_Firma(id)` ON DELETE CASCADE.
   */
  TANIM_FirmaKisi,

  /**
   * **TANIM_FirmaBankaHesabi**: Firma Banka Hesapları ve IBAN Bilgileri (N adet)
   * - **İlişkiler:** `firma_id` -> `TANIM_Firma(id)` ON DELETE CASCADE.
   */
  TANIM_FirmaBankaHesabi,

  /**
   * **TANIM_FirmaIletisimNotu**: Firma Görüşme ve Teklif İletişim Notları
   * - **İş İhtiyacı:** Tedarikçi firmalarla yapılan telefon, e-posta ve yüz yüze görüşmelerin tarihsel kaydını tutar.
   * - **Kritik Sütunlar:** `id` (PK), `firma_id` (FK), `tarih`, `gorusulen_kisi`, `konu`, `notlar`, `hatirlatici_tarihi`.
   * - **İlişkiler:** `firma_id` -> `TANIM_Firma(id)`.
   */
  TANIM_FirmaIletisimNotu,

  /**
   * **TANIM_Ambar**: Kurum Depo ve Ambarları
   * - **İş İhtiyacı:** Malzeme giriş-çıkışının yapıldığı ana ambar, demirbaş deposu ve kırtasiye ambarlarını tanımlar.
   * - **Kritik Sütunlar:** `id` (PK), `kod` (UNIQUE), `ad`, `birim_id` (FK), `sorumlu_personel_id` (FK), `aktif_mi`.
   * - **İlişkiler:** `DATA_TIF` ve `DATA_AmbarStok` tabloları bu depolara referans verir.
   */
  TANIM_Ambar,

  /**
   * **TANIM_Proje**: Yatırım ve Alım Projeleri
   * - **İş İhtiyacı:** Birden fazla doğrudan temin veya ihale dosyasını üst bir yatırım/faaliyet projesi altında toplar.
   * - **Kritik Sütunlar:** `id` (PK), `proje_no`, `proje_adi`, `baslangic_yili`, `bitis_yili`, `toplam_butce`, `durum`.
   * - **İlişkiler:** `DATA_TeminDosyasi.project_id` bu tabloya bağlanır.
   */
  TANIM_Proje,

  // =========================================================================
  // 3. KOD HİYERARŞİLERİ, BÜTÇE VE POZ KATALOĞU
  // =========================================================================

  /**
   * **TANIM_TasinirKod**: Taşınır Kod Listesi Hiyerarşisi
   * - **İş İhtiyacı:** Taşınır Mal Yönetmeliği'ne uygun 150, 253, 255 gibi detay hesap kodlarını (Düzey 1-5) barındırır.
   * - **Kritik Sütunlar:** `id` (PK), `tam_kod` (UNIQUE, indeksli), `ad`, `hesap_kodu` (indeksli), `duzey`, `aktif_mi`.
   * - **İlişkiler:** TİF fişi üretiminde (`DATA_TIF_Kalem.tasinir_kod_id`) zorunlu sınıflandırmadır.
   */
  TANIM_TasinirKod,

  /**
   * **TANIM_OkasKod**: Ortak Kamu Alımları Sözlüğü (OKAS / CPV) Kodları
   * - **İş İhtiyacı:** EKAP ve kamu alımları mevzuatına uygun 8 haneli CPV/OKAS kod sınıflandırmasını tutar.
   * - **Kritik Sütunlar:** `id` (PK), `kod` (UNIQUE, indeksli), `tanim`, `kategori`.
   */
  TANIM_OkasKod,

  /**
   * **TANIM_ButceKod**: Analitik Bütçe Ekonomik Kodları (1-4 Düzey)
   * - **İş İhtiyacı:** Harcama tertiplerini ve analitik bütçe sınıflandırmasını (örn: 03.2.1.01 Kırtasiye) yönetir.
   * - **Kritik Sütunlar:** `id` (PK), `kod` (UNIQUE), `ad`, `duzey`, `ust_kod`.
   * - **İş Kuralı:** İhale onay belgesi ve harcama talimatında bütçe tertibini doğrular.
   */
  TANIM_ButceKod,

  /**
   * **TANIM_ButceOdenek**: Birim Yıllık Bütçe Ödenek ve %10 Limit Takibi
   * - **İş İhtiyacı:** Harcama birimlerinin bütçe tertiplerine ayrılan ödeneklerini ve 4734 Md. 22/d doğrudan temin %10 parasal limit tüketimini izler.
   * - **Kritik Sütunlar:** `id` (PK), `birim_id` (FK), `butce_yili`, `ekonomik_kod`, `tahsis_edilen_odenek`, `bloke_edilen`, `harcanan`.
   */
  TANIM_ButceOdenek,

  /**
   * **TANIM_Kalem**: Ortak Malzeme ve Hizmet Kataloğu
   * - **İş İhtiyacı:** Sıkça satın alınan standart malzemeleri, varsayılan ölçü birimi ve taşınır kodlarıyla önceden tanımlar.
   * - **Kritik Sütunlar:** `id` (PK), `ad`, `varsayilan_olcu_birimi_id` (FK), `tasinir_kod_id` (FK), `kategori`, `kdv_orani`.
   */
  TANIM_Kalem,

  /**
   * **TANIM_Poz**: Resmi Birim Fiyat ve Poz Kataloğu (ÇŞB / Rayiçler)
   * - **İş İhtiyacı:** Çevre ve Şehircilik Bakanlığı ile diğer idarelerin yapım/hizmet analiz pozlarını ve yıllık fiyatlarını tutar.
   * - **Kritik Sütunlar:** `id` (PK), `poz_no` (UNIQUE), `tanimi`, `birimi`, `birim_fiyat`, `yil`, `kurum`, `analiz_json`.
   * - **İş Kuralı:** Yaklaşık maliyet cetveli ve hakediş icmallerinde doğrudan poz no üzerinden hesaplama yapar.
   */
  TANIM_Poz,

  /**
   * **TANIM_OlcuBirimi**: Standart Ölçü Birimleri Havuzu
   * - **İş İhtiyacı:** Malzeme ve hizmet kalemlerinde geçerli metrik/ticari ölçü birimlerini (Adet, Kg, Metre, Litre vb.) tanımlar.
   * - **Kritik Sütunlar:** `id` (PK), `kod` (UNIQUE), `ad`, `sembol`, `kategori`, `ondalik_basamak`.
   */
  TANIM_OlcuBirimi,

  /**
   * **TANIM_BirimDonusum**: Ölçü Birimleri Arası Dönüşüm Katsayıları
   * - **İş İhtiyacı:** Ölçü birimleri arasındaki doğrusal katsayı ve formüllü dönüşümleri yönetir (örn: 1 Ton = 1000 Kg).
   * - **Kritik Sütunlar:** `id` (PK), `kaynak_birim_id` (FK), `hedef_birim_id` (FK), `katsayi`, `formul`.
   * - **İlişkiler:** `kaynak_birim_id`, `hedef_birim_id` -> `TANIM_OlcuBirimi(id)`.
   */
  TANIM_BirimDonusum,

  // =========================================================================
  // 4. ALIM TÜRLERİ, ŞABLON VE DİNAMİK YER TUTUCULAR
  // =========================================================================

  /**
   * **TANIM_AlimTuru**: Alım Türleri (Mal / Hizmet / Yapım / Danışmanlık)
   * - **İş İhtiyacı:** 4734 sayılı Kanun kapsamındaki 4 ana ihale türünü ve varsayılan yasal kesinti oranlarını belirler.
   * - **Kritik Sütunlar:** `id` (PK), `kod` (UNIQUE: 'mal', 'hizmet', 'yapim_isi', 'danismanlik'), `ad`, `kdv_orani_varsayilan`, `damga_vergisi_orani`.
   * - **İlişkiler:** `DATA_TeminDosyasi.tur` alanı ile doğrudan eşleşir; kullanılacak belge setini sınırlar.
   */
  TANIM_AlimTuru,

  /**
   * **TANIM_Sablon**: Resmi Evrak Şablonları Kataloğu
   * - **İş İhtiyacı:** Onay Belgesi, Piyasa Araştırması Tutanağı, Sözleşme gibi resmi şablon dosyalarının metaverilerini saklar.
   * - **Kritik Sütunlar:** `id` (PK), `kod` (UNIQUE, örn: 'onay_belgesi'), `ad`, `kategori`, `dosya_adi`, `versiyon`, `aktif_mi`.
   */
  TANIM_Sablon,

  /**
   * **TANIM_Placeholder**: Sistem Genelindeki Dinamik Değişkenler Sözlüğü
   * - **İş İhtiyacı:** Şablonlara gömülen `{{KURUM_ADI}}`, `{{YAKLASIK_MALIYET}}` gibi yer tutucuların veri kaynağını açıklar.
   * - **Kritik Sütunlar:** `id` (PK), `anahtar` (UNIQUE), `ad`, `veri_tipi`, `varsayilan_deger`, `kaynak_tablo`, `kaynak_kolon`.
   */
  TANIM_Placeholder,

  /**
   * **TANIM_AlimTuru_Sablon**: Alım Türü - Belge Şablonu Eşleştirme Matrisi
   * - **İş İhtiyacı:** Hangi alım türünde (örn: Yapım İşi) hangi belgelerin (örn: Keşif Özeti, Yer Teslim Tutanağı) üretileceğini tanımlar.
   * - **Kritik Sütunlar:** `id` (PK), `alim_turu_id` (FK), `sablon_id` (FK), `zorunlu_mu`, `sira`.
   * - **İlişkiler:** `alim_turu_id` -> `TANIM_AlimTuru(id)`, `sablon_id` -> `TANIM_Sablon(id)`.
   */
  TANIM_AlimTuru_Sablon,

  /**
   * **TANIM_SurecTaslak**: Özel İşlem Akışı ve Hızlı Şablon Taslakları
   * - **İş İhtiyacı:** Kurumun sık kullandığı özel alım akışlarını ve atlanacak evrak kurallarını saklar.
   * - **Kritik Sütunlar:** `id` (PK), `kod` (UNIQUE), `ad`, `alim_turu`, `adimlar_json`, `atlanacak_evraklar_json`.
   */
  TANIM_SurecTaslak,

  /**
   * **SABLON_Placeholder**: Şablon ile Yer Tutucu İlişki Tablosu
   * - **İş İhtiyacı:** Hangi evrak şablonunun hangi değişkenleri içerdiğini eşleştirir.
   * - **Kritik Sütunlar:** `id` (PK), `sablon_id` (FK), `placeholder_id` (FK).
   * - **İlişkiler:** `sablon_id` -> `TANIM_Sablon(id)`, `placeholder_id` -> `TANIM_Placeholder(id)`.
   */
  SABLON_Placeholder,

  /**
   * **TANIM_KodSozlugu**: Mali ve Kurumsal Genel Kod Sözlüğü
   * - **İş İhtiyacı:** Fonksiyonel kodlar, muhasebe birimi listesi ve finansman tipleri gibi taksonomik değerleri tutar.
   * - **Kritik Sütunlar:** `id` (PK), `grup_kodu`, `kod`, `ad`, `deger_json`, `sira`.
   */
  TANIM_KodSozlugu,

  // =========================================================================
  // 5. KOMİSYON VE HEYET ŞABLONLARI
  // =========================================================================

  /**
   * **TANIM_KomisyonGorevi**: Komisyon Üye Görev Unvanları
   * - **İş İhtiyacı:** Heyetlerdeki resmi görevleri tanımlar (Komisyon Başkanı, Asıl Üye, Yedek Üye, Raportör).
   * - **Kritik Sütunlar:** `id` (PK), `kod` (UNIQUE), `ad`, `sira`.
   */
  TANIM_KomisyonGorevi,

  /**
   * **TANIM_Komisyon**: Standart Kurumsal Komisyon Tanımları
   * - **İş İhtiyacı:** Muayene ve Kabul Komisyonu, Piyasa Fiyat Araştırma Görevlileri gibi tekrar kullanılabilir kurulları tanımlar.
   * - **Kritik Sütunlar:** `id` (PK), `ad`, `komisyon_turu`, `aciklama`, `aktif_mi`.
   */
  TANIM_Komisyon,

  /**
   * **TANIM_KomisyonUye**: Komisyon Üyeleri ve Görev Dağılımı
   * - **İş İhtiyacı:** Standart komisyonlara atanan personeli ve rollerini eşleştirir.
   * - **Kritik Sütunlar:** `id` (PK), `komisyon_id` (FK), `personel_id` (FK), `gorev_id` (FK), `asil_mi`, `sira`.
   * - **İlişkiler:** `komisyon_id` -> `TANIM_Komisyon(id)`, `personel_id` -> `TANIM_Personel(id)`, `gorev_id` -> `TANIM_KomisyonGorevi(id)`.
   */
  TANIM_KomisyonUye,

  /**
   * **TANIM_Komisyon_Sablon**: Komisyon - Şablon Bağlantı Matrisi
   * - **İş İhtiyacı:** Komisyonların hangi evrak şablonlarına (Piyasa Araştırma Tutanağı, Muayene Kabul Tutanağı) otomatik dahil edileceğini belirler.
   * - **Kritik Sütunlar:** `id` (PK), `komisyon_id` (FK), `sablon_kodu`.
   */
  TANIM_Komisyon_Sablon,

  /**
   * **TANIM_KikLimitDonemleri**: KİK Madde 22/d Doğrudan Temin Parasal Limitleri
   * - **İş İhtiyacı:** Yıllık KİK tebliğlerine göre Büyükşehir ve diğer idareler için belirlenen doğrudan temin üst sınırlarını saklar.
   * - **Kritik Sütunlar:** `id` (PK), `yil`, `donem_adi`, `baslangic_tarihi`, `bitis_tarihi`, `limit_buyuksehir`, `limit_diger`, `limit_22a`.
   */
  TANIM_KikLimitDonemleri,

  // =========================================================================
  // 6. TEMİN VE İHALE DOSYALARI ÇEKİRDEK VERİLERİ (DATA_)
  // =========================================================================

  /**
   * **DATA_TeminDosyasi**: Kamu Alımı ve İhale Dosyası Ana Kayıt Tablosu
   * - **İş İhtiyacı:** Doğrudan temin ve ihale süreçlerinin kalbidir. Dosya numarası, konusu, alım türü, sunulacak makam, aşaması ve maliyetini tutar.
   * - **Kritik Sütunlar:** `id` (PK), `temin_no`, `dosya_acilis_tarihi`, `butce_yili`, `konu`, `birim_id`, `sunulacak_makam`, `tur`, `ihale_tipi`, `ihale_sekli`, `yaklasik_maliyet`, `asama`, `tamamlandi_mi`, `tags`.
   * - **İlişkiler:** Kalemler, firmalar, teklifler, evraklar ve TİF fişleri bu kayda bağlanır. `.temin` dosya yapısı bu tabloyu merkez alır.
   */
  DATA_TeminDosyasi,

  /**
   * **DATA_TeminKalem**: Dosya İhtiyaç Kalemleri (Mal / Hizmet / Yapım)
   * - **İş İhtiyacı:** Satın alma dosyasına ait ihtiyaç kalemlerini, miktar, birim ve yaklaşık maliyet tutarlarını saklar.
   * - **Kritik Sütunlar:** `id` (PK), `temin_dosya_id` (FK), `sira_no`, `malzeme_adi`, `miktar`, `birim`, `yaklasik_maliyet_birim_fiyat`, `yaklasik_maliyet_toplam`, `tasinir_kod`.
   * - **İlişkiler:** `temin_dosya_id` -> `DATA_TeminDosyasi(id)` ON DELETE CASCADE.
   */
  DATA_TeminKalem,

  /**
   * **DATA_TeminFirma**: Dosyaya Davet Edilen / Teklif Veren İstekliler
   * - **İş İhtiyacı:** Bir dosya için piyasa fiyat araştırmasına davet edilen veya teklif veren firmaları eşleştirir.
   * - **Kritik Sütunlar:** `id` (PK), `temin_dosya_id` (FK), `firma_id` (FK), `teklif_verdi_mi`, `kazandi_mi`, `toplam_teklif_tutari`.
   * - **İlişkiler:** `temin_dosya_id` -> `DATA_TeminDosyasi(id)`, `firma_id` -> `TANIM_Firma(id)`.
   */
  DATA_TeminFirma,

  /**
   * **DATA_TeminKalemTeklif**: Firmaların Kalem Bazlı Teklif Fiyat Matrisi
   * - **İş İhtiyacı:** İstekli firmaların her bir kalem için sunduğu birim fiyat ve toplam tutar tekliflerini tutar.
   * - **Kritik Sütunlar:** `id` (PK), `temin_kalem_id` (FK), `temin_firma_id` (FK), `birim_fiyat`, `toplam_tutar`, `para_birimi`.
   * - **İlişkiler:** `temin_kalem_id` -> `DATA_TeminKalem(id)`, `temin_firma_id` -> `DATA_TeminFirma(id)`. Piyasa Fiyat Araştırması Tutanağı ve en avantajlı teklif bu tablodan hesaplanır.
   */
  DATA_TeminKalemTeklif,

  /**
   * **DATA_TeminKomisyon**: Dosyaya Özel Görevlendirilen Komisyon Üyeleri
   * - **İş İhtiyacı:** İlgili doğrudan temin veya ihale dosyasına atanmış onay belgesi/piyasa araştırma/muayene kabul heyet üyelerini tutar.
   * - **Kritik Sütunlar:** `id` (PK), `temin_dosya_id` (FK), `personel_id` (FK), `gorev`, `komisyon_turu`, `sira`.
   * - **İlişkiler:** `temin_dosya_id` -> `DATA_TeminDosyasi(id)`, `personel_id` -> `TANIM_Personel(id)`.
   */
  DATA_TeminKomisyon,

  /**
   * **DATA_TeminBelge**: Dosya Kapsamında Üretilen ve Yüklenen Belgeler
   * - **İş İhtiyacı:** Dosyada otomatik üretilen resmi evrakların loglarını ve dışarıdan eklenen taranmış PDF belgelerini saklar.
   * - **Kritik Sütunlar:** `id` (PK), `temin_dosya_id` (FK), `sablon_kodu`, `belge_adi`, `dosya_yolu`, `mime_type`, `olusturma_tarihi`.
   * - **İlişkiler:** `temin_dosya_id` -> `DATA_TeminDosyasi(id)`.
   */
  DATA_TeminBelge,

  /**
   * **DATA_IhaleDosyasi**: Kamu İhalesi (4734 Md. 19/21 vb.) Dosyaları Ana Tablosu
   */
  DATA_IhaleDosyasi,

  /**
   * **DATA_IhaleKalem**: Kamu İhalesi İhtiyaç ve Malzeme/Hizmet Kalemleri
   */
  DATA_IhaleKalem,

  /**
   * **DATA_IhaleFirma**: İhaleye Katılan veya Teklif Veren İstekliler
   */
  DATA_IhaleFirma,

  // =========================================================================
  // 7. TAŞINIR MAL YÖNETİMİ (TİF) VE AMBAR STOK HAREKETLERİ
  // =========================================================================

  /**
   * **DATA_TIF**: Taşınır İşlem Fişleri (TİF) Ana Kayıtları
   * - **İş İhtiyacı:** Muayene kabulü yapılan malların kurumsal ambarlara giriş veya birimlere çıkış fişlerini (Taşınır Mal Yönetmeliği) tutar.
   * - **Kritik Sütunlar:** `id` (PK), `temin_dosya_id` (FK), `ambar_id` (FK), `tif_no`, `tif_turu` ('giris', 'cikis'), `fis_tarihi`, `toplam_tutar`.
   * - **İlişkiler:** `temin_dosya_id` -> `DATA_TeminDosyasi(id)`, `ambar_id` -> `TANIM_Ambar(id)`.
   */
  DATA_TIF,

  /**
   * **DATA_TIF_Kalem**: Taşınır İşlem Fişi Kalem Detayları
   * - **İş İhtiyacı:** TİF fişindeki her bir malzeme satırını, taşınır kodunu, miktarını ve birim fiyatını tutar.
   * - **Kritik Sütunlar:** `id` (PK), `tif_id` (FK), `sira_no`, `malzeme_adi`, `tasinir_kod_id` (FK), `miktar`, `birim_fiyat`, `toplam_tutar`.
   * - **İlişkiler:** `tif_id` -> `DATA_TIF(id)` ON DELETE CASCADE.
   */
  DATA_TIF_Kalem,

  /**
   * **DATA_AmbarStok**: Depo Anlık Stok Bakiyesi
   * - **İş İhtiyacı:** Depolardaki malzemelerin anlık mevcut miktarını, rezerve miktarını ve ortalama birim maliyetini izler.
   * - **Kritik Sütunlar:** `id` (PK), `ambar_id` (FK), `kalem_id` (FK), `mevcut_miktar`, `rezerve_miktar`, `ortalama_birim_fiyat`.
   * - **Bütünlük Kuralı:** `UNIQUE(ambar_id, kalem_id)` kısıtı ile her ambarda bir malzeme için tek stok kaydı bulunur.
   */
  DATA_AmbarStok,

  /**
   * **DATA_AmbarHareket**: Ambar Giriş / Çıkış Stok Hareket Günlüğü
   * - **İş İhtiyacı:** Malzeme giriş, çıkış, zimmet verme, devir veya hurdaya ayırma işlemlerinin tarihsel denetim izini oluşturur.
   * - **Kritik Sütunlar:** `id` (PK), `ambar_id` (FK), `kalem_id` (FK), `hareket_turu` ('giris', 'cikis', 'zimmet', 'devir'), `miktar`, `belge_ref`, `tarih`.
   */
  DATA_AmbarHareket,

  // =========================================================================
  // 8. BELGE SNAPSHOT VERİLERİ VE REVİZYON ARŞİVİ
  // =========================================================================

  /**
   * **DATA_DosyaSablonVeri**: Belge ve Şablon Snapshot Verileri
   * - **İş İhtiyacı:** Kullanıcının belge önizleme stüdyosunda yaptığı özel değişiklikleri dosya ve şablon bazında JSON olarak kalıcı saklar.
   * - **Kritik Sütunlar:** `id` (PK), `temin_dosya_id` (FK), `sablon_kodu`, `veri_json`, `sablon_versiyon`, `updated_at`.
   * - **Bütünlük Kuralı:** `UNIQUE(temin_dosya_id, sablon_kodu)`. Her dosya ve her şablon birbirinden izole kayıt altında tutulur; İhtiyaç Listesi ile Lüzum Müzekkeresi birbirinin verisini ezmez.
   */
  /**
   * **DATA_TeminBelgeSnapshot**: Doğrudan Temin Belge Snapshot Verileri
   * - **İş İhtiyacı:** TEMİN dosyasına ait her bir belgenin (sablon_kodu) anlık durum ve kullanıcı düzenleme verilerini tutar.
   * - **Kritik Sütunlar:** `id` (PK), `dosya_id` (FK), `sablon_kodu`, `veri_json`, `sablon_versiyon`, `is_active`, `is_deleted`.
   * - **Bütünlük Kuralı:** `UNIQUE(dosya_id, sablon_kodu)`.
   */
  DATA_TeminBelgeSnapshot,

  DATA_TeminBelgeRevizyon,
  DATA_SablonDogrulama,

  DATA_DosyaSablonVeri,

  /**
   * **DATA_DosyaRevizyon**: Belge Sıfırlama ve Revizyon Arşivi
   * - **İş İhtiyacı:** Kullanıcı belgeyi varsayılana sıfırladığında (`belge:reset-document`) önceki veriyi kaybetmemek için JSON yedeğini arşivler.
   * - **Kritik Sütunlar:** `id` (PK), `temin_dosya_id` (FK), `modul_adi`, `surec_kodu`, `belge_kodu`, `versiyon`, `baslik`, `veri_json`, `created_at`.
   */
  DATA_DosyaRevizyon,

  // =========================================================================
  // 9. GÖREVLER, NOTLAR VE SERBEST KÜTÜPHANE MODÜLÜ
  // =========================================================================

  /**
   * **DATA_NotVeGorev**: Dosya ve Süreç Görev / Not Listesi
   * - **İş İhtiyacı:** Dosyaya bağlı veya bağımsız yapılacaklar (To-Do), hatırlatıcılar ve operasyonel notları yönetir.
   * - **Kritik Sütunlar:** `id` (PK), `dosya_id` (FK, opsiyonel), `baslik`, `icerik`, `oncelik`, `tamamlandi_mi`, `sabitlendi_mi`, `hatirlatici_tarihi`.
   */
  DATA_NotVeGorev,

  /**
   * **DATA_KutuphaneGrup**: Özel Şablon ve Belge Klasör Ağacı
   * - **İş İhtiyacı:** "Belgelerim" modülünde kullanıcıların resmi şablonlarını hiyerarşik klasörler altında gruplamasını sağlar.
   * - **Kritik Sütunlar:** `id` (PK), `parent_id` (FK, öz-referans), `ad`, `renk`, `ikon`, `sira`.
   */
  DATA_KutuphaneGrup,

  /**
   * **DATA_KutuphaneBelge**: Özel Belge ve Şablon Kartları
   * - **İş İhtiyacı:** Kullanıcı tarafından üretilen serbest resmi yazıların üst bilgilerini ve etiketlerini saklar.
   * - **Kritik Sütunlar:** `id` (PK), `grup_id` (FK), `ad`, `etiketler` (JSON array), `aktif_surum_id` (FK), `favori_mi`, `arsiv_mi`.
   */
  DATA_KutuphaneBelge,

  /**
   * **DATA_KutuphaneBelgeSurum**: Değişmez Belge Sürümleri ve HTML İçerik
   * - **İş İhtiyacı:** Kullanıcı belgelerinin her bir kayıt/revizyon sürümündeki HTML içeriğini ve koşullu mantık JSON'ını tutar.
   * - **Kritik Sütunlar:** `id` (PK), `belge_id` (FK), `surum_no`, `etiket`, `icerik_html`, `kosullar_json`.
   * - **İlişkiler:** `belge_id` -> `DATA_KutuphaneBelge(id)` ON DELETE CASCADE.
   */
  DATA_KutuphaneBelgeSurum,

  /**
   * **DATA_KutuphaneYerTutucu**: Kullanıcı Belgeleri Dinamik Değişkenleri
   * - **İş İhtiyacı:** Genel, grup veya belge düzeyinde dinamik değişken tanımlarını (`genel`, `grup`, `belge`) barındırır.
   * - **Kritik Sütunlar:** `id` (PK), `kapsam`, `kapsam_id`, `anahtar`, `etiket`, `tip`, `varsayilan`.
   */
  DATA_KutuphaneYerTutucu,

  // =========================================================================
  // 10. BAĞIMSIZ İHTİYAÇ RAPORLARI VE LÜZUM MÜZEKKERESİ
  // =========================================================================

  /**
   * **DATA_IhtiyacRaporu**: Bağımsız İhtiyaç Raporu ve Talep Havuzu
   * - **İş İhtiyacı:** Birimlerden gelen satın alma öncesi ihtiyaç raporlarını, talep gerekçelerini ve onay durumlarını saklar.
   * - **Kritik Sütunlar:** `id` (PK), `rapor_no`, `talep_eden_birim_id` (FK), `konu`, `gerekce`, `durum`, `dosya_id` (FK, temin dosyasına dönüştürüldüğünde bağlanır).
   */
  DATA_IhtiyacRaporu,

  /**
   * **DATA_IhtiyacRaporuKalem**: İhtiyaç Raporu Talep Kalemleri
   * - **İş İhtiyacı:** İhtiyaç raporuna bağlı malzeme/hizmet kalemlerini, tahmini tutarları ve miktarları tutar.
   * - **Kritik Sütunlar:** `id` (PK), `ihtiyac_raporu_id` (FK), `sira_no`, `malzeme_adi`, `miktar`, `birim`, `tahmini_tutar`.
   * - **İlişkiler:** `ihtiyac_raporu_id` -> `DATA_IhtiyacRaporu(id)` ON DELETE CASCADE.
   */
  DATA_IhtiyacRaporuKalem,

  // =========================================================================
  // 11. SİSTEM GÜNLÜK VE DENETİM İZİ (AUDIT LOG)
  // =========================================================================

  /**
   * **LOG_SystemLog**: Sistem İşlem Günlüğü ve Denetim İzi (Audit Log)
   * - **İş İhtiyacı:** Veri tabanı güncellemeleri, hata logları, dışa aktarım ve kritik kullanıcı eylemlerini izlenebilirlik için saklar.
   * - **Kritik Sütunlar:** `id` (PK), `seviye` ('INFO', 'WARN', 'ERROR'), `modul`, `islem`, `mesaj`, `detay_json`, `created_at`.
   */
  LOG_SystemLog,
];

/**
 * 4734 Sayılı Kanun Madde 22 Doğrudan Temin Sürecine Özel Tablolar Listesi.
 * İhale 360 (Md. 19/21 Açık/Pazarlık) ve Devlet İhale 2886 (Satış/Kira/Trampa)
 * veritabanlarında yer almaz; yalnızca Temin 360'a aittir.
 */
export const DOGRUDAN_TEMIN_TABLE_NAMES = new Set([
  "DATA_TeminDosyasi",
  "DATA_TeminKalem",
  "DATA_TeminFirma",
  "DATA_TeminKalemTeklif",
  "DATA_TeminKomisyon",
  "DATA_TeminBelge",
  "DATA_TeminBelgeSnapshot",
  "DATA_TeminBelgeRevizyon",
  "DATA_SablonDogrulama",
  "DATA_DosyaSablonVeri",
  "DATA_DosyaRevizyon",
  "DATA_IhtiyacRaporu",
  "DATA_IhtiyacRaporuKalem",
  "TANIM_AlimTuru",
  "TANIM_AlimTuru_Sablon",
]);

export const IHALE_SPECIFIC_TABLE_NAMES = new Set([
  "DATA_IhaleDosyasi",
  "DATA_IhaleKalem",
  "DATA_IhaleFirma",
]);

/**
 * Yalnızca Doğrudan Temin modülüne ait tablolar
 */
export const dogrudanTeminTables = rawTables.filter((t) =>
  DOGRUDAN_TEMIN_TABLE_NAMES.has(t.name)
);

/**
 * Yalnızca Kamu İhalesi (İhale 360 ve 2886) modülüne ait tablolar
 */
export const ihaleSpecificTables = rawTables.filter((t) =>
  IHALE_SPECIFIC_TABLE_NAMES.has(t.name)
);

/**
 * WorkDesk 360 Suite tüm masaüstü uygulamaları (Temin 360, İhale 360, Devlet İhale 2886)
 * tarafından paylaşılan kurumsal teşkilat, personel, mevzuat, firma, bütçe ve ortak tablolar.
 */
export const sharedFoundationTables = rawTables.filter(
  (t) =>
    !DOGRUDAN_TEMIN_TABLE_NAMES.has(t.name) &&
    !IHALE_SPECIFIC_TABLE_NAMES.has(t.name),
);

export const ihaleSharedFoundationTables = sharedFoundationTables.map((t) => {
  if (t.name === "DATA_NotVeGorev") {
    return {
      ...t,
      constraints: [
        "FOREIGN KEY(temin_dosya_id) REFERENCES DATA_IhaleDosyasi(id) ON DELETE SET NULL",
      ],
    };
  }
  return t;
});

export const ihale360SpecificTables = ihaleSpecificTables.map((t) => {
  if (t.name === "DATA_IhaleDosyasi") {
    return {
      ...t,
      columns: t.columns.map((c: any) => {
        if (c.name === "madde") {
          return { ...c, default: "'4734 Sayılı Kanun (Kamu İhalesi)'" };
        }
        if (c.name === "ihale_tipi") return { ...c, default: "'Kamu İhalesi'" };
        return c;
      }),
    };
  }
  return t;
});

export const temin360Schema = {
  database: "DOGRUDAN_TEMIN_DB",
  app_title: "TEMİN 360",
  app_id: "temin360-desktop",
  version: "1.0.0-rc.8",
  schema_version: getAppSchemaMax("temin360-desktop"),
  tables: [...sharedFoundationTables, ...dogrudanTeminTables].map(defineTable),
};

/**
 * İHALE 360 Veritabanı Şeması (Kamu İhalesi KİK Md. 19/21 - v1 / 1.0.0-beta.1 1. Adım)
 * Doğrudan temin tablolarından tamamen arındırılmış bağımsız kamu ihale şeması.
 */
export const ihale360Schema = {
  database: "IHALE_360_DB",
  app_title: "İHALE 360",
  app_id: "ihale360-desktop",
  version: "1.0.0-beta.1",
  schema_version: 1,
  tables: [...ihaleSharedFoundationTables, ...ihale360SpecificTables].map(
    defineTable,
  ),
};

/**
 * Uygulamanın varsayılan veritabanı şema ve tablo tanımları kataloğu (Geriye dönük uyumluluk).
 */
export const schema = temin360Schema;

/**
 * Verilen uygulama kimliğine göre ilgili uygulamanın şema tanımını döndürür.
 * Not: 2886 sayılı Devlet İhale Kanunu ve diğer algoritmik süreçler Flowdesk modülü
 * (@worksuite-360/contracts -> FlowdeskModuleManifest) olarak çalıştırılır.
 */
export function getAppSchema(appName: string) {
  if (appName.includes("ihale360")) {
    return ihale360Schema;
  }
  return temin360Schema;
}

/**
 * SQLite veritabanını oluşturur; uygulamanın kendi şema tablolarını, ayarlarını, indekslerini ve ilk seed verilerini yükler.
 *
 * İşlem Sırası:
 * 1. Dahili sistem tablolarını (`settings`, `schema_migrations`, `LOG_YedekGecmisi`) oluşturur.
 * 2. Kurum adı, veritabanı sürümü, aktif kurum ID, vergi oranları ve şablon tema JSON'ını `settings` tablosuna yazar.
 * 3. Hedef uygulama şemasındaki tabloları (`CREATE TABLE IF NOT EXISTS`) ve `initialData` satırlarını işler.
 * 4. Performans indekslerini (`idx_tasinirkod_tam_kod`, `idx_okaskod_kod` vb.) oluşturur.
 * 5. Geliştirme ortamında test personellerini (`TANIM_Personel` ve `TANIM_Roller`) seed eder.
 *
 * @param db - better-sqlite3 veritabanı bağlantı nesnesi.
 * @param institutionName - Kurum adı (varsayılan ayarlara kaydedilir).
 * @param currentAppVersion - Uygulama sürüm numarası.
 * @param appName - Masaüstü uygulaması kimliği (örn: 'ihale360-desktop', 'devlet-ihale-2886-desktop', 'temin360-desktop')
 */
export interface InitializeDatabaseOptions {
  /**
   * Test personeli ve demo verilerinin başlangıçta eklenip eklenmeyeceği.
   * Varsayılan: false (Üretim ortamında gerçek kayıtlara test verisi karışmaz).
   */
  seedTestData?: boolean;
  /**
   * Kurum sistem yöneticisi adı için başlangıç varsayılanı.
   * Mevcut bir kullanıcı kaydı varsa üzerine yazılmaz (`INSERT OR IGNORE`).
   * Varsayılan: 'Sistem Yöneticisi'
   */
  adminName?: string;
  /**
   * Kurum sistem yöneticisi unvanı için başlangıç varsayılanı.
   * Mevcut bir kullanıcı kaydı varsa üzerine yazılmaz (`INSERT OR IGNORE`).
   * Varsayılan: 'Yönetici'
   */
  adminTitle?: string;
  /**
   * İndeks oluşturma katılık modu (Strict Mode).
   * true ise: Bir indeks oluşturulamazsa `IndexCreationError` fırlatılır (Test/migration).
   * false ise: Hatalar loglanır ve raporda saklanır, süreç kesilmez (Üretim toleransı).
   * Varsayılan: false
   */
  strictIndexes?: boolean;
}

export function initializeDatabase(
  db: Database.Database,
  institutionName: string,
  currentAppVersion: string = "1.0.0",
  appNameOrOptions?: string | InitializeDatabaseOptions,
  options?: InitializeDatabaseOptions,
): void {
  let appName: string | undefined;
  let resolvedOptions: InitializeDatabaseOptions | undefined;

  if (typeof appNameOrOptions === "string") {
    appName = appNameOrOptions;
    resolvedOptions = options;
  } else if (appNameOrOptions && typeof appNameOrOptions === "object") {
    appName = undefined;
    resolvedOptions = appNameOrOptions;
  } else {
    resolvedOptions = options;
  }

  const targetSchema = appName ? getAppSchema(appName) : schema;
  const targetSchemaVersion = appName
    ? getAppSchemaMax(appName)
    : targetSchema.app_id
    ? getAppSchemaMax(targetSchema.app_id)
    : CURRENT_SCHEMA_VERSION;
  const targetAppTitle = targetSchema.app_title || schema.app_title;

  const safeInstName = (institutionName || "Kurum").replace(/'/g, "''");
  const defaultAdminName = (resolvedOptions?.adminName || "Sistem Yöneticisi")
    .replace(/'/g, "''");
  const defaultAdminTitle = (resolvedOptions?.adminTitle || "Yönetici").replace(
    /'/g,
    "''",
  );

  db.exec(`
    -- Uygulama genel ayarlarını (key-value) saklar
    CREATE TABLE IF NOT EXISTS settings (
      key   TEXT PRIMARY KEY,
      value TEXT
    );

    -- Veritabanına uygulanan şema versiyonlarını takip eder
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      applied_at TEXT NOT NULL
    );

    -- Yerel ve Google Drive veritabanı yedekleme arşiv kayıtları
    CREATE TABLE IF NOT EXISTS LOG_YedekGecmisi (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      hedef TEXT NOT NULL,
      dosya_adi TEXT NOT NULL,
      gdrive_file_id TEXT,
      boyut_bytes INTEGER,
      surum_no TEXT,
      tarih TEXT NOT NULL,
      aciklama TEXT
    );
    -- Kullanıcı tarafından yapılandırılmış kurum ve yönetici bilgileri korunur (INSERT OR IGNORE)
    INSERT OR IGNORE INTO settings (key, value) VALUES ('institutionName', '${safeInstName}');
    INSERT OR IGNORE INTO settings (key, value) VALUES ('adminName', '${defaultAdminName}');
    INSERT OR IGNORE INTO settings (key, value) VALUES ('adminTitle', '${defaultAdminTitle}');
    -- Sistem ve sürüm meta verileri güncel çalışma durumuna göre güncellenir
    INSERT OR REPLACE INTO settings (key, value) VALUES ('dbVersion', '${currentAppVersion}');
    INSERT OR REPLACE INTO settings (key, value) VALUES ('dbSchemaVersion', '${targetSchemaVersion}');
    INSERT OR REPLACE INTO settings (key, value) VALUES ('appTitle', '${targetAppTitle}');
    INSERT OR IGNORE INTO settings (key, value) VALUES ('activeKurumId', '1');
    INSERT OR IGNORE INTO settings (key, value) VALUES ('rates', '[{"id":"1","ad":"Damga Vergisi","oran":"9,48","tur":"binde","hesapKodu":""},{"id":"2","ad":"Karar Pulu","oran":"5,69","tur":"binde","hesapKodu":""},{"id":"3","ad":"KDV (Genel)","oran":"20","tur":"yuzde","hesapKodu":""},{"id":"4","ad":"KDV (İndirimli)","oran":"10","tur":"yuzde","hesapKodu":""},{"id":"5","ad":"KDV (Özel)","oran":"1","tur":"yuzde","hesapKodu":""}]');
    INSERT OR IGNORE INTO settings (key, value) VALUES ('documentTemplateTheme', '{"typography":{"fontFamily":"Times New Roman, Times, serif","baseFontSize":"12pt","lineHeight":1.5,"fontSize":{"xs":"8pt","sm":"10pt","base":"12pt","lg":"14pt","xl":"16pt","2xl":"18pt"},"fontWeight":{"normal":400,"semibold":600,"bold":700}},"colors":{"text":"#000000","textLight":"#333333","textMuted":"#666666","border":"#333333","borderLight":"#999999","headerBg":"#ffffff","accentLine":"#cc0000","white":"#ffffff","black":"#000000"},"page":{"format":"A4","width":"21cm","height":"29.7cm","margins":{"top":1.5,"right":1.5,"bottom":1.5,"left":1.5},"printableHeight":890},"table":{"borderCollapse":"collapse","fontSize":"10pt","cellPadding":"6px","headerBgColor":"#f2f2f2","headerFontWeight":"bold","headerTextAlign":"center","borderColor":"#333333","borderWidth":"1px"},"spacing":{"headerHeight":"80px","footerHeight":"60px","approvalSpacing":"40px","marginBottom":"20px","marginTop":"20px","titleMargin":"20px 0"},"summary":{"description":"Tüm şablonlarda tutarlı görünüm.","lastUpdated":"2026-09-17T00:00:00.000Z"}}');
  `);

  targetSchema.tables.forEach((table: any) => {
    const columnsSql = table.columns
      .map((col: any) => {
        let colDef = '"' + col.name + '" ' + col.type;
        if (col.primaryKey) colDef += " PRIMARY KEY";
        if (col.autoIncrement) colDef += " AUTOINCREMENT";
        if (col.unique) colDef += " UNIQUE";
        if (col.notNull) colDef += " NOT NULL";
        if (col.default !== undefined) {
          let defaultVal = col.default;
          if (typeof defaultVal === "string") {
            const trimmed = defaultVal.trim();
            const isSqlKeywordOrExpr =
              trimmed.toUpperCase() === "CURRENT_TIMESTAMP" ||
              trimmed.toUpperCase() === "NULL" ||
              trimmed.toUpperCase() === "CURRENT_DATE" ||
              trimmed.toUpperCase() === "CURRENT_TIME" ||
              (trimmed.startsWith("'") && trimmed.endsWith("'")) ||
              !isNaN(Number(trimmed));
            if (!isSqlKeywordOrExpr) {
              defaultVal = `'${trimmed.replace(/'/g, "''")}'`;
            }
          }
          colDef += " DEFAULT " + defaultVal;
        }
        return colDef;
      })
      .join(", ");

    const constraintsSql = table.constraints
      ? ", " + table.constraints.join(", ")
      : "";
    db.exec(
      "CREATE TABLE IF NOT EXISTS " + table.name + " (" + columnsSql +
        constraintsSql + ");",
    );

    if (table.initialData && table.initialData.length > 0) {
      table.initialData.forEach((row: any) => {
        const keys = Object.keys(row);
        const values = Object.values(row).map((v) =>
          typeof v === "string"
            ? "'" + (v as string).replace(/'/g, "''") + "'"
            : v
        );
        db.exec(
          `INSERT OR IGNORE INTO ${table.name} (${keys.join(", ")}) VALUES (${
            values.join(", ")
          });`,
        );
      });
    }
  });

  // Bildirime dayalı otomatik şema eşitleme (Mevcut tablolardaki eksik kolonları ekler)
  try {
    syncDatabaseSchema(db, targetSchema);
  } catch (syncErr) {
    console.warn("[SchemaSync] Otomatik kolon eşitleme uyarısı:", syncErr);
  }

  // İndeksler tablolar oluşturulduktan sonra INDEX_REGISTRY üzerinden tanımlanır
  createRegisteredIndexes(db, {
    strict: resolvedOptions?.strictIndexes,
    targetSchema,
  });

  // Firma & DATA_TeminFirma görünüm, trigger ve kısmi indeksleri (v53)
  if (!appName || !appName.includes("ihale360")) {
    try {
      ensureFirmaSchemaObjects(db);
    } catch (firmaObjErr) {
      console.warn(
        "[FirmaSchema] Görünüm/trigger kurulum uyarısı:",
        firmaObjErr,
      );
    }
    try {
      ensureDocumentInstanceSchemaObjects(db);
      ensureSablonDogrulamaSchemaObjects(db);
      ensureFieldEncryptionSchemaObjects(db);
    } catch (docObjErr) {
      console.warn(
        "[DocumentInstanceSchema] İndeks/revizyon kurulum uyarısı:",
        docObjErr,
      );
    }
  }

  // Geliştirme/test ortamı için başlangıç test personelleri (Seed)
  // Yalnızca açıkça `seedTestData: true` istendiğinde eklenir. Varsayılan: false (üretim güvenliği).
  const shouldSeed = Boolean(resolvedOptions?.seedTestData);
  if (shouldSeed) {
    try {
      const persCountRes = db.prepare(
        "SELECT COUNT(*) as cnt FROM TANIM_Personel",
      ).get() as {
        cnt: number;
      };
      if (persCountRes.cnt === 0) {
        const testPersoneller = [
          {
            ad_soyad: "İrtibat Yetkilisi (Test)",
            unvan: "İrtibat Görevlisi",
            rol: "ilgili_personel",
          },
          {
            ad_soyad: "Dosyayı Hazırlayan (Test)",
            unvan: "Hazırlayan Personel",
            rol: "hazirlayan",
          },
          {
            ad_soyad: "Talep Eden (Test)",
            unvan: "Birim Sorumlusu",
            rol: "talep_eden",
          },
          {
            ad_soyad: "Sunan Personel (Test)",
            unvan: "Sunan Görevli",
            rol: "sunan_personel",
          },
          {
            ad_soyad: "Harcama Yetkilisi (Test)",
            unvan: "Harcama Yetkilisi",
            rol: "harcama_yetkilisi",
          },
        ];

        const insertPers = db.prepare(
          `INSERT INTO TANIM_Personel (ad_soyad, unvan, aktif_mi) VALUES (?, ?, 1)`,
        );
        const updateRol = db.prepare(
          `UPDATE TANIM_Roller SET varsayilan_personel_id = ? WHERE rol_kodu = ?`,
        );

        db.transaction(() => {
          for (const p of testPersoneller) {
            const info = insertPers.run(p.ad_soyad, p.unvan);
            const newId = info.lastInsertRowid;

            const checkRol = db.prepare(
              "SELECT id FROM TANIM_Roller WHERE rol_kodu = ?",
            ).get(p.rol);
            if (!checkRol) {
              db.prepare(
                "INSERT INTO TANIM_Roller (rol_adi, rol_kodu, varsayilan_personel_id) VALUES (?, ?, ?)",
              ).run(p.rol.replace("_", " ").toUpperCase(), p.rol, newId);
            } else {
              updateRol.run(newId, p.rol);
            }
          }
        })();
        console.log("Test personelleri (Seed) başarıyla eklendi.");
      }
    } catch (error) {
      console.error("Test personelleri eklenirken hata oluştu:", error);
    }
  }

  // İhale uygulamaları için geriye dönük uyumluluk (DATA_Temin... Görünümleri)
  if (appName && appName.includes("ihale360")) {
    ensureIhaleCompatibilityViews(db, appName);
  }

  try {
    initSessionContext(db);
    registerDefaultAuditTriggers(db, appName || "temin360-desktop");
  } catch (auditErr) {
    console.warn(
      "[AuditTrail] initializeDatabase tetikleyici kaydi uyarisi:",
      auditErr,
    );
  }
}

/**
 * İhale 360 ve Devlet İhale 2886 veritabanlarında geriye dönük uyumluluk için
 * DATA_TeminDosyasi, DATA_TeminKalem ve DATA_TeminFirma VIEW ve Trigger'larını tesis eder.
 * Tetikleyici varsayılanları ilgili uygulamanın bağlamına (2886 vs 4734) göre izole edilir.
 */
export function ensureIhaleCompatibilityViews(
  db: Database.Database,
  _appName?: string,
): void {
  try {
    const defaultUsul = "Açık İhale (Md. 19)";
    const defaultTipi = "Kamu İhalesi";
    const defaultTur = "mal";
    const defaultMadde = "4734 Sayılı Kanun (Kamu İhalesi)";

    const teminDosyasiTable = db
      .prepare(
        "SELECT type FROM sqlite_master WHERE name = 'DATA_TeminDosyasi'",
      )
      .get() as { type?: string } | undefined;
    if (!teminDosyasiTable) {
      db.exec(`
        CREATE VIEW IF NOT EXISTS DATA_TeminDosyasi AS SELECT * FROM DATA_IhaleDosyasi;
        
        DROP TRIGGER IF EXISTS trg_view_temin_dosyasi_insert;
        CREATE TRIGGER IF NOT EXISTS trg_view_temin_dosyasi_insert
        INSTEAD OF INSERT ON DATA_TeminDosyasi
        BEGIN
          INSERT INTO DATA_IhaleDosyasi (
            id, ihale_kayit_no, dosya_no, temin_no, konu, is_tanimi, is_adi, alim_turu, tur,
            ihale_usulu, ihale_tipi, madde, yaklasik_maliyet, sozlesme_bedeli, durum,
            durum_asama_id, birim_id, harcama_birimi, birim, firma_id, tarih, dosya_acilis_tarihi
          ) VALUES (
            NEW.id, COALESCE(NEW.ihale_kayit_no, NEW.temin_no, NEW.dosya_no),
            COALESCE(NEW.dosya_no, NEW.temin_no), COALESCE(NEW.temin_no, NEW.dosya_no),
            COALESCE(NEW.konu, NEW.is_adi, NEW.is_tanimi),
            COALESCE(NEW.is_tanimi, NEW.is_adi, NEW.konu),
            COALESCE(NEW.is_adi, NEW.konu, NEW.is_tanimi),
            COALESCE(NEW.alim_turu, NEW.tur, '${defaultTur}'), COALESCE(NEW.tur, NEW.alim_turu, '${defaultTur}'),
            COALESCE(NEW.ihale_usulu, '${defaultUsul}'), COALESCE(NEW.ihale_tipi, '${defaultTipi}'),
            COALESCE(NEW.madde, '${defaultMadde}'),
            COALESCE(NEW.yaklasik_maliyet, 0),
            COALESCE(NEW.sozlesme_bedeli, 0), COALESCE(NEW.durum, 'Taslak'),
            COALESCE(NEW.durum_asama_id, 1),
            NEW.birim_id, COALESCE(NEW.harcama_birimi, NEW.birim), COALESCE(NEW.birim, NEW.harcama_birimi),
            NEW.firma_id,
            COALESCE(NEW.tarih, date('now')), COALESCE(NEW.dosya_acilis_tarihi, date('now'))
          );
        END;

        DROP TRIGGER IF EXISTS trg_view_temin_dosyasi_update;
        CREATE TRIGGER IF NOT EXISTS trg_view_temin_dosyasi_update
        INSTEAD OF UPDATE ON DATA_TeminDosyasi
        BEGIN
          UPDATE DATA_IhaleDosyasi SET
            ihale_kayit_no = COALESCE(NEW.ihale_kayit_no, NEW.temin_no, NEW.dosya_no, DATA_IhaleDosyasi.ihale_kayit_no),
            dosya_no = COALESCE(NEW.dosya_no, NEW.temin_no, DATA_IhaleDosyasi.dosya_no),
            temin_no = COALESCE(NEW.temin_no, NEW.dosya_no, DATA_IhaleDosyasi.temin_no),
            konu = COALESCE(NEW.konu, DATA_IhaleDosyasi.konu),
            is_adi = COALESCE(NEW.is_adi, DATA_IhaleDosyasi.is_adi),
            madde = COALESCE(NEW.madde, DATA_IhaleDosyasi.madde),
            ihale_usulu = COALESCE(NEW.ihale_usulu, DATA_IhaleDosyasi.ihale_usulu),
            ihale_tipi = COALESCE(NEW.ihale_tipi, DATA_IhaleDosyasi.ihale_tipi),
            tur = COALESCE(NEW.tur, NEW.alim_turu, DATA_IhaleDosyasi.tur),
            alim_turu = COALESCE(NEW.alim_turu, NEW.tur, DATA_IhaleDosyasi.alim_turu),
            yaklasik_maliyet = COALESCE(NEW.yaklasik_maliyet, DATA_IhaleDosyasi.yaklasik_maliyet),
            durum_asama_id = COALESCE(NEW.durum_asama_id, DATA_IhaleDosyasi.durum_asama_id),
            durum = COALESCE(NEW.durum, DATA_IhaleDosyasi.durum),
            firma_id = COALESCE(NEW.firma_id, DATA_IhaleDosyasi.firma_id),
            birim_id = COALESCE(NEW.birim_id, DATA_IhaleDosyasi.birim_id)
          WHERE id = OLD.id;
        END;

        CREATE TRIGGER IF NOT EXISTS trg_view_temin_dosyasi_delete
        INSTEAD OF DELETE ON DATA_TeminDosyasi
        BEGIN
          DELETE FROM DATA_IhaleDosyasi WHERE id = OLD.id;
        END;
      `);
    }

    const isPhysicalTable = (name: string): boolean => {
      const res = db.prepare("SELECT type FROM sqlite_master WHERE name = ?")
        .get(name) as { type?: string } | undefined;
      return res?.type === "table";
    };

    if (!isPhysicalTable("DATA_TeminKalem")) {
      db.exec(`
        DROP VIEW IF EXISTS DATA_TeminKalem;
        CREATE VIEW DATA_TeminKalem AS 
        SELECT 
          id,
          ihale_dosya_id,
          COALESCE(temin_dosya_id, ihale_dosya_id) as temin_dosya_id,
          COALESCE(dosya_id, ihale_dosya_id, temin_dosya_id) as dosya_id,
          sira_no,
          kalem_adi,
          aciklama,
          tasinir_kodu,
          tasinir_kodu as tasinir_kod_id,
          okas_kodu,
          poz_no,
          olcu_birimi,
          birim,
          miktar,
          0.0 as yaklasik_birim_fiyat,
          0.0 as yaklasik_toplam_tutar,
          kdv_orani,
          tipi,
          barkod_id,
          datetime('now') as created_at,
          datetime('now') as updated_at
        FROM DATA_IhaleKalem;
      `);
    }

    if (!isPhysicalTable("DATA_TeminFirma")) {
      db.exec(`
        DROP VIEW IF EXISTS DATA_TeminFirma;
        CREATE VIEW DATA_TeminFirma AS 
        SELECT 
          id,
          ihale_dosya_id,
          COALESCE(temin_dosya_id, ihale_dosya_id) as temin_dosya_id,
          firma_id,
          COALESCE(toplam_teklif, 0.0) as teklif_tutari,
          COALESCE(toplam_teklif, 0.0) as toplam_teklif_tutari,
          COALESCE(toplam_teklif, 0.0) as kdv_haric_toplam,
          COALESCE(toplam_teklif, 0.0) as teklif_toplami,
          COALESCE(kazanan_mi, 0) as kazandi_mi,
          COALESCE(kazanan_mi, 0) as kazanan_mi,
          1 as teklif_verdi_mi,
          id as sira_no,
          aciklama,
          indirim_orani,
          gecici_teminat_tutari,
          kesin_teminat_tutari,
          teklif_tarihi,
          datetime('now') as created_at,
          datetime('now') as updated_at
        FROM DATA_IhaleFirma;
      `);
    }
  } catch (err: any) {
    console.warn("[ensureIhaleCompatibilityViews] Uyari:", err?.message || err);
  }
}

export { CURRENT_SCHEMA_VERSION, getAppSchemaMax, runMigrations };
export { TANIM_Placeholder } from "./tables/tanim-placeholder.table";
export { TANIM_OlcuBirimi } from "./tables/tanim-olcu-birimi.table";
export { TANIM_BirimDonusum } from "./tables/tanim-birim-donusum.table";
export { DATA_KutuphaneGrup } from "./tables/data-kutuphane-grup.table";
export { DATA_KutuphaneBelge } from "./tables/data-kutuphane-belge.table";
export { DATA_KutuphaneBelgeSurum } from "./tables/data-kutuphane-belge-surum.table";
export { DATA_KutuphaneYerTutucu } from "./tables/data-kutuphane-yer-tutucu.table";
export { DATA_TeminBelgeSnapshot } from "./tables/data-temin-belge-snapshot.table";
export { DATA_TeminBelgeRevizyon } from "./tables/data-temin-belge-revizyon.table";
export { DATA_SablonDogrulama } from "./tables/data-sablon-dogrulama.table";
export {
  ensureSablonDogrulamaSchemaObjects,
  runV55SablonDogrulamaMigration,
} from "./migrations/schema-v55-sablon-dogrulama";
export {
  encryptExistingDatabaseRecords,
  ensureFieldEncryptionSchemaObjects,
  runV57FieldEncryptionMigration,
} from "./migrations/schema-v57-field-encryption";
export {
  ensureDocumentInstanceSchemaObjects,
  runV54DocumentInstanceMigration,
} from "./migrations/schema-v54-document-instance";
export { DATA_IhtiyacRaporu } from "./tables/data-ihtiyac-raporu.table";
export { DATA_IhtiyacRaporuKalem } from "./tables/data-ihtiyac-raporu-kalem.table";
export { TANIM_Firma } from "./tables/tanim-firma.table";
export { TANIM_FirmaKisi } from "./tables/tanim-firma-kisi.table";
export { TANIM_FirmaBankaHesabi } from "./tables/tanim-firma-banka-hesabi.table";
export { TANIM_FirmaIletisimNotu } from "./tables/tanim-firma-iletisim-notu.table";
export {
  ensureFirmaSchemaObjects,
  isValidTurkishIban,
  normalizeIban,
  runV53FirmaExpansionMigration,
} from "./migrations/schema-v53-firma-expansion";
export { faturalar } from "./tables/faturalar.table";
export {
  createKyselyClient,
  type CreateKyselyOptions,
  withKyselyTransaction,
} from "./kysely/client";
export type * from "./kysely/schema";
export {
  appManifests,
  devletIhale2886Manifest,
  ihale360Manifest,
  manifests,
  temin360Manifest,
} from "./schema-manifest/index";
export { defineTable } from "./BaseTable";
export { auditColumns, auditColumnsNoRef } from "./audit";
export * from "./migrate";
export * from "./audit-trail";
export * from "./schema-sync";
export * from "./schema";
export * from "./gateway";
export * from "./crypto";
