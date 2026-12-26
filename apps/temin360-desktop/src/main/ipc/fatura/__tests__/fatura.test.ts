import { describe, expect, it, afterEach } from 'vitest'
import BetterSqlite3 from 'better-sqlite3'
import {
  buildAndNormalizeFaturaNo,
  deriveFaturaYili,
  normalizeDecimalAmount,
  normalizeFaturaNo,
  padSiraNo
} from '../faturaValidation'
import { FaturaRepository } from '../FaturaRepository'
import {
  faturaNoOlustur,
  hesaplaFatura,
  parseFaturaNoParts
} from '../../../../shared/utils/faturaHesaplama'

function openMemorySqlite(): BetterSqlite3.Database {
  try {
    return new BetterSqlite3(':memory:')
  } catch (err: any) {
    if (!String(err?.message || '').includes('NODE_MODULE_VERSION')) {
      throw err
    }
    // Fallback to Node 22 built-in node:sqlite when native addon targets Electron ABI
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { DatabaseSync } = require('node:sqlite')
    const syncDb = new DatabaseSync(':memory:')
    const adapter: any = {
      exec: (sql: string) => {
        syncDb.exec(sql)
        return adapter
      },
      prepare: (sql: string) => {
        const stmt = syncDb.prepare(sql)
        return {
          all: (...p: any[]) => stmt.all(...p),
          get: (...p: any[]) => stmt.get(...p),
          run: (...p: any[]) => stmt.run(...p)
        }
      },
      transaction: (fn: () => any) => {
        return () => {
          syncDb.exec('BEGIN IMMEDIATE')
          try {
            const res = fn()
            syncDb.exec('COMMIT')
            return res
          } catch (e) {
            syncDb.exec('ROLLBACK')
            throw e
          }
        }
      },
      close: () => {
        syncDb.close()
        return adapter
      }
    }
    return adapter as BetterSqlite3.Database
  }
}

function createFaturaSchema(db: BetterSqlite3.Database): void {
  db.exec(`
    CREATE TABLE faturalar (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      temin_dosya_id INTEGER DEFAULT NULL,
      firma_id INTEGER DEFAULT NULL,
      tedarikci_vkn TEXT NOT NULL,
      tedarikci_vkn_bidx TEXT DEFAULT NULL,
      tedarikci_unvan TEXT DEFAULT NULL,
      fatura_turu TEXT NOT NULL DEFAULT 'E_FATURA',
      seri_kodu TEXT DEFAULT NULL,
      fatura_yili INTEGER NOT NULL,
      sira_no TEXT DEFAULT NULL,
      fatura_no_orijinal TEXT NOT NULL,
      fatura_no_normalize TEXT NOT NULL,
      fatura_tarihi TEXT NOT NULL,
      ara_toplam TEXT NOT NULL DEFAULT '0.00',
      kdv_toplam TEXT NOT NULL DEFAULT '0.00',
      genel_toplam TEXT NOT NULL DEFAULT '0.00',
      aciklama TEXT DEFAULT NULL,
      durum TEXT NOT NULL DEFAULT 'AKTIF',
      iptal_nedeni TEXT DEFAULT NULL,
      iptal_tarihi TEXT DEFAULT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE UNIQUE INDEX idx_faturalar_active_unique
      ON faturalar(tedarikci_vkn, fatura_yili, fatura_no_normalize)
      WHERE durum = 'AKTIF';
    CREATE INDEX idx_faturalar_similar_lookup
      ON faturalar(tedarikci_vkn, fatura_tarihi, genel_toplam)
      WHERE durum = 'AKTIF';
  `)
}

