/**
 * @module v53FirmaExpansion
 * @description Schema v53 migration:
 *  - TANIM_Firma gerçek/tüzel ayrımı, kurumsal alanlar, CHECK/FK/partial UNIQUE kısıtları
 *  - TANIM_FirmaKisi (ilgili kişiler) ve TANIM_FirmaBankaHesabi (banka/IBAN) tabloları
 *  - TANIM_FirmaIletisimNotu genişletme + JSON notların aktarımı + son_iletisim_tarihi trigger'ı
 *  - DATA_TeminFirma tek kaynak teklif_durumu, kuruş bazlı para alanları, yasaklılık izi,
 *    tek kazanan partial unique index, ON DELETE RESTRICT ve VIEW_TeminFirma_Uyumluluk
 *
 * Kişisel/finansal veriler (TCKN, doğum tarihi, IBAN) loglara ASLA yazılmaz.
 */

export interface V53MigrationWarning {
  tableName: string
  rowId: number | null
  columnName: string
  reason: string
}

/**
 * IBAN temizler (boşlukları siler, büyük harfe çevirir).
 */
export function normalizeIban(raw?: string | null): string {
  if (!raw) return ''
  return String(raw).replace(/\s+/g, '').toUpperCase()
}

/**
 * Türkiye IBAN format (TR + 24 rakam, toplam 26 karakter) ve ISO-7064 mod-97 doğrulaması.
 */
export function isValidTurkishIban(raw?: string | null): boolean {
  const iban = normalizeIban(raw)
  if (!/^TR\d{24}$/.test(iban)) return false

  // İlk 4 karakteri sona taşı, harfleri sayıya çevir (A=10 ... Z=35)
  const rearranged = iban.slice(4) + iban.slice(0, 4)
  let remainder = 0
  for (let i = 0; i < rearranged.length; i++) {
    const ch = rearranged.charCodeAt(i)
    if (ch >= 48 && ch <= 57) {
      remainder = (remainder * 10 + (ch - 48)) % 97
    } else if (ch >= 65 && ch <= 90) {
      const val = ch - 55 // A=10..Z=35
      remainder = (remainder * 100 + val) % 97
    } else {
      return false
    }
  }
  return remainder === 1
}

function getTableColumns(db: any, tableName: string): Set<string> {
  try {
    const rows = db.prepare(`PRAGMA table_info("${tableName}")`).all() as Array<{ name: string }>
    return new Set(rows.map((r) => r.name))
  } catch {
    return new Set()
  }
}

function tableExists(db: any, tableName: string): boolean {
  const row = db
    .prepare(`SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?`)
    .get(tableName) as { name?: string } | undefined
  return Boolean(row?.name)
}

function cleanNullStr(val: unknown): string | null {
  if (val === null || val === undefined) return null
  const s = String(val).trim()
  return s.length > 0 ? s : null
}

function cleanBoolInt(val: unknown, fallback: 0 | 1): 0 | 1 {
  if (val === 1 || val === true || val === '1') return 1
  if (val === 0 || val === false || val === '0') return 0
  return fallback
}

function clampScore(val: unknown): number {
  const n = Number(val)
  if (!Number.isFinite(n)) return 0
  return Math.max(0, Math.min(5, Math.round(n)))
}

const VALID_TEKLIF_DURUMLARI = new Set([
  'Davet Edildi',
  'Teklif Bekleniyor',
  'Teklif Verdi',
  'Teklif Vermedi',
  'Davet Reddedildi',
  'Kazandı',
  'Elendi'
])

const VALID_YASAKLILIK_DURUMLARI = new Set([
  'Sorgulanmadı',
  'Yasaklı Değil',
  'Yasaklı',
  'Belirsiz'
])

function normalizeYasaklilikDurumu(raw: unknown): string {
  const s = cleanNullStr(raw)
  if (!s) return 'Sorgulanmadı'
  if (VALID_YASAKLILIK_DURUMLARI.has(s)) return s
  const lower = s.toLocaleLowerCase('tr-TR')
  if (lower.includes('yasaklı değil') || lower.includes('temiz')) return 'Yasaklı Değil'
  if (lower.includes('yasaklı')) return 'Yasaklı'
  if (lower.includes('belirsiz')) return 'Belirsiz'
  return 'Sorgulanmadı'
}

/**
 * Hem taze veritabanlarında (`initializeDatabase`) hem de v53 migration sonrasında
 * VIEW_TeminFirma_Uyumluluk görünümünü, updated_at ve son_iletisim_tarihi trigger'larını
 * ve firma/teklif kısmi indekslerini idempotent olarak oluşturur.
 */
