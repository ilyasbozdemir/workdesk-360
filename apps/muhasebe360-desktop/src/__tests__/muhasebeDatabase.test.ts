import { describe, expect, it, beforeEach, afterEach } from 'vitest'
import { MuhasebeDatabase } from '../main/database/muhasebeDatabase'

describe('MuhasebeDatabase (Double-Entry Core)', () => {
  let db: MuhasebeDatabase

  beforeEach(() => {
    db = new MuhasebeDatabase(':memory:')
  })

  afterEach(() => {
    db.close()
  })

  it('seeds both kamu and ozel chart of accounts', () => {
    const kamu = db.listAccounts('kamu')
    const ozel = db.listAccounts('ozel')
    expect(kamu.length).toBeGreaterThan(15)
    expect(ozel.length).toBeGreaterThan(10)
    expect(kamu.some((a) => a.kod === '630.03.02')).toBe(true)
    expect(ozel.some((a) => a.kod === '770.01')).toBe(true)
  })

  it('creates custom sub-account and lists it', () => {
    const created = db.createAccount({
      kod: '630.03.02.01',
      ad: 'Kırtasiye Malzeme Alımları',
      tur: 'gider',
      plan_tipi: 'kamu'
    })
    expect(created.seviye).toBe(4)
    expect(created.ust_kod).toBe('630.03.02')
  })

  it('rejects posting an unbalanced journal entry', () => {
    const draft = db.createDraftEntry({
      tarih: '2026-05-10',
      plan_tipi: 'kamu',
      fis_turu: 'oeb',
      aciklama: 'Dengesiz deneme fişi',
      satirlar: [
        { hesap_kodu: '630.03.02', borc_kurus: 100000, alacak_kurus: 0 },
        { hesap_kodu: '103.02', borc_kurus: 0, alacak_kurus: 90000 }
      ]
    })

    expect(() => db.postEntry(draft.id)).toThrow(/eşit/)
  })

  it('posts a balanced kamu OEB entry and builds accurate trial balance and ledger', () => {
    const draft = db.createDraftEntry({
      tarih: '2026-05-12',
      plan_tipi: 'kamu',
      fis_turu: 'oeb',
      aciklama: 'Büro sarf malzemesi alımı',
      satirlar: [
        { hesap_kodu: '630.03.02', borc_kurus: 4500000, alacak_kurus: 0 },
        { hesap_kodu: '360.01', borc_kurus: 0, alacak_kurus: 42660 },
        { hesap_kodu: '103.02', borc_kurus: 0, alacak_kurus: 4457340 }
      ]
    })

    const posted = db.postEntry(draft.id)
    expect(posted.durum).toBe('kesinlesti')
    expect(posted.yevmiye_no).toBe('2026/YEV-0001')
    expect(() => db.deleteDraftEntry(posted.id)).toThrow(/silinemez/)

    const mizan = db.getTrialBalance('kamu')
    expect(mizan.dengeli_mi).toBe(true)
    expect(mizan.genel_toplam_borc_kurus).toBe(4500000)
    expect(mizan.genel_toplam_alacak_kurus).toBe(4500000)

    const kebir = db.getLedger('kamu', '360.01')
    expect(kebir.hareketler).toHaveLength(1)
    expect(kebir.kapanis_bakiye_kurus).toBe(-42660)
  })

  it('reverses a posted entry via storno and keeps trial balance net zero', () => {
    const draft = db.createDraftEntry({
      tarih: '2026-06-01',
      plan_tipi: 'ozel',
      fis_turu: 'mahsup',
      aciklama: 'Ofis kırtasiye gideri',
      satirlar: [
        { hesap_kodu: '770.01', borc_kurus: 120000, alacak_kurus: 0 },
        { hesap_kodu: '102', borc_kurus: 0, alacak_kurus: 120000 }
      ]
    })
    const posted = db.postEntry(draft.id)
    const storno = db.reverseEntry(posted.id, '2026-06-02')

    expect(storno.storno_ref_id).toBe(posted.id)
    expect(db.getEntryById(posted.id)?.durum).toBe('iptal')

    const mizan = db.getTrialBalance('ozel')
    expect(mizan.dengeli_mi).toBe(true)
    expect(mizan.genel_borc_bakiye_kurus).toBe(0)
    expect(mizan.genel_alacak_bakiye_kurus).toBe(0)
  })

  it('seeds and creates budget items and escrow guarantees reflected in dashboard', () => {
    const initialBudget = db.listBudgetItems(2026)
    expect(initialBudget.length).toBeGreaterThanOrEqual(3)

    db.createBudgetItem({
      yil: 2026,
      kurumsal_kod: '46.01.00.01',
      fonksiyonel_kod: '01.3.9.00',
      finansman_kod: '5',
      ekonomik_kod: '03.2.6.01',
      aciklama: 'Temizlik Malzemesi Alımı',
      baslangic_odenek_kurus: 20000000
    })

    const g = db.createGuarantee({
      tur: 'gecici',
      mektup_no: 'TM-TEST-01',
      dosya_no: '2026/DT-099',
      istekli_unvan: 'Test Firma Ltd.',
      banka_adi: 'VakıfBank',
      tutar_kurus: 500000,
      vade_tarihi: '2027-01-01'
    })
    expect(db.listGuarantees('aktif').some((x) => x.id === g.id)).toBe(true)

    db.updateGuaranteeStatus(g.id, 'iade_edildi')
    expect(db.listGuarantees('iade_edildi').some((x) => x.id === g.id)).toBe(true)

    const dash = db.getDashboardSummary('kamu')
    expect(dash.toplam_odenek_kurus).toBeGreaterThan(20000000)
    expect(dash.toplam_serbest_kurus).toBeGreaterThan(0)
  })
})
