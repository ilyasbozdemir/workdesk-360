import Database from 'better-sqlite3'
import type {
  ButceTertip,
  CreateButceTertipInput,
  CreateEmanetTeminatInput,
  CreateHesapInput,
  CreateYevmiyeFisInput,
  DashboardSummary,
  EmanetTeminat,
  FisDurumu,
  FisTuru,
  HesapPlaniItem,
  KebirHareket,
  KebirSummary,
  MizanRow,
  MizanSummary,
  PlanTipi,
  TeminatDurumu,
  YevmiyeFis,
  YevmiyeSatir
} from '../../shared/types'
import { ALL_HESAP_PLANI_SEED } from './seedChartOfAccounts'

export class MuhasebeDatabase {
  private db: Database.Database

  constructor(dbPath: string = ':memory:') {
    this.db = new Database(dbPath)
    this.db.pragma('journal_mode = WAL')
    this.db.pragma('foreign_keys = ON')
    this.initialize()
  }

  private initialize(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS TANIM_HesapPlani (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        kod TEXT NOT NULL,
        ad TEXT NOT NULL,
        ust_kod TEXT,
        seviye INTEGER NOT NULL DEFAULT 1,
        tur TEXT NOT NULL,
        plan_tipi TEXT NOT NULL CHECK (plan_tipi IN ('kamu', 'ozel')),
        alt_hesap_mi INTEGER NOT NULL DEFAULT 1,
        aktif INTEGER NOT NULL DEFAULT 1,
        aciklama TEXT,
        UNIQUE(plan_tipi, kod)
      );

      CREATE INDEX IF NOT EXISTS idx_hesap_plan_tipi_kod
        ON TANIM_HesapPlani(plan_tipi, kod);

      CREATE TABLE IF NOT EXISTS DATA_YevmiyeFis (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        yevmiye_no TEXT,
        tarih TEXT NOT NULL,
        donem_yil INTEGER NOT NULL,
        plan_tipi TEXT NOT NULL CHECK (plan_tipi IN ('kamu', 'ozel')),
        fis_turu TEXT NOT NULL,
        durum TEXT NOT NULL DEFAULT 'taslak' CHECK (durum IN ('taslak', 'kesinlesti', 'iptal')),
        aciklama TEXT NOT NULL,
        toplam_borc_kurus INTEGER NOT NULL DEFAULT 0,
        toplam_alacak_kurus INTEGER NOT NULL DEFAULT 0,
        storno_ref_id INTEGER REFERENCES DATA_YevmiyeFis(id),
        kaynak_app TEXT,
        kaynak_ref_id TEXT,
        olusturma_zamani TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
        kesinlesme_zamani TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_yevmiye_fis_plan_tarih
        ON DATA_YevmiyeFis(plan_tipi, tarih);

      CREATE TABLE IF NOT EXISTS DATA_YevmiyeSatir (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        fis_id INTEGER NOT NULL REFERENCES DATA_YevmiyeFis(id) ON DELETE CASCADE,
        sira_no INTEGER NOT NULL,
        hesap_kodu TEXT NOT NULL,
        borc_kurus INTEGER NOT NULL DEFAULT 0 CHECK (borc_kurus >= 0),
        alacak_kurus INTEGER NOT NULL DEFAULT 0 CHECK (alacak_kurus >= 0),
        tertip_kodu TEXT,
        aciklama TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_yevmiye_satir_fis
        ON DATA_YevmiyeSatir(fis_id);

      CREATE INDEX IF NOT EXISTS idx_yevmiye_satir_hesap
        ON DATA_YevmiyeSatir(hesap_kodu);

      CREATE TABLE IF NOT EXISTS TANIM_ButceTertip (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        yil INTEGER NOT NULL,
        kurumsal_kod TEXT NOT NULL,
        fonksiyonel_kod TEXT NOT NULL,
        finansman_kod TEXT NOT NULL,
        ekonomik_kod TEXT NOT NULL,
        aciklama TEXT NOT NULL,
        baslangic_odenek_kurus INTEGER NOT NULL DEFAULT 0,
        harcanan_kurus INTEGER NOT NULL DEFAULT 0,
        bloke_kurus INTEGER NOT NULL DEFAULT 0,
        aktif INTEGER NOT NULL DEFAULT 1
      );

      CREATE TABLE IF NOT EXISTS DATA_EmanetTeminat (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        tur TEXT NOT NULL,
        mektup_no TEXT NOT NULL,
        dosya_no TEXT NOT NULL,
        istekli_unvan TEXT NOT NULL,
        banka_adi TEXT NOT NULL,
        tutar_kurus INTEGER NOT NULL DEFAULT 0,
        vade_tarihi TEXT NOT NULL,
        durum TEXT NOT NULL DEFAULT 'aktif',
        aciklama TEXT
      );
    `)

    this.seedIfEmpty()
  }

  private seedIfEmpty(): void {
    const countRow = this.db
      .prepare('SELECT COUNT(*) as cnt FROM TANIM_HesapPlani')
      .get() as { cnt: number }

    if (countRow.cnt === 0) {
      const insert = this.db.prepare(`
        INSERT OR IGNORE INTO TANIM_HesapPlani
          (kod, ad, ust_kod, seviye, tur, plan_tipi, alt_hesap_mi, aktif, aciklama)
        VALUES
          (@kod, @ad, @ust_kod, @seviye, @tur, @plan_tipi, @alt_hesap_mi, 1, @aciklama)
      `)

      const tx = this.db.transaction(() => {
        for (const h of ALL_HESAP_PLANI_SEED) {
          insert.run({
            ...h,
            aciklama: h.aciklama ?? null
          })
        }
      })
      tx()
    }

    const tertipCount = this.db
      .prepare('SELECT COUNT(*) as cnt FROM TANIM_ButceTertip')
      .get() as { cnt: number }
    if (tertipCount.cnt === 0) {
      const insertTertip = this.db.prepare(`
        INSERT INTO TANIM_ButceTertip
          (yil, kurumsal_kod, fonksiyonel_kod, finansman_kod, ekonomik_kod, aciklama, baslangic_odenek_kurus, harcanan_kurus, bloke_kurus)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      insertTertip.run(
        2026,
        '46.01.00.01',
        '01.3.9.00',
        '5',
        '03.2.1.01',
        'Kırtasiye ve Büro Malzemesi Alımları',
        45000000,
        12500000,
        4500000
      )
      insertTertip.run(
        2026,
        '46.01.00.01',
        '01.3.9.00',
        '5',
        '03.5.2.01',
        'Hizmet Binası Bakım ve Onarım Giderleri',
        120000000,
        34000000,
        18000000
      )
      insertTertip.run(
        2026,
        '46.01.00.01',
        '01.3.9.00',
        '5',
        '03.7.2.01',
        'Bilgisayar ve Donanım Alımları',
        85000000,
        21500000,
        9000000
      )
    }

    const teminatCount = this.db
      .prepare('SELECT COUNT(*) as cnt FROM DATA_EmanetTeminat')
      .get() as { cnt: number }
    if (teminatCount.cnt === 0) {
      const insertTeminat = this.db.prepare(`
        INSERT INTO DATA_EmanetTeminat
          (tur, mektup_no, dosya_no, istekli_unvan, banka_adi, tutar_kurus, vade_tarihi, durum, aciklama)
        VALUES (?, ?, ?, ?, ?, ?, ?, 'aktif', ?)
      `)
      insertTeminat.run(
        'kesin',
        'TM-2026-00412',
        '2026/DT-018',
        'Anadolu Teknik Malzeme A.Ş.',
        'Ziraat Bankası',
        4500000,
        '2027-06-30',
        '%6 Kesin teminat mektubu'
      )
      insertTeminat.run(
        'emanet',
        '333-EM-088',
        '2026/DT-024',
        'Yıldız Bilişim Ltd. Şti.',
        'Halkbank',
        1850000,
        '2026-12-31',
        '333 Emanet hesabında bekleyen güvence bedeli'
      )
    }
  }

  // ==================== HESAP PLANI ====================

  listAccounts(planTipi: PlanTipi, search?: string): HesapPlaniItem[] {
    if (search && search.trim()) {
      const q = `%${search.trim()}%`
      return this.db
        .prepare(
          `SELECT * FROM TANIM_HesapPlani
           WHERE plan_tipi = ? AND aktif = 1 AND (kod LIKE ? OR ad LIKE ?)
           ORDER BY kod ASC`
        )
        .all(planTipi, q, q) as HesapPlaniItem[]
    }

    return this.db
      .prepare(
        `SELECT * FROM TANIM_HesapPlani
         WHERE plan_tipi = ? AND aktif = 1
         ORDER BY kod ASC`
      )
      .all(planTipi) as HesapPlaniItem[]
  }

  createAccount(input: CreateHesapInput): HesapPlaniItem {
    const kod = input.kod.trim()
    const ad = input.ad.trim()
    if (!kod || !ad) {
      throw new Error('Hesap kodu ve hesap adı zorunludur.')
    }

    const seviye = kod.split('.').filter(Boolean).length
    const ustKod =
      input.ust_kod !== undefined
        ? input.ust_kod
        : seviye > 1
          ? kod.split('.').slice(0, -1).join('.')
          : null

    const info = this.db
      .prepare(
        `INSERT INTO TANIM_HesapPlani (kod, ad, ust_kod, seviye, tur, plan_tipi, alt_hesap_mi, aktif, aciklama)
         VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)`
      )
      .run(
        kod,
        ad,
        ustKod || null,
        seviye,
        input.tur,
        input.plan_tipi,
        input.alt_hesap_mi === false ? 0 : 1,
        input.aciklama ?? null
      )

    return this.db
      .prepare('SELECT * FROM TANIM_HesapPlani WHERE id = ?')
      .get(info.lastInsertRowid) as HesapPlaniItem
  }

  // ==================== YEVMİYE FİŞLERİ ====================

  private validateLines(
    planTipi: PlanTipi,
    satirlar: CreateYevmiyeFisInput['satirlar']
  ): { toplamBorc: number; toplamAlacak: number } {
    if (!satirlar || satirlar.length < 2) {
      throw new Error('Çift kayıtlı fiş en az 2 satır içermelidir.')
    }

    const findAccount = this.db.prepare(
      'SELECT kod FROM TANIM_HesapPlani WHERE plan_tipi = ? AND kod = ? AND aktif = 1'
    )

    let toplamBorc = 0
    let toplamAlacak = 0

    for (let i = 0; i < satirlar.length; i++) {
      const s = satirlar[i]
      const borc = Math.round(s.borc_kurus || 0)
      const alacak = Math.round(s.alacak_kurus || 0)

      if (borc < 0 || alacak < 0) {
        throw new Error(`${i + 1}. satırda negatif tutar kullanılamaz.`)
      }
      if ((borc === 0 && alacak === 0) || (borc > 0 && alacak > 0)) {
        throw new Error(`${i + 1}. satırda yalnızca Borç veya yalnızca Alacak girilmelidir.`)
      }

      const acc = findAccount.get(planTipi, s.hesap_kodu.trim())
      if (!acc) {
        throw new Error(`Hesap planında '${s.hesap_kodu}' kodu bulunamadı (${planTipi}).`)
      }

      toplamBorc += borc
      toplamAlacak += alacak
    }

    return { toplamBorc, toplamAlacak }
  }

  private nextYevmiyeNo(planTipi: PlanTipi, donemYil: number): string {
    const row = this.db
      .prepare(
        `SELECT COUNT(*) as cnt FROM DATA_YevmiyeFis
         WHERE plan_tipi = ? AND donem_yil = ? AND yevmiye_no IS NOT NULL`
      )
      .get(planTipi, donemYil) as { cnt: number }
    const seq = String(row.cnt + 1).padStart(4, '0')
    return `${donemYil}/YEV-${seq}`
  }

  createDraftEntry(input: CreateYevmiyeFisInput): YevmiyeFis {
    if (!input.aciklama || !input.aciklama.trim()) {
      throw new Error('Fiş açıklaması zorunludur.')
    }
    const donemYil = Number(input.tarih.slice(0, 4))
    if (!Number.isInteger(donemYil) || donemYil < 2000 || donemYil > 2100) {
      throw new Error('Geçerli bir fiş tarihi girilmelidir (YYYY-AA-GG).')
    }

    const { toplamBorc, toplamAlacak } = this.validateLines(input.plan_tipi, input.satirlar)

    const insertFis = this.db.prepare(`
      INSERT INTO DATA_YevmiyeFis
        (yevmiye_no, tarih, donem_yil, plan_tipi, fis_turu, durum, aciklama,
         toplam_borc_kurus, toplam_alacak_kurus, kaynak_app, kaynak_ref_id)
      VALUES (NULL, ?, ?, ?, ?, 'taslak', ?, ?, ?, ?, ?)
    `)

    const insertSatir = this.db.prepare(`
      INSERT INTO DATA_YevmiyeSatir
        (fis_id, sira_no, hesap_kodu, borc_kurus, alacak_kurus, tertip_kodu, aciklama)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `)

    let fisId = 0
    const tx = this.db.transaction(() => {
      const info = insertFis.run(
        input.tarih,
        donemYil,
        input.plan_tipi,
        input.fis_turu,
        input.aciklama.trim(),
        toplamBorc,
        toplamAlacak,
        input.kaynak_app ?? null,
        input.kaynak_ref_id ?? null
      )
      fisId = Number(info.lastInsertRowid)

      input.satirlar.forEach((s, idx) => {
        insertSatir.run(
          fisId,
          idx + 1,
          s.hesap_kodu.trim(),
          Math.round(s.borc_kurus || 0),
          Math.round(s.alacak_kurus || 0),
          s.tertip_kodu ?? null,
          s.aciklama ?? null
        )
      })
    })
    tx()

    return this.getEntryById(fisId)!
  }

  postEntry(fisId: number): YevmiyeFis {
    const fis = this.getEntryById(fisId)
    if (!fis) throw new Error('Fiş bulunamadı.')
    if (fis.durum !== 'taslak') {
      throw new Error('Yalnızca taslak durumundaki fişler kesinleştirilebilir.')
    }
    if (fis.toplam_borc_kurus <= 0 || fis.toplam_borc_kurus !== fis.toplam_alacak_kurus) {
      throw new Error(
        'Çift kayıt kuralı ihlali: Toplam Borç ile Toplam Alacak eşit olmadan fiş kesinleştirilemez.'
      )
    }

    const yevmiyeNo = this.nextYevmiyeNo(fis.plan_tipi, fis.donem_yil)
    this.db
      .prepare(
        `UPDATE DATA_YevmiyeFis
         SET durum = 'kesinlesti', yevmiye_no = ?, kesinlesme_zamani = datetime('now', 'localtime')
         WHERE id = ?`
      )
      .run(yevmiyeNo, fisId)

    return this.getEntryById(fisId)!
  }

  reverseEntry(fisId: number, tarih?: string): YevmiyeFis {
    const fis = this.getEntryById(fisId)
    if (!fis) throw new Error('İptal edilecek fiş bulunamadı.')
    if (fis.durum !== 'kesinlesti') {
      throw new Error('Yalnızca kesinleşmiş fişler storno (ters kayıt) ile iptal edilebilir.')
    }
    if (!fis.satirlar || fis.satirlar.length === 0) {
      throw new Error('Fiş satırları bulunamadı.')
    }

    const stornoTarih = tarih || fis.tarih
    const stornoYil = Number(stornoTarih.slice(0, 4))

    let stornoId = 0
    const tx = this.db.transaction(() => {
      const yevmiyeNo = this.nextYevmiyeNo(fis.plan_tipi, stornoYil)
      const info = this.db
        .prepare(
          `INSERT INTO DATA_YevmiyeFis
            (yevmiye_no, tarih, donem_yil, plan_tipi, fis_turu, durum, aciklama,
             toplam_borc_kurus, toplam_alacak_kurus, storno_ref_id, kesinlesme_zamani)
           VALUES (?, ?, ?, ?, ?, 'kesinlesti', ?, ?, ?, ?, datetime('now', 'localtime'))`
        )
        .run(
          yevmiyeNo,
          stornoTarih,
          stornoYil,
          fis.plan_tipi,
          fis.fis_turu,
          `STORNO (${fis.yevmiye_no ?? fis.id}): ${fis.aciklama}`,
          fis.toplam_alacak_kurus,
          fis.toplam_borc_kurus,
          fis.id
        )
      stornoId = Number(info.lastInsertRowid)

      const insertSatir = this.db.prepare(`
        INSERT INTO DATA_YevmiyeSatir
          (fis_id, sira_no, hesap_kodu, borc_kurus, alacak_kurus, tertip_kodu, aciklama)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `)

      fis.satirlar!.forEach((s, idx) => {
        insertSatir.run(
          stornoId,
          idx + 1,
          s.hesap_kodu,
          s.alacak_kurus,
          s.borc_kurus,
          s.tertip_kodu,
          `Storno: ${s.aciklama ?? ''}`.trim()
        )
      })

      this.db
        .prepare(`UPDATE DATA_YevmiyeFis SET durum = 'iptal' WHERE id = ?`)
        .run(fis.id)
    })
    tx()

    return this.getEntryById(stornoId)!
  }

  deleteDraftEntry(fisId: number): void {
    const fis = this.getEntryById(fisId)
    if (!fis) throw new Error('Fiş bulunamadı.')
    if (fis.durum !== 'taslak') {
      throw new Error('Kesinleşmiş veya iptal edilmiş fişler silinemez; storno kullanın.')
    }
    this.db.prepare('DELETE FROM DATA_YevmiyeFis WHERE id = ?').run(fisId)
  }

  getEntryById(fisId: number): YevmiyeFis | null {
    const fis = this.db
      .prepare('SELECT * FROM DATA_YevmiyeFis WHERE id = ?')
      .get(fisId) as YevmiyeFis | undefined
    if (!fis) return null

    const satirlar = this.db
      .prepare(
        `SELECT s.*, h.ad as hesap_adi
         FROM DATA_YevmiyeSatir s
         LEFT JOIN TANIM_HesapPlani h
           ON h.kod = s.hesap_kodu AND h.plan_tipi = ?
         WHERE s.fis_id = ?
         ORDER BY s.sira_no ASC`
      )
      .all(fis.plan_tipi, fis.id) as YevmiyeSatir[]

    return { ...fis, satirlar }
  }

  listEntries(
    planTipi: PlanTipi,
    durum?: FisDurumu | 'all',
    fisTuru?: FisTuru | 'all'
  ): YevmiyeFis[] {
    let sql = 'SELECT * FROM DATA_YevmiyeFis WHERE plan_tipi = ?'
    const params: unknown[] = [planTipi]

    if (durum && durum !== 'all') {
      sql += ' AND durum = ?'
      params.push(durum)
    }
    if (fisTuru && fisTuru !== 'all') {
      sql += ' AND fis_turu = ?'
      params.push(fisTuru)
    }

    sql += ' ORDER BY tarih DESC, id DESC'

    const list = this.db.prepare(sql).all(...params) as YevmiyeFis[]
    const getLines = this.db.prepare(
      `SELECT s.*, h.ad as hesap_adi
       FROM DATA_YevmiyeSatir s
       LEFT JOIN TANIM_HesapPlani h
         ON h.kod = s.hesap_kodu AND h.plan_tipi = ?
       WHERE s.fis_id = ?
       ORDER BY s.sira_no ASC`
    )

    return list.map((f) => ({
      ...f,
      satirlar: getLines.all(planTipi, f.id) as YevmiyeSatir[]
    }))
  }

  // ==================== RAPORLAR (MİZAN & DEFTER-İ KEBİR) ====================

  getTrialBalance(
    planTipi: PlanTipi,
    baslangicTarihi?: string | null,
    bitisTarihi?: string | null
  ): MizanSummary {
    const conditions = ['f.plan_tipi = ?', "f.durum IN ('kesinlesti', 'iptal')"]
    const params: unknown[] = [planTipi]

    if (baslangicTarihi) {
      conditions.push('f.tarih >= ?')
      params.push(baslangicTarihi)
    }
    if (bitisTarihi) {
      conditions.push('f.tarih <= ?')
      params.push(bitisTarihi)
    }

    const raw = this.db
      .prepare(
        `SELECT
           s.hesap_kodu,
           COALESCE(h.ad, s.hesap_kodu) as hesap_adi,
           COALESCE(h.tur, 'aktif') as tur,
           SUM(s.borc_kurus) as toplam_borc_kurus,
           SUM(s.alacak_kurus) as toplam_alacak_kurus
         FROM DATA_YevmiyeSatir s
         INNER JOIN DATA_YevmiyeFis f ON f.id = s.fis_id
         LEFT JOIN TANIM_HesapPlani h ON h.kod = s.hesap_kodu AND h.plan_tipi = f.plan_tipi
         WHERE ${conditions.join(' AND ')}
         GROUP BY s.hesap_kodu, h.ad, h.tur
         ORDER BY s.hesap_kodu ASC`
      )
      .all(...params) as Array<{
      hesap_kodu: string
      hesap_adi: string
      tur: MizanRow['tur']
      toplam_borc_kurus: number
      toplam_alacak_kurus: number
    }>

    let genelBorc = 0
    let genelAlacak = 0
    let genelBorcBakiye = 0
    let genelAlacakBakiye = 0

    const rows: MizanRow[] = raw.map((r) => {
      const diff = (r.toplam_borc_kurus || 0) - (r.toplam_alacak_kurus || 0)
      const borcBakiye = diff > 0 ? diff : 0
      const alacakBakiye = diff < 0 ? Math.abs(diff) : 0
      genelBorc += r.toplam_borc_kurus || 0
      genelAlacak += r.toplam_alacak_kurus || 0
      genelBorcBakiye += borcBakiye
      genelAlacakBakiye += alacakBakiye

      return {
        hesap_kodu: r.hesap_kodu,
        hesap_adi: r.hesap_adi,
        tur: r.tur,
        toplam_borc_kurus: r.toplam_borc_kurus || 0,
        toplam_alacak_kurus: r.toplam_alacak_kurus || 0,
        borc_bakiye_kurus: borcBakiye,
        alacak_bakiye_kurus: alacakBakiye
      }
    })

    return {
      plan_tipi: planTipi,
      baslangic_tarihi: baslangicTarihi ?? null,
      bitis_tarihi: bitisTarihi ?? null,
      rows,
      genel_toplam_borc_kurus: genelBorc,
      genel_toplam_alacak_kurus: genelAlacak,
      genel_borc_bakiye_kurus: genelBorcBakiye,
      genel_alacak_bakiye_kurus: genelAlacakBakiye,
      dengeli_mi: genelBorc === genelAlacak && genelBorcBakiye === genelAlacakBakiye
    }
  }

  getLedger(planTipi: PlanTipi, hesapKodu: string): KebirSummary {
    const hesap =
      (this.db
        .prepare('SELECT * FROM TANIM_HesapPlani WHERE plan_tipi = ? AND kod = ?')
        .get(planTipi, hesapKodu) as HesapPlaniItem | undefined) ?? null

    const raw = this.db
      .prepare(
        `SELECT
           s.id as satir_id,
           f.id as fis_id,
           f.yevmiye_no,
           f.tarih,
           f.fis_turu,
           f.aciklama as fis_aciklama,
           s.aciklama as satir_aciklama,
           s.tertip_kodu,
           s.borc_kurus,
           s.alacak_kurus
         FROM DATA_YevmiyeSatir s
         INNER JOIN DATA_YevmiyeFis f ON f.id = s.fis_id
         WHERE f.plan_tipi = ? AND s.hesap_kodu = ? AND f.durum IN ('kesinlesti', 'iptal')
         ORDER BY f.tarih ASC, f.id ASC, s.sira_no ASC`
      )
      .all(planTipi, hesapKodu) as Array<Omit<KebirHareket, 'yuruyen_bakiye_kurus'>>

    let running = 0
    let toplamBorc = 0
    let toplamAlacak = 0

    const hareketler: KebirHareket[] = raw.map((r) => {
      toplamBorc += r.borc_kurus
      toplamAlacak += r.alacak_kurus
      running += r.borc_kurus - r.alacak_kurus
      return { ...r, yuruyen_bakiye_kurus: running }
    })

    return {
      hesap,
      hareketler,
      toplam_borc_kurus: toplamBorc,
      toplam_alacak_kurus: toplamAlacak,
      kapanis_bakiye_kurus: running
    }
  }

  // ==================== BÜTÇE TERTİP & ÖDENEK ====================

  listBudgetItems(yil?: number): ButceTertip[] {
    if (yil) {
      return this.db
        .prepare(
          'SELECT * FROM TANIM_ButceTertip WHERE aktif = 1 AND yil = ? ORDER BY ekonomik_kod ASC'
        )
        .all(yil) as ButceTertip[]
    }
    return this.db
      .prepare('SELECT * FROM TANIM_ButceTertip WHERE aktif = 1 ORDER BY yil DESC, ekonomik_kod ASC')
      .all() as ButceTertip[]
  }

  createBudgetItem(input: CreateButceTertipInput): ButceTertip {
    const info = this.db
      .prepare(
        `INSERT INTO TANIM_ButceTertip
          (yil, kurumsal_kod, fonksiyonel_kod, finansman_kod, ekonomik_kod, aciklama, baslangic_odenek_kurus, harcanan_kurus, bloke_kurus, aktif)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
      )
      .run(
        input.yil,
        input.kurumsal_kod.trim(),
        input.fonksiyonel_kod.trim(),
        input.finansman_kod.trim(),
        input.ekonomik_kod.trim(),
        input.aciklama.trim(),
        Math.round(input.baslangic_odenek_kurus || 0),
        Math.round(input.harcanan_kurus || 0),
        Math.round(input.bloke_kurus || 0)
      )
    return this.db
      .prepare('SELECT * FROM TANIM_ButceTertip WHERE id = ?')
      .get(info.lastInsertRowid) as ButceTertip
  }

  // ==================== EMANET & TEMİNAT ====================

  listGuarantees(durum?: TeminatDurumu | 'all'): EmanetTeminat[] {
    if (durum && durum !== 'all') {
      return this.db
        .prepare('SELECT * FROM DATA_EmanetTeminat WHERE durum = ? ORDER BY id DESC')
        .all(durum) as EmanetTeminat[]
    }
    return this.db
      .prepare('SELECT * FROM DATA_EmanetTeminat ORDER BY id DESC')
      .all() as EmanetTeminat[]
  }

  createGuarantee(input: CreateEmanetTeminatInput): EmanetTeminat {
    const info = this.db
      .prepare(
        `INSERT INTO DATA_EmanetTeminat
          (tur, mektup_no, dosya_no, istekli_unvan, banka_adi, tutar_kurus, vade_tarihi, durum, aciklama)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'aktif', ?)`
      )
      .run(
        input.tur,
        input.mektup_no.trim(),
        input.dosya_no.trim(),
        input.istekli_unvan.trim(),
        input.banka_adi.trim(),
        Math.round(input.tutar_kurus || 0),
        input.vade_tarihi,
        input.aciklama ?? null
      )
    return this.db
      .prepare('SELECT * FROM DATA_EmanetTeminat WHERE id = ?')
      .get(info.lastInsertRowid) as EmanetTeminat
  }

  updateGuaranteeStatus(id: number, durum: TeminatDurumu): EmanetTeminat {
    this.db.prepare('UPDATE DATA_EmanetTeminat SET durum = ? WHERE id = ?').run(durum, id)
    return this.db
      .prepare('SELECT * FROM DATA_EmanetTeminat WHERE id = ?')
      .get(id) as EmanetTeminat
  }

  getDashboardSummary(planTipi: PlanTipi): DashboardSummary {
    const hesapRow = this.db
      .prepare('SELECT COUNT(*) as cnt FROM TANIM_HesapPlani WHERE plan_tipi = ? AND aktif = 1')
      .get(planTipi) as { cnt: number }

    const counts = this.db
      .prepare(
        `SELECT
           COUNT(*) as toplam_fis,
           SUM(CASE WHEN durum = 'taslak' THEN 1 ELSE 0 END) as taslak_fis,
           SUM(CASE WHEN durum = 'kesinlesti' THEN 1 ELSE 0 END) as kesinlesen_fis,
           SUM(CASE WHEN durum = 'iptal' THEN 1 ELSE 0 END) as iptal_fis,
           SUM(CASE WHEN durum IN ('kesinlesti', 'iptal') THEN toplam_borc_kurus ELSE 0 END) as toplam_borc,
           SUM(CASE WHEN durum IN ('kesinlesti', 'iptal') THEN toplam_alacak_kurus ELSE 0 END) as toplam_alacak
         FROM DATA_YevmiyeFis
         WHERE plan_tipi = ?`
      )
      .get(planTipi) as {
      toplam_fis: number
      taslak_fis: number | null
      kesinlesen_fis: number | null
      iptal_fis: number | null
      toplam_borc: number | null
      toplam_alacak: number | null
    }

    const budgetTotals = this.db
      .prepare(
        `SELECT
           COALESCE(SUM(baslangic_odenek_kurus), 0) as toplam_odenek,
           COALESCE(SUM(harcanan_kurus), 0) as toplam_harcanan,
           COALESCE(SUM(bloke_kurus), 0) as toplam_bloke
         FROM TANIM_ButceTertip
         WHERE aktif = 1`
      )
      .get() as { toplam_odenek: number; toplam_harcanan: number; toplam_bloke: number }

    const teminatTotals = this.db
      .prepare(
        `SELECT COALESCE(SUM(tutar_kurus), 0) as toplam_teminat
         FROM DATA_EmanetTeminat
         WHERE durum = 'aktif'`
      )
      .get() as { toplam_teminat: number }

    const toplamBorc = counts.toplam_borc ?? 0
    const toplamAlacak = counts.toplam_alacak ?? 0
    const toplamOdenek = budgetTotals.toplam_odenek ?? 0
    const toplamHarcanan = budgetTotals.toplam_harcanan ?? 0
    const toplamBloke = budgetTotals.toplam_bloke ?? 0
    const sonFisler = this.listEntries(planTipi, 'all').slice(0, 6)

    return {
      plan_tipi: planTipi,
      hesap_sayisi: hesapRow.cnt,
      toplam_fis: counts.toplam_fis ?? 0,
      taslak_fis: counts.taslak_fis ?? 0,
      kesinlesen_fis: counts.kesinlesen_fis ?? 0,
      iptal_fis: counts.iptal_fis ?? 0,
      toplam_borc_kurus: toplamBorc,
      toplam_alacak_kurus: toplamAlacak,
      dengeli_mi: toplamBorc === toplamAlacak,
      toplam_odenek_kurus: toplamOdenek,
      toplam_harcanan_kurus: toplamHarcanan,
      toplam_bloke_kurus: toplamBloke,
      toplam_serbest_kurus: Math.max(0, toplamOdenek - toplamHarcanan - toplamBloke),
      toplam_teminat_kurus: teminatTotals.toplam_teminat ?? 0,
      son_fisler: sonFisler
    }
  }

  close(): void {
    this.db.close()
  }
}
