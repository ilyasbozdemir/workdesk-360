/* eslint-disable */
/**
 * TEMİN 360 (Doğrudan Temin - 4734 KİK Md. 22) Şema Manifesti
 * Bu dosya apps/temin360/manifest.yaml dosyasından otomatik derlenir.
 */
export const temin360Manifest = {
  app: "temin360-desktop",
  target: "temin360-desktop",
  target_scope: "dogrudan-temin",
  version: "1.0.0-rc.122",
  suite: "workdesk-360",
  schema_min: 1,
  schema_max: 57,
  release_date: "2026-12-26",
  inheritsHistoricalSuiteManifests: true,
  shared_schema_scope: "dogrudan-temin",
  changes: [
    {
      schema: 46,
      type: "update",
      description: "DATA_TeminDosyasi tablosuna kilit/aktarım takip ve antet birim görünürlük kolonları (antet_birim_gosterilsin); TANIM_KomisyonUye ve DATA_TeminKomisyon tablolarına birim ve imza türü kolonları (imza_turu, birim_id, birim) eklendi.",
      columns_added: [
        {
          table: "DATA_TeminDosyasi",
          column: "is_locked"
        },
        {
          table: "DATA_TeminDosyasi",
          column: "lock_reason"
        },
        {
          table: "DATA_TeminDosyasi",
          column: "kayit_kaynagi"
        },
        {
          table: "DATA_TeminDosyasi",
          column: "aktarim_grubu_id"
        },
        {
          table: "DATA_TeminDosyasi",
          column: "kaynak_kayit_id"
        },
        {
          table: "DATA_TeminDosyasi",
          column: "antet_birim_gosterilsin"
        },
        {
          table: "TANIM_KomisyonUye",
          column: "imza_turu"
        },
        {
          table: "TANIM_KomisyonUye",
          column: "birim_id"
        },
        {
          table: "TANIM_KomisyonUye",
          column: "birim"
        },
        {
          table: "DATA_TeminKomisyon",
          column: "imza_turu"
        },
        {
          table: "DATA_TeminKomisyon",
          column: "birim_id"
        },
        {
          table: "DATA_TeminKomisyon",
          column: "birim"
        }
      ],
      raw_sql: [
        "ALTER TABLE DATA_TeminDosyasi ADD COLUMN is_locked INTEGER DEFAULT 0;",
        "ALTER TABLE DATA_TeminDosyasi ADD COLUMN lock_reason TEXT DEFAULT NULL;",
        "ALTER TABLE DATA_TeminDosyasi ADD COLUMN kayit_kaynagi TEXT DEFAULT 'yeni';",
        "ALTER TABLE DATA_TeminDosyasi ADD COLUMN aktarim_grubu_id TEXT DEFAULT NULL;",
        "ALTER TABLE DATA_TeminDosyasi ADD COLUMN kaynak_kayit_id TEXT DEFAULT NULL;",
        "ALTER TABLE DATA_TeminDosyasi ADD COLUMN antet_birim_gosterilsin INTEGER DEFAULT 1;",
        "ALTER TABLE TANIM_KomisyonUye ADD COLUMN imza_turu TEXT DEFAULT 'İmza';",
        "ALTER TABLE TANIM_KomisyonUye ADD COLUMN birim_id INTEGER DEFAULT NULL;",
        "ALTER TABLE TANIM_KomisyonUye ADD COLUMN birim TEXT DEFAULT NULL;",
        "ALTER TABLE DATA_TeminKomisyon ADD COLUMN imza_turu TEXT DEFAULT 'İmza';",
        "ALTER TABLE DATA_TeminKomisyon ADD COLUMN birim_id INTEGER DEFAULT NULL;",
        "ALTER TABLE DATA_TeminKomisyon ADD COLUMN birim TEXT DEFAULT NULL;"
      ]
    },
    {
      schema: 47,
      type: "update",
      description: "TANIM_Kurum tablosuna resmî evraklarda muhatap seçimi ve hitap başlığı yönetimi için sunulacak_makam_secimi, sunulacak_kurum_adi ve makam_adi_custom kolonları eklendi.",
      columns_added: [
        {
          table: "TANIM_Kurum",
          column: "sunulacak_makam_secimi"
        },
        {
          table: "TANIM_Kurum",
          column: "sunulacak_kurum_adi"
        },
        {
          table: "TANIM_Kurum",
          column: "makam_adi_custom"
        }
      ],
      raw_sql: ["ALTER TABLE TANIM_Kurum ADD COLUMN sunulacak_makam_secimi TEXT DEFAULT 'makam';", "ALTER TABLE TANIM_Kurum ADD COLUMN sunulacak_kurum_adi TEXT DEFAULT '';", "ALTER TABLE TANIM_Kurum ADD COLUMN makam_adi_custom TEXT DEFAULT '';"]
    },
    {
      schema: 48,
      type: "update",
      description: "DATA_TeminDosyasi tablosuna ihale_usulu ve tedarik_sekli kolonları eklendi.",
      columns_added: [
        {
          table: "DATA_TeminDosyasi",
          column: "ihale_usulu"
        },
        {
          table: "DATA_TeminDosyasi",
          column: "tedarik_sekli"
        }
      ],
      raw_sql: ["ALTER TABLE DATA_TeminDosyasi ADD COLUMN ihale_usulu TEXT DEFAULT NULL;", "ALTER TABLE DATA_TeminDosyasi ADD COLUMN tedarik_sekli TEXT DEFAULT NULL;"]
    },
    {
      schema: 49,
      type: "update",
      description: "DATA_TeminDosyasi tablosuna Piyasa Fiyat Onay/Kilit durumu (piyasa_fiyat_onay_durumu, piyasa_fiyat_onay_tarihi, piyasa_fiyat_onay_kullanici) ve Yaklaşık Maliyet Cetveli Düzenleme Tarihi (maliyet_cetveli_tarihi) kolonları eklendi.",
      columns_added: [
        {
          table: "DATA_TeminDosyasi",
          column: "piyasa_fiyat_onay_durumu"
        },
        {
          table: "DATA_TeminDosyasi",
          column: "piyasa_fiyat_onay_tarihi"
        },
        {
          table: "DATA_TeminDosyasi",
          column: "piyasa_fiyat_onay_kullanici"
        },
        {
          table: "DATA_TeminDosyasi",
          column: "maliyet_cetveli_tarihi"
        }
      ],
      raw_sql: ["ALTER TABLE DATA_TeminDosyasi ADD COLUMN piyasa_fiyat_onay_durumu TEXT DEFAULT 'taslak';", "ALTER TABLE DATA_TeminDosyasi ADD COLUMN piyasa_fiyat_onay_tarihi DATETIME DEFAULT NULL;", "ALTER TABLE DATA_TeminDosyasi ADD COLUMN piyasa_fiyat_onay_kullanici TEXT DEFAULT NULL;", "ALTER TABLE DATA_TeminDosyasi ADD COLUMN maliyet_cetveli_tarihi DATE DEFAULT NULL;"]
    },
    {
      schema: 50,
      type: "create",
      description: "Tedarikçi faturalarını tekilleştirilmiş (seri-yıl-sıra ve VKN bazlı unique partial index) yapıda saklamak için faturalar tablosu eklendi.",
      tables_added: ["faturalar"],
      raw_sql: ["CREATE TABLE IF NOT EXISTS faturalar (\n  id INTEGER PRIMARY KEY AUTOINCREMENT,\n  temin_dosya_id INTEGER DEFAULT NULL,\n  firma_id INTEGER DEFAULT NULL,\n  tedarikci_vkn TEXT NOT NULL,\n  tedarikci_unvan TEXT DEFAULT NULL,\n  fatura_turu TEXT NOT NULL DEFAULT 'E_FATURA',\n  seri_kodu TEXT DEFAULT NULL,\n  fatura_yili INTEGER NOT NULL,\n  sira_no TEXT DEFAULT NULL,\n  fatura_no_orijinal TEXT NOT NULL,\n  fatura_no_normalize TEXT NOT NULL,\n  fatura_tarihi TEXT NOT NULL,\n  ara_toplam TEXT NOT NULL DEFAULT '0.00',\n  kdv_toplam TEXT NOT NULL DEFAULT '0.00',\n  genel_toplam TEXT NOT NULL DEFAULT '0.00',\n  aciklama TEXT DEFAULT NULL,\n  durum TEXT NOT NULL DEFAULT 'AKTIF',\n  iptal_nedeni TEXT DEFAULT NULL,\n  iptal_tarihi TEXT DEFAULT NULL,\n  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,\n  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,\n  FOREIGN KEY(temin_dosya_id) REFERENCES DATA_TeminDosyasi(id) ON DELETE SET NULL,\n  FOREIGN KEY(firma_id) REFERENCES TANIM_Firma(id) ON DELETE SET NULL\n);\n", "CREATE UNIQUE INDEX IF NOT EXISTS idx_faturalar_active_unique ON faturalar(tedarikci_vkn, fatura_yili, fatura_no_normalize) WHERE durum = 'AKTIF';", "CREATE INDEX IF NOT EXISTS idx_faturalar_similar_lookup ON faturalar(tedarikci_vkn, fatura_tarihi, genel_toplam) WHERE durum = 'AKTIF';"]
    },
    {
      schema: 51,
      type: "create",
      description: "Global Search için DATA_TeminDosyasi FTS5 indeksi (fts_dosya, kendi içeriğini tutar) ve INSERT/UPDATE/DELETE trigger'ları eklendi. Türkçe arama arama_norm kolonuyla (replace zinciri) desteklenir. Trigger'lar ana tablo transaction'ında çalışır; rebuild yalnızca ilk kurulum/recovery için INSERT...SELECT ile yapılır.",
      raw_sql: [
        "DROP TRIGGER IF EXISTS fts_dosya_au;",
        "DROP TRIGGER IF EXISTS fts_dosya_ad;",
        "DROP TRIGGER IF EXISTS fts_dosya_ai;",
        "DROP TABLE IF EXISTS fts_dosya;",
        "CREATE VIRTUAL TABLE IF NOT EXISTS fts_dosya USING fts5(temin_no, konu, birim, tur, arama_norm);",
        "CREATE TRIGGER IF NOT EXISTS fts_dosya_ai AFTER INSERT ON DATA_TeminDosyasi BEGIN INSERT INTO fts_dosya(rowid, temin_no, konu, birim, tur, arama_norm) VALUES(new.id, new.temin_no, new.konu, new.birim, new.tur, replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(COALESCE(new.temin_no,'') || ' ' || COALESCE(new.konu,'') || ' ' || COALESCE(new.birim,'') || ' ' || COALESCE(new.tur,''),'İ','i'),'ı','i'),'Ş','s'),'ş','s'),'Ğ','g'),'ğ','g'),'Ü','u'),'ü','u'),'Ö','o'),'ö','o'),'Ç','c'),'ç','c'),'I','i')); END;",
        "CREATE TRIGGER IF NOT EXISTS fts_dosya_ad AFTER DELETE ON DATA_TeminDosyasi BEGIN DELETE FROM fts_dosya WHERE rowid = old.id; END;",
        "CREATE TRIGGER IF NOT EXISTS fts_dosya_au AFTER UPDATE ON DATA_TeminDosyasi BEGIN DELETE FROM fts_dosya WHERE rowid = old.id; INSERT INTO fts_dosya(rowid, temin_no, konu, birim, tur, arama_norm) VALUES(new.id, new.temin_no, new.konu, new.birim, new.tur, replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(COALESCE(new.temin_no,'') || ' ' || COALESCE(new.konu,'') || ' ' || COALESCE(new.birim,'') || ' ' || COALESCE(new.tur,''),'İ','i'),'ı','i'),'Ş','s'),'ş','s'),'Ğ','g'),'ğ','g'),'Ü','u'),'ü','u'),'Ö','o'),'ö','o'),'Ç','c'),'ç','c'),'I','i')); END;",
        "INSERT INTO fts_dosya(rowid, temin_no, konu, birim, tur, arama_norm) SELECT id, temin_no, konu, birim, tur, replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(COALESCE(temin_no,'') || ' ' || COALESCE(konu,'') || ' ' || COALESCE(birim,'') || ' ' || COALESCE(tur,''),'İ','i'),'ı','i'),'Ş','s'),'ş','s'),'Ğ','g'),'ğ','g'),'Ü','u'),'ü','u'),'Ö','o'),'ö','o'),'Ç','c'),'ç','c'),'I','i') FROM DATA_TeminDosyasi WHERE id NOT IN (SELECT rowid FROM fts_dosya);"
      ]
    },
    {
      schema: 52,
      type: "update",
      description: "DATA_TeminBelge.temin_dosya_id üzerinde dosya bazlı belge sorgularını hızlandırmak için idx_teminbelge_dosya_id indeksi eklendi.",
      raw_sql: ["CREATE INDEX IF NOT EXISTS idx_teminbelge_dosya_id ON DATA_TeminBelge(temin_dosya_id);"]
    },
    {
      schema: 53,
      type: "update",
      description: "Firma modülü genişletildi (gerçek/tüzel ayrımı, TANIM_FirmaKisi, TANIM_FirmaBankaHesabi, TANIM_FirmaIletisimNotu genişletme) ve DATA_TeminFirma sadeleştirilip kuruş/tek-kaynak-durum/VIEW_TeminFirma_Uyumluluk yapısına geçirildi.",
      tables_added: ["TANIM_FirmaKisi", "TANIM_FirmaBankaHesabi"]
    },
    {
      schema: 54,
      type: "update",
      description: "DATA_TeminBelgeSnapshot tablosu bağımsız document_id (UUID), scope_type/scope_id/scope_key, version (optimistic concurrency) ve kanonik is_locked yapısına geçirildi; DATA_TeminBelgeRevizyon tablosu eklendi.",
      tables_added: ["DATA_TeminBelgeRevizyon"],
      columns_added: [
        {
          table: "DATA_TeminBelgeSnapshot",
          column: "document_id"
        },
        {
          table: "DATA_TeminBelgeSnapshot",
          column: "scope_type"
        },
        {
          table: "DATA_TeminBelgeSnapshot",
          column: "scope_id"
        },
        {
          table: "DATA_TeminBelgeSnapshot",
          column: "scope_key"
        },
        {
          table: "DATA_TeminBelgeSnapshot",
          column: "title"
        },
        {
          table: "DATA_TeminBelgeSnapshot",
          column: "version"
        },
        {
          table: "DATA_TeminBelgeSnapshot",
          column: "is_locked"
        }
      ]
    },
    {
      schema: 55,
      type: "create",
      description: "Belge şablonlarının doğruluk testi (tik/durum) ve test yorumlarını saklamak için DATA_SablonDogrulama tablosu eklendi.",
      tables_added: ["DATA_SablonDogrulama"]
    },
    {
      schema: 56,
      type: "update",
      description: "DATA_TeminDosyasi tablosuna İşin Tanımı bilgisini tutmak için isin_tanimi kolonu eklendi.",
      columns_added: [
        {
          table: "DATA_TeminDosyasi",
          column: "isin_tanimi"
        }
      ]
    },
    {
      schema: 57,
      type: "update",
      description: "Alan düzeyinde AES-256-GCM şifreleme ve HMAC-SHA256 blind index altyapısı eklendi (TANIM_Firma, TANIM_FirmaBankaHesabi CHECK uyumluluğu ve *_bidx kolon/indeksleri).",
      columns_added: [
        {
          table: "TANIM_Firma",
          column: "tc_kimlik_no_bidx"
        },
        {
          table: "TANIM_Firma",
          column: "vergi_no_bidx"
        },
        {
          table: "TANIM_Firma",
          column: "iban_bidx"
        },
        {
          table: "TANIM_FirmaBankaHesabi",
          column: "iban_bidx"
        },
        {
          table: "TANIM_FirmaKisi",
          column: "email_bidx"
        },
        {
          table: "TANIM_Personel",
          column: "sicil_no_bidx"
        },
        {
          table: "TANIM_Personel",
          column: "eposta_bidx"
        },
        {
          table: "faturalar",
          column: "tedarikci_vkn_bidx"
        }
      ]
    }
  ]
};

export default temin360Manifest;