export function ensureFirmaSchemaObjects(db: any): void {
  const hasFirma = tableExists(db, 'TANIM_Firma')
  const hasKisi = tableExists(db, 'TANIM_FirmaKisi')
  const hasBanka = tableExists(db, 'TANIM_FirmaBankaHesabi')
  const hasNot = tableExists(db, 'TANIM_FirmaIletisimNotu')
  const hasTeminFirma = tableExists(db, 'DATA_TeminFirma')

  if (hasFirma) {
    db.exec(`
      CREATE UNIQUE INDEX IF NOT EXISTS ux_tanim_firma_kodu
        ON TANIM_Firma(firma_kodu) WHERE firma_kodu IS NOT NULL;
      CREATE UNIQUE INDEX IF NOT EXISTS ux_tanim_firma_vergi_no
        ON TANIM_Firma(vergi_no) WHERE vergi_no IS NOT NULL;
      CREATE UNIQUE INDEX IF NOT EXISTS ux_tanim_firma_tc_kimlik_no
        ON TANIM_Firma(tc_kimlik_no) WHERE tc_kimlik_no IS NOT NULL;

      CREATE TRIGGER IF NOT EXISTS trg_tanim_firma_updated_at
      AFTER UPDATE ON TANIM_Firma
      WHEN NEW.updated_at = OLD.updated_at
      BEGIN
        UPDATE TANIM_Firma SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id;
      END;
    `)
  }

  if (hasKisi) {
    db.exec(`
      CREATE INDEX IF NOT EXISTS idx_firma_kisi_firma_aktif
        ON TANIM_FirmaKisi(firma_id, aktif_mi);
      CREATE UNIQUE INDEX IF NOT EXISTS ux_firma_kisi_birincil
        ON TANIM_FirmaKisi(firma_id) WHERE birincil_mi = 1 AND aktif_mi = 1;

      CREATE TRIGGER IF NOT EXISTS trg_tanim_firma_kisi_updated_at
      AFTER UPDATE ON TANIM_FirmaKisi
      WHEN NEW.updated_at = OLD.updated_at
      BEGIN
        UPDATE TANIM_FirmaKisi SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id;
      END;
    `)
  }

  if (hasBanka) {
    db.exec(`
      CREATE INDEX IF NOT EXISTS idx_firma_banka_firma_aktif
        ON TANIM_FirmaBankaHesabi(firma_id, aktif_mi);
      CREATE UNIQUE INDEX IF NOT EXISTS ux_firma_banka_varsayilan
        ON TANIM_FirmaBankaHesabi(firma_id, para_birimi) WHERE varsayilan_mi = 1 AND aktif_mi = 1;

      CREATE TRIGGER IF NOT EXISTS trg_tanim_firma_banka_updated_at
      AFTER UPDATE ON TANIM_FirmaBankaHesabi
      WHEN NEW.updated_at = OLD.updated_at
      BEGIN
        UPDATE TANIM_FirmaBankaHesabi SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id;
      END;
    `)
  }

  if (hasNot) {
    db.exec(`
      CREATE INDEX IF NOT EXISTS idx_firma_not_firma_tarih
        ON TANIM_FirmaIletisimNotu(firma_id, iletisim_tarihi DESC);

      CREATE TRIGGER IF NOT EXISTS trg_tanim_firma_iletisim_notu_updated_at
      AFTER UPDATE ON TANIM_FirmaIletisimNotu
      WHEN NEW.updated_at = OLD.updated_at
      BEGIN
        UPDATE TANIM_FirmaIletisimNotu SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id;
      END;

      CREATE TRIGGER IF NOT EXISTS trg_tanim_firma_iletisim_notu_son_iletisim
      AFTER INSERT ON TANIM_FirmaIletisimNotu
      BEGIN
        UPDATE TANIM_Firma
        SET son_iletisim_tarihi = CASE
          WHEN son_iletisim_tarihi IS NULL OR son_iletisim_tarihi < COALESCE(NEW.iletisim_tarihi, date('now'))
            THEN COALESCE(NEW.iletisim_tarihi, date('now'))
          ELSE son_iletisim_tarihi
        END
        WHERE id = NEW.firma_id;
      END;
    `)
  }

  if (hasTeminFirma) {
    const tfCols = getTableColumns(db, 'DATA_TeminFirma')
    if (tfCols.has('teklif_toplami_kurus')) {
      db.exec(`
        CREATE INDEX IF NOT EXISTS idx_teminfirma_dosya_id
          ON DATA_TeminFirma(temin_dosya_id);
        CREATE INDEX IF NOT EXISTS idx_teminfirma_firma_id
          ON DATA_TeminFirma(firma_id);
        CREATE INDEX IF NOT EXISTS idx_teminfirma_teklif_durumu
          ON DATA_TeminFirma(teklif_durumu);
        CREATE UNIQUE INDEX IF NOT EXISTS ux_teminfirma_tek_kazanan
          ON DATA_TeminFirma(temin_dosya_id) WHERE teklif_durumu = 'Kazandı' AND aktif_mi = 1;

        CREATE TRIGGER IF NOT EXISTS trg_data_temin_firma_updated_at
        AFTER UPDATE ON DATA_TeminFirma
        WHEN NEW.updated_at = OLD.updated_at
        BEGIN
          UPDATE DATA_TeminFirma SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id;
        END;
      `)

      if (hasFirma) {
        db.exec(`
          DROP VIEW IF EXISTS VIEW_TeminFirma_Uyumluluk;
          CREATE VIEW VIEW_TeminFirma_Uyumluluk AS
          SELECT
            df.*,
            df.temin_dosya_id AS dosya_id,
            1 AS davet_edildi_mi,
            CASE WHEN df.teklif_durumu IN ('Teklif Verdi', 'Kazandı', 'Elendi') THEN 1 ELSE 0 END AS teklif_verdi_mi,
            CASE WHEN df.teklif_durumu = 'Kazandı' THEN 1 ELSE 0 END AS kazandi_mi,
            CASE WHEN df.teklif_durumu = 'Kazandı' THEN 1 ELSE 0 END AS kazanan_mi,
            CASE WHEN df.teklif_toplami_kurus IS NOT NULL THEN ROUND(df.teklif_toplami_kurus / 100.0, 2) ELSE NULL END AS teklif_toplami,
            f.vergi_no AS vergi_no,
            f.tc_kimlik_no AS tc_kimlik_no,
            f.firma_tipi AS firma_tipi
          FROM DATA_TeminFirma df
          LEFT JOIN TANIM_Firma f ON f.id = df.firma_id;
        `)
      }
    }
  }
}

/**
 * v53 göçünü mevcut bir veritabanında (transaction içinde, foreign_keys=OFF iken)
 * veri kaybı olmadan ve idempotent şekilde uygular.
 */