describe('Fatura Modülü (#104)', () => {
  let db: BetterSqlite3.Database | null = null

  afterEach(() => {
    if (db) {
      db.close()
      db = null
    }
  })

  it('seri, fatura tarihinden türetilen yıl ve 9 haneye tamamlanan sıra no ile numara üretir', () => {
    expect(deriveFaturaYili('2025-12-31')).toBe(2025)
    expect(padSiraNo('1')).toBe('000000001')
    expect(padSiraNo('00042')).toBe('000000042')

    const built = buildAndNormalizeFaturaNo({
      faturaTuru: 'E_FATURA',
      seriKodu: 'aca',
      faturaTarihi: '2026-03-15',
      siraNo: '1'
    })
    expect(built.faturaYili).toBe(2026)
    expect(built.siraNo).toBe('000000001')
    expect(built.normalize).toBe('ACA2026000000001')
    expect(built.orijinal).toBe('ACA2026000000001')
  })

  it('e-Fatura normalizasyonunda boşluk/ayraçları temizler ve kâğıt faturada baştaki sıfırları korur', () => {
    expect(normalizeFaturaNo(' aca-2026 / 45 ', 'E_ARSIV')).toBe('ACA2026000000045')
    expect(normalizeFaturaNo('000123', 'KAGIT')).toBe('000123')
    expect(normalizeFaturaNo('ab-000123', 'KAGIT')).toBe('AB000123')
    expect(() => normalizeFaturaNo('INVALID', 'E_FATURA')).toThrow()
  })

  it('tutarları kayıpsız Decimal TEXT string olarak normalize eder', () => {
    expect(normalizeDecimalAmount('1250,5')).toBe('1250.50')
    expect(normalizeDecimalAmount('0.10')).toBe('0.10')
    expect(() => normalizeDecimalAmount('-5')).toThrow()
  })

  it('aynı tedarikçi VKN + yıl + normalize fatura no ile aktif mükerreri sert olarak engeller', () => {
    db = openMemorySqlite()
    createFaturaSchema(db)
    const repo = new FaturaRepository(db)

    const first = repo.create({
      tedarikci_vkn: '1234567890',
      tedarikci_unvan: 'Örnek A.Ş.',
      fatura_turu: 'E_FATURA',
      seri_kodu: 'ACA',
      sira_no: '1',
      fatura_tarihi: '2026-04-10',
      ara_toplam: '1000.00',
      kdv_toplam: '200.00',
      genel_toplam: '1200.00'
    })
    expect(first.success).toBe(true)
    expect(first.fatura?.fatura_no_normalize).toBe('ACA2026000000001')
    expect(first.fatura?.genel_toplam).toBe('1200.00')

    // Aynı numara farklı formatla (ACA-2026-000000001) gelirse yine engellenmeli
    const dup = repo.create({
      tedarikci_vkn: '1234567890',
      fatura_turu: 'E_FATURA',
      fatura_no_orijinal: 'aca-2026-1',
      fatura_tarihi: '2026-05-01',
      genel_toplam: '900.00'
    })
    expect(dup.success).toBe(false)
    expect(dup.code).toBe('DUPLICATE_INVOICE')

    // Veritabanı unique partial index son güvence (yarış durumu simülasyonu)
    expect(() =>
      db!
        .prepare(
          `INSERT INTO faturalar (tedarikci_vkn, fatura_yili, fatura_no_orijinal, fatura_no_normalize, fatura_tarihi)
           VALUES ('1234567890', 2026, 'ACA2026000000001', 'ACA2026000000001', '2026-04-10')`
        )
        .run()
    ).toThrow(/UNIQUE/)
  })

  it('aynı tedarikçi + tarih + tutar fakat farklı numara için yumuşak uyarı verir ve onayla devam eder', () => {
    db = openMemorySqlite()
    createFaturaSchema(db)
    const repo = new FaturaRepository(db)

    repo.create({
      tedarikci_vkn: '9876543210',
      fatura_turu: 'E_FATURA',
      seri_kodu: 'ABC',
      sira_no: '10',
      fatura_tarihi: '2026-06-01',
      genel_toplam: '5000.00'
    })

    const warnRes = repo.create({
      tedarikci_vkn: '9876543210',
      fatura_turu: 'E_FATURA',
      seri_kodu: 'ABC',
      sira_no: '11',
      fatura_tarihi: '2026-06-01',
      genel_toplam: '5000.00'
    })
    expect(warnRes.success).toBe(false)
    expect(warnRes.code).toBe('SIMILAR_INVOICE_WARNING')
    expect(warnRes.similarInvoices).toHaveLength(1)

    const confirmedRes = repo.create({
      tedarikci_vkn: '9876543210',
      fatura_turu: 'E_FATURA',
      seri_kodu: 'ABC',
      sira_no: '11',
      fatura_tarihi: '2026-06-01',
      genel_toplam: '5000.00',
      confirmSimilar: true
    })
    expect(confirmedRes.success).toBe(true)
  })

  it('iptal edilen fatura aktif mükerrer kontrolünü engellemez ve duplicate taraması sessiz silme yapmaz', () => {
    db = openMemorySqlite()
    createFaturaSchema(db)
    const repo = new FaturaRepository(db)

    const created = repo.create({
      tedarikci_vkn: '5555555555',
      fatura_turu: 'KAGIT',
      fatura_no_orijinal: '000777',
      fatura_tarihi: '2026-01-15',
      genel_toplam: '250.00'
    })
    expect(created.success).toBe(true)

    const canceled = repo.cancel(created.fatura!.id, 'Hatalı giriş')
    expect(canceled.success).toBe(true)
    expect(canceled.fatura?.durum).toBe('IPTAL')

    const recreated = repo.create({
      tedarikci_vkn: '5555555555',
      fatura_turu: 'KAGIT',
      fatura_no_orijinal: '000777',
      fatura_tarihi: '2026-01-15',
      genel_toplam: '250.00'
    })
    expect(recreated.success).toBe(true)
    expect(repo.scanDuplicates()).toEqual([])
  })

  it('faturaNoOlustur ve resmi ROUND_HALF_UP hesaplaFatura fonksiyonları doğru çalışır', () => {
    expect(faturaNoOlustur('ACA', 2026, 1)).toBe('ACA2026000000001')
    expect(faturaNoOlustur('ACA', 2026, '001')).toBe('ACA2026000000001')
    expect(parseFaturaNoParts('OZC2026000000044')).toEqual({
      seri: 'OZC',
      yil: '2026',
      sira: '000000044'
    })

    const res = hesaplaFatura([{ miktar: '3', birimFiyat: '10.3333', kdvOrani: 20 }])
    expect(res.matrah.toFixed(2)).toBe('31.00')
    expect(res.kdv.toFixed(2)).toBe('6.20')
    expect(res.genelToplam.toFixed(2)).toBe('37.20')
  })

  it('kabul tutanağındaki faturaları DATA_TeminDosyasi.sablon_tercihleri içinden mükerrer olmadan senkronize eder', () => {
    db = openMemorySqlite()
    createFaturaSchema(db)
    db.exec(`
      CREATE TABLE TANIM_Firma (
        id INTEGER PRIMARY KEY,
        vergi_no TEXT,
        unvan TEXT
      );
      CREATE TABLE DATA_TeminDosyasi (
        id INTEGER PRIMARY KEY,
        firma_id INTEGER,
        sablon_tercihleri TEXT,
        is_deleted INTEGER DEFAULT 0,
        created_at TEXT DEFAULT '2025-10-22'
      );
      CREATE TABLE DATA_TeminFirma (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        temin_dosya_id INTEGER,
        firma_id INTEGER,
        unvan TEXT,
        teklif_durumu TEXT
      );
    `)
    db.prepare(`INSERT INTO TANIM_Firma (id, vergi_no, unvan) VALUES (52, '1231025356', 'Yazılım Donanım A.Ş.')`).run()
    db.prepare(
      `INSERT INTO DATA_TeminFirma (temin_dosya_id, firma_id, unvan, teklif_durumu)
       VALUES (10, 52, 'Yazılım Donanım A.Ş.', 'Kazandı')`
    ).run()
    const prefs = {
      kabulTutanaklari: [
        {
          id: 'tut-1',
          faturaNo: 'EAR2025000000156',
          faturaTarihi: '22.10.2025',
          tutar: 8333
        }
      ],
      faturalar: [
        {
          id: 'fat-1',
          faturaNo: 'EAR2025000000156',
          faturaTarihi: '2025-10-22',
          matrah: 6944.17,
          kdvTutari: 1388.83,
          firmaTutar: 8333,
          kdvOrani: 20
        }
      ]
    }
    db.prepare(
      `INSERT INTO DATA_TeminDosyasi (id, firma_id, sablon_tercihleri) VALUES (10, 52, ?)`
    ).run(JSON.stringify(prefs))

    const repo = new FaturaRepository(db)
    const firstList = repo.list({ temin_dosya_id: 10 })
    expect(firstList).toHaveLength(1)
    expect(firstList[0].fatura_no_orijinal).toBe('EAR2025000000156')
    expect(firstList[0].fatura_no_normalize).toBe('EAR2025000000156')
    expect(firstList[0].fatura_turu).toBe('E_ARSIV')
    expect(firstList[0].fatura_tarihi).toBe('2025-10-22')
    expect(firstList[0].tedarikci_vkn).toBe('1231025356')
    expect(firstList[0].firma_id).toBe(52)
    expect(firstList[0].genel_toplam).toBe('8333.00')

    // İkinci çağrı mükerrer kayıt oluşturmamalı
    const secondList = repo.list({ temin_dosya_id: 10 })
    expect(secondList).toHaveLength(1)
  })

  it('VKN eksik olan firmanın faturasını geçici anahtarla senkronize eder ve VKN girildiğinde günceller', () => {
    db = openMemorySqlite()
    createFaturaSchema(db)
    db.exec(`
      CREATE TABLE TANIM_Firma (
        id INTEGER PRIMARY KEY,
        vergi_no TEXT,
        unvan TEXT
      );
      CREATE TABLE DATA_TeminDosyasi (
        id INTEGER PRIMARY KEY,
        firma_id INTEGER,
        sablon_tercihleri TEXT,
        is_deleted INTEGER DEFAULT 0,
        created_at TEXT DEFAULT '2026-01-10'
      );
      CREATE TABLE DATA_TeminFirma (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        temin_dosya_id INTEGER,
        firma_id INTEGER,
        unvan TEXT,
        teklif_durumu TEXT
      );
    `)
    db.prepare(`INSERT INTO TANIM_Firma (id, vergi_no, unvan) VALUES (85, NULL, 'Teknik Ayar')`).run()
    db.prepare(
      `INSERT INTO DATA_TeminFirma (temin_dosya_id, firma_id, unvan, teklif_durumu)
       VALUES (277, 85, 'Teknik Ayar', 'Kazandı')`
    ).run()
    db.prepare(
      `INSERT INTO DATA_TeminDosyasi (id, firma_id, sablon_tercihleri) VALUES (277, 85, ?)`
    ).run(
      JSON.stringify({
        faturalar: [
          {
            id: 'fat-277',
            faturaNo: 'TEK2026000000001',
            faturaTarihi: '2026-01-10',
            firmaTutar: 1500
          }
        ]
      })
    )

    const repo = new FaturaRepository(db)
    const initial = repo.list({ temin_dosya_id: 277 })
    expect(initial).toHaveLength(1)
    expect(initial[0].tedarikci_vkn).toBe('FIRMA-85')
    expect(initial[0].firma_id).toBe(85)

    // Kullanıcı firma kartına gerçek VKN eklediğinde otomatik yükseltilmeli
    db.prepare(`UPDATE TANIM_Firma SET vergi_no = '1234567890' WHERE id = 85`).run()
    const upgraded = repo.list({ temin_dosya_id: 277 })
    expect(upgraded).toHaveLength(1)
    expect(upgraded[0].tedarikci_vkn).toBe('1234567890')
  })
})