export function runV53FirmaExpansionMigration(
  db: any,
  fileLabel = ''
): { warnings: V53MigrationWarning[] } {
  const warnings: V53MigrationWarning[] = []
  const recordWarning = (
    tableName: string,
    rowId: number | null,
    columnName: string,
    reason: string
  ) => {
    warnings.push({ tableName, rowId, columnName, reason })
    console.warn(`[Migration v53]${fileLabel} ${tableName}#${rowId ?? '?'} (${columnName}): ${reason}`)
  }

  const firmaCols = getTableColumns(db, 'TANIM_Firma')
  const tfCols = getTableColumns(db, 'DATA_TeminFirma')
  const alreadyMigrated =
    firmaCols.has('firma_tipi') &&
    !firmaCols.has('iletisim_notlari') &&
    tableExists(db, 'TANIM_FirmaKisi') &&
    tableExists(db, 'TANIM_FirmaBankaHesabi') &&
    tfCols.has('teklif_toplami_kurus') &&
    !tfCols.has('kazandi_mi')

  if (alreadyMigrated) {
    ensureFirmaSchemaObjects(db)
    return { warnings }
  }

  // Uyarı log tablosu (sessiz veri silme yerine izlenebilir kayıt)
  db.exec(`
    CREATE TABLE IF NOT EXISTS LOG_MigrationUyari (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      migration_version INTEGER NOT NULL,
      table_name TEXT NOT NULL,
      row_id INTEGER,
      column_name TEXT NOT NULL,
      reason TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `)

  // Geçerli personel ve dosya ID kümeleri (orphan FK temizliği için)
  const validPersonelIds = new Set<number>(
    tableExists(db, 'TANIM_Personel')
      ? (db.prepare('SELECT id FROM TANIM_Personel').all() as Array<{ id: number }>).map((r) =>
          Number(r.id)
        )
      : []
  )
  const validDosyaIds = new Set<number>(
    tableExists(db, 'DATA_TeminDosyasi')
      ? (db.prepare('SELECT id FROM DATA_TeminDosyasi').all() as Array<{ id: number }>).map((r) =>
          Number(r.id)
        )
      : []
  )

  // 1. Mevcut verileri belleğe al (rebuild öncesi)
  const oldFirms: any[] = tableExists(db, 'TANIM_Firma')
    ? db.prepare('SELECT * FROM TANIM_Firma ORDER BY id ASC').all()
    : []
  const oldNotes: any[] = tableExists(db, 'TANIM_FirmaIletisimNotu')
    ? db.prepare('SELECT * FROM TANIM_FirmaIletisimNotu ORDER BY id ASC').all()
    : []
  const oldTeminFirms: any[] = tableExists(db, 'DATA_TeminFirma')
    ? db.prepare('SELECT * FROM DATA_TeminFirma ORDER BY id ASC').all()
    : []

  // Mevcut audit/özel trigger'ları geçici olarak temizle (rebuild çakışmasın)
  const tablesToRebuild = ['TANIM_Firma', 'TANIM_FirmaIletisimNotu', 'DATA_TeminFirma']
  for (const tbl of tablesToRebuild) {
    const trgs = db
      .prepare(`SELECT name FROM sqlite_master WHERE type = 'trigger' AND tbl_name = ?`)
      .all(tbl) as Array<{ name: string }>
    for (const t of trgs) {
      db.exec(`DROP TRIGGER IF EXISTS "${t.name}";`)
    }
  }
  db.exec(`DROP VIEW IF EXISTS VIEW_TeminFirma_Uyumluluk;`)

  // 2. TANIM_Firma rebuild
  db.exec(`
    CREATE TABLE TANIM_Firma_v53 (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      eski_id TEXT,
      firma_kodu TEXT,
      firma_tipi TEXT NOT NULL DEFAULT 'TUZEL',
      unvan TEXT NOT NULL,
      ilgili_adi TEXT,
      uyrugu TEXT,
      istigal_konusu TEXT,
      sirket_turu TEXT,
      mersis_no TEXT,
      ticaret_sicil_no TEXT,
      oda_sicil_no TEXT,
      kep_adresi TEXT,
      imza_yetkilisi TEXT,
      imza_sirkuleri_bitis_tarihi TEXT,
      adres TEXT,
      ilce TEXT,
      posta_kodu TEXT,
      il TEXT,
      telefon TEXT,
      faks TEXT,
      email TEXT,
      web_adresi TEXT,
      banka_adi TEXT,
      sube_kodu_adi TEXT,
      hesap_no TEXT,
      iban TEXT,
      e_fatura_mukellefi_mi INTEGER NOT NULL DEFAULT 0,
      tc_kimlik_no TEXT,
      dogum_tarihi TEXT,
      vergi_dairesi TEXT,
      vergi_no TEXT,
      aktif_mi INTEGER NOT NULL DEFAULT 1,
      deneyim_skoru INTEGER DEFAULT 0,
      kalite_skoru INTEGER DEFAULT 0,
      odeme_disiplini INTEGER DEFAULT 1,
      kara_liste INTEGER DEFAULT 0,
      kara_liste_neden TEXT,
      son_iletisim_tarihi TEXT,
      sorumlu_personel_id INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      created_by TEXT DEFAULT 'system',
      updated_by TEXT DEFAULT 'system',
      is_active INTEGER NOT NULL DEFAULT 1,
      is_deleted INTEGER NOT NULL DEFAULT 0,
      CHECK(firma_tipi IN ('GERCEK', 'TUZEL')),
      CHECK(tc_kimlik_no IS NULL OR length(tc_kimlik_no) = 11),
      CHECK(vergi_no IS NULL OR length(vergi_no) IN (10, 11)),
      CHECK(deneyim_skoru IS NULL OR (deneyim_skoru >= 0 AND deneyim_skoru <= 5)),
      CHECK(kalite_skoru IS NULL OR (kalite_skoru >= 0 AND kalite_skoru <= 5)),
      CHECK(aktif_mi IN (0, 1)),
      CHECK(kara_liste IS NULL OR kara_liste IN (0, 1)),
      CHECK(odeme_disiplini IS NULL OR odeme_disiplini IN (0, 1)),
      CHECK(e_fatura_mukellefi_mi IN (0, 1)),
      FOREIGN KEY(sorumlu_personel_id) REFERENCES TANIM_Personel(id) ON DELETE SET NULL
    );
  `)

  const seenFirmaKodu = new Set<string>()
  const seenVergiNo = new Set<string>()
  const seenTckn = new Set<string>()
  const validFirmaIds = new Set<number>()

  const insertFirma = db.prepare(`
    INSERT INTO TANIM_Firma_v53 (
      id, eski_id, firma_kodu, firma_tipi, unvan, ilgili_adi, uyrugu, istigal_konusu,
      sirket_turu, mersis_no, ticaret_sicil_no, oda_sicil_no, kep_adresi,
      imza_yetkilisi, imza_sirkuleri_bitis_tarihi,
      adres, ilce, posta_kodu, il, telefon, faks, email, web_adresi,
      banka_adi, sube_kodu_adi, hesap_no, iban, e_fatura_mukellefi_mi,
      tc_kimlik_no, dogum_tarihi, vergi_dairesi, vergi_no, aktif_mi,
      deneyim_skoru, kalite_skoru, odeme_disiplini, kara_liste, kara_liste_neden,
      son_iletisim_tarihi, sorumlu_personel_id,
      created_at, updated_at, created_by, updated_by, is_active, is_deleted
    ) VALUES (
      ?, ?, ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?,
      ?, ?,
      ?, ?, ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?,
      ?, ?,
      ?, ?, ?, ?, ?, ?
    )
  `)

  for (const row of oldFirms) {
    const id = Number(row.id)
    validFirmaIds.add(id)

    let firmaKodu = cleanNullStr(row.firma_kodu)
    if (firmaKodu && seenFirmaKodu.has(firmaKodu)) {
      recordWarning('TANIM_Firma', id, 'firma_kodu', 'Mükerrer firma_kodu NULL yapıldı')
      firmaKodu = null
    } else if (firmaKodu) {
      seenFirmaKodu.add(firmaKodu)
    }

    let tckn = cleanNullStr(row.tc_kimlik_no)
    if (tckn && tckn.length !== 11) {
      recordWarning('TANIM_Firma', id, 'tc_kimlik_no', '11 hane dışı tc_kimlik_no NULL yapıldı')
      tckn = null
    } else if (tckn && seenTckn.has(tckn)) {
      recordWarning('TANIM_Firma', id, 'tc_kimlik_no', 'Mükerrer tc_kimlik_no NULL yapıldı')
      tckn = null
    } else if (tckn) {
      seenTckn.add(tckn)
    }

    let vergiNo = cleanNullStr(row.vergi_no)
    if (vergiNo && vergiNo.length !== 10 && vergiNo.length !== 11) {
      recordWarning('TANIM_Firma', id, 'vergi_no', '10/11 hane dışı vergi_no NULL yapıldı')
      vergiNo = null
    } else if (vergiNo && seenVergiNo.has(vergiNo)) {
      recordWarning('TANIM_Firma', id, 'vergi_no', 'Mükerrer vergi_no NULL yapıldı')
      vergiNo = null
    } else if (vergiNo) {
      seenVergiNo.add(vergiNo)
    }

    // Firma tipini tahmin et: tc_kimlik_no dolu ve vergi_no boşsa GERCEK, diğerleri TUZEL
    const existingTip = cleanNullStr(row.firma_tipi)
    const firmaTipi =
      existingTip === 'GERCEK' || existingTip === 'TUZEL'
        ? existingTip
        : tckn && !vergiNo
          ? 'GERCEK'
          : 'TUZEL'

    let sorumluPersonelId =
      row.sorumlu_personel_id != null && Number(row.sorumlu_personel_id) > 0
        ? Number(row.sorumlu_personel_id)
        : null
    if (sorumluPersonelId !== null && !validPersonelIds.has(sorumluPersonelId)) {
      recordWarning(
        'TANIM_Firma',
        id,
        'sorumlu_personel_id',
        'Geçersiz personel FK referansı NULL yapıldı'
      )
      sorumluPersonelId = null
    }

    const unvan = cleanNullStr(row.unvan) || `Firma #${id}`

    insertFirma.run(
      id,
      cleanNullStr(row.eski_id),
      firmaKodu,
      firmaTipi,
      unvan,
      cleanNullStr(row.ilgili_adi),
      cleanNullStr(row.uyrugu),
      cleanNullStr(row.istigal_konusu),
      cleanNullStr(row.sirket_turu),
      cleanNullStr(row.mersis_no),
      cleanNullStr(row.ticaret_sicil_no),
      cleanNullStr(row.oda_sicil_no),
      cleanNullStr(row.kep_adresi),
      cleanNullStr(row.imza_yetkilisi),
      cleanNullStr(row.imza_sirkuleri_bitis_tarihi),
      cleanNullStr(row.adres),
      cleanNullStr(row.ilce),
      cleanNullStr(row.posta_kodu),
      cleanNullStr(row.il),
      cleanNullStr(row.telefon),
      cleanNullStr(row.faks),
      cleanNullStr(row.email),
      cleanNullStr(row.web_adresi),
      cleanNullStr(row.banka_adi),
      cleanNullStr(row.sube_kodu_adi),
      cleanNullStr(row.hesap_no),
      cleanNullStr(row.iban),
      cleanBoolInt(row.e_fatura_mukellefi_mi, 0),
      tckn,
      cleanNullStr(row.dogum_tarihi),
      cleanNullStr(row.vergi_dairesi),
      vergiNo,
      cleanBoolInt(row.aktif_mi, 1),
      clampScore(row.deneyim_skoru),
      clampScore(row.kalite_skoru),
      cleanBoolInt(row.odeme_disiplini, 1),
      cleanBoolInt(row.kara_liste, 0),
      cleanNullStr(row.kara_liste_neden),
      cleanNullStr(row.son_iletisim_tarihi),
      sorumluPersonelId,
      row.created_at ?? new Date().toISOString(),
      row.updated_at ?? new Date().toISOString(),
      row.created_by ?? 'system',
      row.updated_by ?? 'system',
      cleanBoolInt(row.is_active, 1),
      cleanBoolInt(row.is_deleted, 0)
    )
  }

  db.exec(`DROP TABLE IF EXISTS TANIM_Firma;`)
  db.exec(`ALTER TABLE TANIM_Firma_v53 RENAME TO TANIM_Firma;`)

  // 3. TANIM_FirmaKisi tablosunu oluştur ve eski ilgili_adi verilerini aktar
  db.exec(`
    CREATE TABLE IF NOT EXISTS TANIM_FirmaKisi (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      firma_id INTEGER NOT NULL,
      ad_soyad TEXT NOT NULL,
      gorev TEXT,
      departman TEXT,
      kisi_rolu TEXT NOT NULL DEFAULT 'Yetkili',
      imza_yetkilisi_mi INTEGER NOT NULL DEFAULT 0,
      imza_sirkuleri_bitis_tarihi TEXT,
      birincil_mi INTEGER NOT NULL DEFAULT 0,
      telefon TEXT,
      dahili TEXT,
      cep_telefonu TEXT,
      email TEXT,
      notlar TEXT,
      aktif_mi INTEGER NOT NULL DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      created_by TEXT DEFAULT 'system',
      updated_by TEXT DEFAULT 'system',
      is_active INTEGER NOT NULL DEFAULT 1,
      is_deleted INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY(firma_id) REFERENCES TANIM_Firma(id) ON DELETE CASCADE,
      CHECK(kisi_rolu IN ('Yetkili', 'Satış', 'Teknik', 'Muhasebe', 'Satın Alma', 'Diğer')),
      CHECK(imza_yetkilisi_mi IN (0, 1)),
      CHECK(birincil_mi IN (0, 1)),
      CHECK(aktif_mi IN (0, 1))
    );
  `)

  const primaryContactByFirmId = new Map<number, number>()
  const insertKisi = db.prepare(`
    INSERT INTO TANIM_FirmaKisi (
      firma_id, ad_soyad, kisi_rolu, imza_yetkilisi_mi, birincil_mi, telefon, email, aktif_mi
    ) VALUES (?, ?, 'Yetkili', 0, 1, ?, ?, 1)
  `)
  const checkExistingKisi = db.prepare(
    `SELECT id FROM TANIM_FirmaKisi WHERE firma_id = ? AND birincil_mi = 1 AND aktif_mi = 1 LIMIT 1`
  )

  for (const row of oldFirms) {
    const firmaId = Number(row.id)
    const existingKisi = checkExistingKisi.get(firmaId) as { id?: number } | undefined
    if (existingKisi?.id) {
      primaryContactByFirmId.set(firmaId, Number(existingKisi.id))
      continue
    }
    const ilgiliAdi = cleanNullStr(row.ilgili_adi)
    const telefon = cleanNullStr(row.telefon)
    const email = cleanNullStr(row.email)
    if (ilgiliAdi || telefon || email) {
      const adSoyad = ilgiliAdi || `${cleanNullStr(row.unvan) || 'Firma'} Yetkilisi`
      const info = insertKisi.run(firmaId, adSoyad, telefon, email)
      primaryContactByFirmId.set(firmaId, Number(info.lastInsertRowid))
    }
  }

  // 4. TANIM_FirmaBankaHesabi tablosunu oluştur ve eski banka alanlarını aktar
  db.exec(`
    CREATE TABLE IF NOT EXISTS TANIM_FirmaBankaHesabi (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      firma_id INTEGER NOT NULL,
      banka_adi TEXT NOT NULL,
      sube_kodu_adi TEXT,
      hesap_no TEXT,
      iban TEXT NOT NULL,
      para_birimi TEXT NOT NULL DEFAULT 'TRY',
      hesap_sahibi TEXT,
      varsayilan_mi INTEGER NOT NULL DEFAULT 0,
      notlar TEXT,
      aktif_mi INTEGER NOT NULL DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      created_by TEXT DEFAULT 'system',
      updated_by TEXT DEFAULT 'system',
      is_active INTEGER NOT NULL DEFAULT 1,
      is_deleted INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY(firma_id) REFERENCES TANIM_Firma(id) ON DELETE CASCADE,
      UNIQUE(firma_id, iban),
      CHECK(length(iban) = 26 AND substr(iban, 1, 2) = 'TR'),
      CHECK(varsayilan_mi IN (0, 1)),
      CHECK(aktif_mi IN (0, 1))
    );
  `)

  const insertBanka = db.prepare(`
    INSERT OR IGNORE INTO TANIM_FirmaBankaHesabi (
      firma_id, banka_adi, sube_kodu_adi, hesap_no, iban, para_birimi, hesap_sahibi, varsayilan_mi, aktif_mi
    ) VALUES (?, ?, ?, ?, ?, 'TRY', ?, 1, 1)
  `)
  const checkExistingBanka = db.prepare(
    `SELECT id FROM TANIM_FirmaBankaHesabi WHERE firma_id = ? LIMIT 1`
  )

  for (const row of oldFirms) {
    const firmaId = Number(row.id)
    if (checkExistingBanka.get(firmaId)) continue
    const bankaAdi = cleanNullStr(row.banka_adi)
    const sube = cleanNullStr(row.sube_kodu_adi)
    const hesapNo = cleanNullStr(row.hesap_no)
    const rawIban = cleanNullStr(row.iban) || hesapNo

    if (bankaAdi || sube || hesapNo || rawIban) {
      const normalizedIban = normalizeIban(rawIban)
      if (isValidTurkishIban(normalizedIban)) {
        insertBanka.run(
          firmaId,
          bankaAdi || 'Belirtilmemiş Banka',
          sube,
          hesapNo,
          normalizedIban,
          cleanNullStr(row.unvan)
        )
      } else {
        recordWarning(
          'TANIM_FirmaBankaHesabi',
          firmaId,
          'iban',
          'Geçersiz veya eksik IBAN nedeniyle eski banka kaydı aktarılmadı (eski kolonlarda korundu)'
        )
      }
    }
  }

  // 5. TANIM_FirmaIletisimNotu rebuild + JSON notların aktarımı
  db.exec(`
    CREATE TABLE TANIM_FirmaIletisimNotu_v53 (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      firma_id INTEGER NOT NULL,
      temin_dosya_id INTEGER,
      iletisim_turu TEXT NOT NULL DEFAULT 'Telefon',
      not_metni TEXT NOT NULL,
      gorusen_kisi TEXT,
      gorusulen_kisi TEXT,
      gorusen_personel_id INTEGER,
      iletisim_tarihi TEXT,
      sonraki_adim TEXT,
      sonraki_adim_tarihi TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      created_by TEXT DEFAULT 'system',
      updated_by TEXT DEFAULT 'system',
      is_active INTEGER NOT NULL DEFAULT 1,
      is_deleted INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY(firma_id) REFERENCES TANIM_Firma(id) ON DELETE CASCADE,
      FOREIGN KEY(temin_dosya_id) REFERENCES DATA_TeminDosyasi(id) ON DELETE SET NULL,
      FOREIGN KEY(gorusen_personel_id) REFERENCES TANIM_Personel(id) ON DELETE SET NULL,
      CHECK(iletisim_turu IN ('Telefon', 'E-posta', 'Toplantı', 'Ziyaret', 'Yazışma', 'Diğer'))
    );
  `)

  const insertNot = db.prepare(`
    INSERT INTO TANIM_FirmaIletisimNotu_v53 (
      firma_id, temin_dosya_id, iletisim_turu, not_metni, gorusen_kisi,
      gorusulen_kisi, gorusen_personel_id, iletisim_tarihi, sonraki_adim, sonraki_adim_tarihi,
      created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `)

  for (const n of oldNotes) {
    const firmaId = Number(n.firma_id)
    if (!validFirmaIds.has(firmaId)) {
      recordWarning('TANIM_FirmaIletisimNotu', Number(n.id), 'firma_id', 'Geçersiz firma FK atlandı')
      continue
    }
    const notMetni = cleanNullStr(n.not_metni)
    if (!notMetni) continue
    const teminDosyaId =
      n.temin_dosya_id != null && validDosyaIds.has(Number(n.temin_dosya_id))
        ? Number(n.temin_dosya_id)
        : null
    const personelId =
      n.gorusen_personel_id != null && validPersonelIds.has(Number(n.gorusen_personel_id))
        ? Number(n.gorusen_personel_id)
        : null
    const tur = cleanNullStr(n.iletisim_turu)
    const validTur =
      tur && ['Telefon', 'E-posta', 'Toplantı', 'Ziyaret', 'Yazışma', 'Diğer'].includes(tur)
        ? tur
        : 'Telefon'

    insertNot.run(
      firmaId,
      teminDosyaId,
      validTur,
      notMetni,
      cleanNullStr(n.gorusen_kisi),
      cleanNullStr(n.gorusulen_kisi),
      personelId,
      cleanNullStr(n.iletisim_tarihi),
      cleanNullStr(n.sonraki_adim),
      cleanNullStr(n.sonraki_adim_tarihi),
      n.created_at ?? new Date().toISOString(),
      n.updated_at ?? n.created_at ?? new Date().toISOString()
    )
  }

  // TANIM_Firma.iletisim_notlari JSON dizisini aktar
  for (const row of oldFirms) {
    const rawJson = cleanNullStr(row.iletisim_notlari)
    if (!rawJson) continue
    const firmaId = Number(row.id)
    try {
      const parsed = JSON.parse(rawJson)
      if (!Array.isArray(parsed)) {
        recordWarning('TANIM_Firma', firmaId, 'iletisim_notlari', 'JSON dizi değil, atlandı')
        continue
      }
      for (const item of parsed) {
        if (!item || typeof item !== 'object') continue
        const notMetni = cleanNullStr(item.not ?? item.not_metni ?? item.metin)
        if (!notMetni) continue
        const tarih = cleanNullStr(item.tarih ?? item.iletisim_tarihi)
        const kisi = cleanNullStr(item.kisi ?? item.gorusen_kisi)
        insertNot.run(
          firmaId,
          null,
          'Telefon',
          notMetni,
          kisi,
          null,
          null,
          tarih,
          null,
          null,
          new Date().toISOString(),
          new Date().toISOString()
        )
      }
    } catch {
      recordWarning('TANIM_Firma', firmaId, 'iletisim_notlari', 'Bozuk JSON parse edilemedi, atlandı')
    }
  }

  db.exec(`DROP TABLE IF EXISTS TANIM_FirmaIletisimNotu;`)
  db.exec(`ALTER TABLE TANIM_FirmaIletisimNotu_v53 RENAME TO TANIM_FirmaIletisimNotu;`)

  // 6. DATA_TeminFirma rebuild
  db.exec(`
    CREATE TABLE DATA_TeminFirma_v53 (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      temin_dosya_id INTEGER NOT NULL,
      firma_id INTEGER NOT NULL,
      ilgili_kisi_id INTEGER,
      unvan TEXT NOT NULL,
      ilgili_kisi TEXT,
      telefon TEXT,
      email TEXT,
      teklif_durumu TEXT NOT NULL DEFAULT 'Davet Edildi',
      teklif_toplami_kurus INTEGER,
      para_birimi TEXT NOT NULL DEFAULT 'TRY',
      kur REAL DEFAULT 1,
      teklif_toplami_try_kurus INTEGER,
      kdv_dahil_mi INTEGER NOT NULL DEFAULT 0,
      iskonto_orani REAL DEFAULT 0,
      davet_tarihi TEXT,
      davet_yontemi TEXT,
      cevap_tarihi TEXT,
      teklif_tarihi TEXT,
      teklif_gecerlilik_tarihi TEXT,
      teklif_belgesi_yolu TEXT,
      teslim_suresi TEXT,
      teknik_uygunluk TEXT NOT NULL DEFAULT 'Değerlendirilmedi',
      teknik_uygunluk_notu TEXT,
      siralama INTEGER,
      kazanma_nedeni TEXT,
      red_nedeni TEXT,
      notlar TEXT,
      yasaklilik_durumu TEXT NOT NULL DEFAULT 'Sorgulanmadı',
      yasaklilik_sorgu_tarihi TEXT,
      yasaklilik_sorgulayan_id INTEGER,
      yasaklilik_kaynagi TEXT,
      yasaklilik_belgesi TEXT,
      yasaklilik_belge_gecerlilik TEXT,
      aktif_mi INTEGER NOT NULL DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      created_by TEXT DEFAULT 'system',
      updated_by TEXT DEFAULT 'system',
      is_active INTEGER NOT NULL DEFAULT 1,
      is_deleted INTEGER NOT NULL DEFAULT 0,
      UNIQUE(temin_dosya_id, firma_id),
      CHECK(teklif_durumu IN ('Davet Edildi', 'Teklif Bekleniyor', 'Teklif Verdi', 'Teklif Vermedi', 'Davet Reddedildi', 'Kazandı', 'Elendi')),
      CHECK(teknik_uygunluk IN ('Uygun', 'Uygun Değil', 'Değerlendirilmedi')),
      CHECK(yasaklilik_durumu IN ('Sorgulanmadı', 'Yasaklı Değil', 'Yasaklı', 'Belirsiz')),
      CHECK(kdv_dahil_mi IN (0, 1)),
      CHECK(aktif_mi IN (0, 1)),
      FOREIGN KEY(temin_dosya_id) REFERENCES DATA_TeminDosyasi(id) ON DELETE CASCADE,
      FOREIGN KEY(firma_id) REFERENCES TANIM_Firma(id) ON DELETE RESTRICT,
      FOREIGN KEY(ilgili_kisi_id) REFERENCES TANIM_FirmaKisi(id) ON DELETE SET NULL,
      FOREIGN KEY(yasaklilik_sorgulayan_id) REFERENCES TANIM_Personel(id) ON DELETE SET NULL
    );
  `)

  const insertTeminFirma = db.prepare(`
    INSERT INTO DATA_TeminFirma_v53 (
      id, temin_dosya_id, firma_id, ilgili_kisi_id, unvan, ilgili_kisi, telefon, email,
      teklif_durumu, teklif_toplami_kurus, para_birimi, kur, teklif_toplami_try_kurus,
      kdv_dahil_mi, iskonto_orani, davet_tarihi, davet_yontemi, cevap_tarihi,
      teklif_tarihi, teklif_gecerlilik_tarihi, teklif_belgesi_yolu, teslim_suresi,
      teknik_uygunluk, teknik_uygunluk_notu, siralama, kazanma_nedeni, red_nedeni, notlar,
      yasaklilik_durumu, yasaklilik_sorgu_tarihi, yasaklilik_sorgulayan_id,
      yasaklilik_kaynagi, yasaklilik_belgesi, yasaklilik_belge_gecerlilik,
      aktif_mi, created_at, updated_at, created_by, updated_by, is_active, is_deleted
    ) VALUES (
      ?, ?, ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?,
      ?, ?, ?, ?,
      ?, ?, ?, ?, ?, ?,
      ?, ?, ?,
      ?, ?, ?,
      ?, ?, ?, ?, ?, ?, ?
    )
  `)

  // (temin_dosya_id, firma_id) tekilliği ve dosya başına tek kazanan kuralını gözet
  const seenDosyaFirma = new Set<string>()
  const winnerDosyaIds = new Set<number>()

  // Önce kazananları, sonra teklif verenleri, sonra diğerlerini sırala ki dedup en iyi satırı tutsun
  const sortedTeminFirms = [...oldTeminFirms].sort((a, b) => {
    const aWin = Number(a.kazandi_mi) === 1 || Number(a.kazanan_mi) === 1 || a.teklif_durumu === 'Kazandı' ? 1 : 0
    const bWin = Number(b.kazandi_mi) === 1 || Number(b.kazanan_mi) === 1 || b.teklif_durumu === 'Kazandı' ? 1 : 0
    if (aWin !== bWin) return bWin - aWin
    const aAct = cleanBoolInt(a.aktif_mi, 1)
    const bAct = cleanBoolInt(b.aktif_mi, 1)
    if (aAct !== bAct) return bAct - aAct
    return Number(b.id) - Number(a.id)
  })

  for (const row of sortedTeminFirms) {
    const id = Number(row.id)
    const teminDosyaId = Number(row.temin_dosya_id ?? row.dosya_id ?? 0)
    const firmaId = Number(row.firma_id ?? 0)

    if (!teminDosyaId || !validDosyaIds.has(teminDosyaId)) {
      recordWarning('DATA_TeminFirma', id, 'temin_dosya_id', 'Geçersiz dosya FK satırı atlandı')
      continue
    }
    if (!firmaId || !validFirmaIds.has(firmaId)) {
      recordWarning('DATA_TeminFirma', id, 'firma_id', 'Geçersiz firma FK satırı atlandı')
      continue
    }

    const pairKey = `${teminDosyaId}:${firmaId}`
    if (seenDosyaFirma.has(pairKey)) {
      recordWarning(
        'DATA_TeminFirma',
        id,
        'temin_dosya_id,firma_id',
        'Aynı dosyada mükerrer firma kaydı atlandı'
      )
      continue
    }
    seenDosyaFirma.add(pairKey)

    const aktifMi = cleanBoolInt(row.aktif_mi, 1)

    // Eski flag'lerden tek kaynak teklif_durumu türet
    const isWinner =
      Number(row.kazandi_mi) === 1 ||
      Number(row.kazanan_mi) === 1 ||
      cleanNullStr(row.teklif_durumu) === 'Kazandı'
    const hasOffer =
      Number(row.teklif_verdi_mi) === 1 ||
      (row.teklif_toplami != null && Number(row.teklif_toplami) > 0)
    const rawDurum = cleanNullStr(row.teklif_durumu)

    let teklifDurumu: string
    if (isWinner) {
      if (aktifMi === 1 && winnerDosyaIds.has(teminDosyaId)) {
        teklifDurumu = 'Teklif Verdi'
        recordWarning(
          'DATA_TeminFirma',
          id,
          'teklif_durumu',
          'Aynı dosyada birden fazla kazanan vardı; ikincil kazanan Teklif Verdi yapıldı'
        )
      } else {
        teklifDurumu = 'Kazandı'
        if (aktifMi === 1) winnerDosyaIds.add(teminDosyaId)
      }
    } else if (rawDurum && VALID_TEKLIF_DURUMLARI.has(rawDurum) && rawDurum !== 'Kazandı') {
      teklifDurumu = rawDurum
    } else if (hasOffer) {
      teklifDurumu = 'Teklif Verdi'
    } else {
      teklifDurumu = 'Davet Edildi'
    }

    // Para: teklif_toplami (REAL) -> kuruş (INTEGER)
    let teklifToplamiKurus: number | null = null
    if (row.teklif_toplami_kurus != null && Number.isFinite(Number(row.teklif_toplami_kurus))) {
      teklifToplamiKurus = Math.round(Number(row.teklif_toplami_kurus))
    } else if (row.teklif_toplami != null && Number.isFinite(Number(row.teklif_toplami))) {
      teklifToplamiKurus = Math.round(Number(row.teklif_toplami) * 100)
    }

    const paraBirimi = cleanNullStr(row.para_birimi) || 'TRY'
    const kur =
      row.kur != null && Number.isFinite(Number(row.kur)) && Number(row.kur) > 0
        ? Number(row.kur)
        : 1
    const teklifToplamiTryKurus =
      row.teklif_toplami_try_kurus != null && Number.isFinite(Number(row.teklif_toplami_try_kurus))
        ? Math.round(Number(row.teklif_toplami_try_kurus))
        : teklifToplamiKurus !== null
          ? Math.round(teklifToplamiKurus * kur)
          : null

    const ilgiliKisiId = primaryContactByFirmId.get(firmaId) ?? null
    const unvan = cleanNullStr(row.unvan) || `Firma #${firmaId}`

    insertTeminFirma.run(
      id,
      teminDosyaId,
      firmaId,
      ilgiliKisiId,
      unvan,
      cleanNullStr(row.ilgili_kisi),
      cleanNullStr(row.telefon),
      cleanNullStr(row.email),
      teklifDurumu,
      teklifToplamiKurus,
      paraBirimi,
      kur,
      teklifToplamiTryKurus,
      cleanBoolInt(row.kdv_dahil_mi, 0),
      row.iskonto_orani != null && Number.isFinite(Number(row.iskonto_orani))
        ? Number(row.iskonto_orani)
        : 0,
      cleanNullStr(row.davet_tarihi),
      cleanNullStr(row.davet_yontemi),
      cleanNullStr(row.cevap_tarihi),
      cleanNullStr(row.teklif_tarihi),
      cleanNullStr(row.teklif_gecerlilik_tarihi),
      cleanNullStr(row.teklif_belgesi_yolu),
      cleanNullStr(row.teslim_suresi),
      'Değerlendirilmedi',
      cleanNullStr(row.teknik_uygunluk_notu),
      row.siralama != null ? Number(row.siralama) : null,
      cleanNullStr(row.kazanma_nedeni),
      cleanNullStr(row.red_nedeni),
      cleanNullStr(row.notlar),
      normalizeYasaklilikDurumu(row.yasaklilik_durumu),
      cleanNullStr(row.yasaklilik_sorgu_tarihi),
      null,
      cleanNullStr(row.yasaklilik_kaynagi),
      cleanNullStr(row.yasaklilik_belgesi),
      cleanNullStr(row.yasaklilik_belge_gecerlilik),
      aktifMi,
      row.created_at ?? new Date().toISOString(),
      row.updated_at ?? new Date().toISOString(),
      row.created_by ?? 'system',
      row.updated_by ?? 'system',
      cleanBoolInt(row.is_active, 1),
      cleanBoolInt(row.is_deleted, 0)
    )
  }

  db.exec(`DROP TABLE IF EXISTS DATA_TeminFirma;`)
  db.exec(`ALTER TABLE DATA_TeminFirma_v53 RENAME TO DATA_TeminFirma;`)

  // Uyarıları LOG_MigrationUyari tablosuna yaz
  if (warnings.length > 0) {
    const insertWarn = db.prepare(`
      INSERT INTO LOG_MigrationUyari (migration_version, table_name, row_id, column_name, reason)
      VALUES (53, ?, ?, ?, ?)
    `)
    for (const w of warnings) {
      insertWarn.run(w.tableName, w.rowId, w.columnName, w.reason)
    }
  }

  // 7. İndeksler, trigger'lar ve VIEW_TeminFirma_Uyumluluk
  ensureFirmaSchemaObjects(db)

  return { warnings }
}
