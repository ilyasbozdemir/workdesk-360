import { describe, expect, it } from 'vitest'
import {
  normalizeInvoiceNo,
  parseSablonTercihleri,
  reconcileDeleteTutanaklar,
  reconcileSaveInvoiceFromMali,
  reconcileSaveTutanak
} from '../hooks/tutanakInvoiceSync'
import type { KabulTutanakItem } from '../components/types'

describe('tutanakInvoiceSync (Issue #143)', () => {
  it('normalizes invoice numbers with trim and lowercase', () => {
    expect(normalizeInvoiceNo('  FAT-100  ')).toBe('fat-100')
    expect(normalizeInvoiceNo('')).toBe('')
    expect(normalizeInvoiceNo(undefined)).toBe('')
  })

  it('fails closed when SELECT fails or sablon_tercihleri is corrupt JSON', () => {
    expect(parseSablonTercihleri({ success: false, error: 'DB locked' }).ok).toBe(false)
    expect(
      parseSablonTercihleri({ success: true, data: [{ sablon_tercihleri: '{broken' }] }).ok
    ).toBe(false)
    expect(
      parseSablonTercihleri({ success: true, data: [{ sablon_tercihleri: '[1,2,3]' }] }).ok
    ).toBe(false)

    const valid = parseSablonTercihleri({
      success: true,
      data: [{ sablon_tercihleri: JSON.stringify({ tema: 'koyu', baskaAlan: 42 }) }]
    })
    expect(valid).toEqual({ ok: true, data: { tema: 'koyu', baskaAlan: 42 } })
  })

  it('creates invoice linked with tutanakId and tutanakNo on new tutanak save', () => {
    const t1: KabulTutanakItem = {
      id: 'tut-1',
      tutanakNo: 'KT-2026-01',
      tutanakTarihi: '2026-12-01',
      faturaNo: 'F-100',
      faturaTarihi: '2026-12-02',
      durum: 'kabul',
      tutar: 1200
    }

    const res = reconcileSaveTutanak({
      existingPrefs: { baskaTercih: true },
      prevTutanaklar: [],
      tutanakItem: t1,
      dosyaKdvDahil: true,
      now: () => 1700000000000
    })

    expect(res.nextPrefs.baskaTercih).toBe(true)
    expect(res.nextFaturalar).toHaveLength(1)
    expect(res.nextFaturalar[0].faturaNo).toBe('F-100')
    expect(res.nextFaturalar[0].tutanakId).toBe('tut-1')
    expect(res.nextFaturalar[0].tutanakNo).toBe('KT-2026-01')
    expect(res.nextTutanaklar[0].faturaId).toBe(res.nextFaturalar[0].id)
    expect(res.faturaNo).toBe('F-100')
  })

  it('clears orphaned kabul_tutanagi invoice and top-level summary when faturaNo is emptied', () => {
    const t1: KabulTutanakItem = {
      id: 'tut-1',
      tutanakNo: 'KT-2026-01',
      tutanakTarihi: '2026-12-01',
      faturaNo: 'F-100',
      faturaTarihi: '2026-12-02',
      durum: 'kabul',
      tutar: 1200
    }

    const created = reconcileSaveTutanak({
      existingPrefs: {},
      prevTutanaklar: [],
      tutanakItem: t1,
      dosyaKdvDahil: true,
      now: () => 1700000000001
    })

    const cleared = reconcileSaveTutanak({
      existingPrefs: created.nextPrefs,
      prevTutanaklar: created.nextTutanaklar,
      tutanakItem: { ...created.nextTutanaklar[0], faturaNo: '   ', faturaTarihi: '' },
      dosyaKdvDahil: true
    })

    expect(cleared.nextFaturalar).toHaveLength(0)
    expect(cleared.nextTutanaklar[0].faturaNo).toBeUndefined()
    expect(cleared.nextTutanaklar[0].faturaId).toBeUndefined()
    expect(cleared.nextPrefs.faturaNo).toBeUndefined()
    expect(cleared.faturaNo).toBe('')
  })

  it('updates owned invoice in place when faturaNo changes (no orphan duplicate)', () => {
    const t1: KabulTutanakItem = {
      id: 'tut-1',
      tutanakNo: 'KT-2026-01',
      tutanakTarihi: '2026-12-01',
      faturaNo: 'F-100',
      faturaTarihi: '2026-12-02',
      durum: 'kabul',
      tutar: 1200
    }

    const created = reconcileSaveTutanak({
      existingPrefs: {},
      prevTutanaklar: [],
      tutanakItem: t1,
      dosyaKdvDahil: true,
      now: () => 1700000000002
    })
    const originalFatId = created.nextFaturalar[0].id

    const renamed = reconcileSaveTutanak({
      existingPrefs: created.nextPrefs,
      prevTutanaklar: created.nextTutanaklar,
      tutanakItem: { ...created.nextTutanaklar[0], faturaNo: 'F-200', faturaTarihi: '2026-12-05' },
      dosyaKdvDahil: true
    })

    expect(renamed.nextFaturalar).toHaveLength(1)
    expect(renamed.nextFaturalar[0].id).toBe(originalFatId)
    expect(renamed.nextFaturalar[0].faturaNo).toBe('F-200')
    expect(renamed.nextTutanaklar[0].faturaId).toBe(originalFatId)
    expect(renamed.faturaNo).toBe('F-200')
  })

  it('preserves shared invoice when deleting one of two tutanaks referencing it', () => {
    const t1: KabulTutanakItem = {
      id: 'tut-1',
      tutanakNo: 'KT-1',
      tutanakTarihi: '2026-12-01',
      faturaNo: 'F-300',
      durum: 'kabul',
      tutar: 500
    }
    const t2: KabulTutanakItem = {
      id: 'tut-2',
      tutanakNo: 'KT-2',
      tutanakTarihi: '2026-12-02',
      faturaNo: ' f-300 ',
      durum: 'kabul',
      tutar: 500
    }

    const step1 = reconcileSaveTutanak({
      existingPrefs: {},
      prevTutanaklar: [],
      tutanakItem: t1,
      dosyaKdvDahil: true,
      now: () => 1700000000003
    })
    const step2 = reconcileSaveTutanak({
      existingPrefs: step1.nextPrefs,
      prevTutanaklar: step1.nextTutanaklar,
      tutanakItem: t2,
      dosyaKdvDahil: true
    })

    expect(step2.nextFaturalar).toHaveLength(1)

    const afterSingleDelete = reconcileDeleteTutanaklar({
      existingPrefs: step2.nextPrefs,
      prevTutanaklar: step2.nextTutanaklar,
      deleteIds: ['tut-1']
    })

    expect(afterSingleDelete.nextTutanaklar.map((t) => t.id)).toEqual(['tut-2'])
    expect(afterSingleDelete.nextFaturalar).toHaveLength(1)
    expect(afterSingleDelete.faturaNo).toBe('F-300')

    const afterSecondDelete = reconcileDeleteTutanaklar({
      existingPrefs: afterSingleDelete.nextPrefs,
      prevTutanaklar: afterSingleDelete.nextTutanaklar,
      deleteIds: ['tut-2']
    })

    expect(afterSecondDelete.nextTutanaklar).toHaveLength(0)
    expect(afterSecondDelete.nextFaturalar).toHaveLength(0)
    expect(afterSecondDelete.nextPrefs.faturaNo).toBeUndefined()
  })

  it('never deletes independent mali_giris invoices on tutanak clear or bulk delete', () => {
    const existingPrefs = {
      kabulTutanaklari: [
        {
          id: 'tut-1',
          tutanakNo: 'KT-1',
          tutanakTarihi: '2026-12-01',
          faturaNo: 'MALI-01',
          durum: 'kabul'
        }
      ],
      faturalar: [
        {
          id: 'fat-mali-1',
          faturaNo: 'MALI-01',
          faturaTarihi: '2026-12-01',
          firmaTutar: 2500,
          kdvOrani: 20,
          durum: 'beklemede',
          kaynak: 'mali_giris'
        }
      ]
    }

    const res = reconcileDeleteTutanaklar({
      existingPrefs,
      prevTutanaklar: existingPrefs.kabulTutanaklari as KabulTutanakItem[],
      deleteIds: ['tut-1']
    })

    expect(res.nextTutanaklar).toHaveLength(0)
    expect(res.nextFaturalar).toHaveLength(1)
    expect(res.nextFaturalar[0].id).toBe('fat-mali-1')
    expect(res.faturaNo).toBe('MALI-01')
  })

  it('rejects duplicate invoice numbers (trim/case) from Mali Hizmetler save', () => {
    const res = reconcileSaveInvoiceFromMali({
      existingPrefs: {
        faturalar: [
          {
            id: 'fat-1',
            faturaNo: 'FAT-100',
            faturaTarihi: '2026-12-01',
            firmaTutar: 1000,
            kdvOrani: 20,
            durum: 'beklemede',
            kaynak: 'mali_giris'
          }
        ]
      },
      invoice: {
        id: 'fat-2',
        faturaNo: '  fat-100  ',
        faturaTarihi: '2026-12-02',
        firmaTutar: 2000,
        kdvOrani: 20,
        durum: 'beklemede',
        kaynak: 'mali_giris'
      }
    })

    expect(res.ok).toBe(false)
    if (!res.ok) {
      expect(res.reason).toBe('duplicate')
    }
  })

  it('preserves kaynak and updates only linked tutanak via faturaId/tutanakId when editing from Mali Hizmetler', () => {
    const existingPrefs = {
      baskaAlan: 'korunmali',
      faturalar: [
        {
          id: 'fat-1',
          faturaNo: 'F-100',
          faturaTarihi: '2026-12-01',
          firmaTutar: 1200,
          kdvOrani: 20,
          durum: 'beklemede',
          kaynak: 'kabul_tutanagi',
          tutanakId: 'tut-1',
          tutanakNo: 'KT-1'
        }
      ],
      kabulTutanaklari: [
        {
          id: 'tut-1',
          tutanakNo: 'KT-1',
          tutanakTarihi: '2026-12-01',
          faturaId: 'fat-1',
          faturaNo: 'F-100',
          durum: 'kabul',
          tutar: 1200
        },
        {
          id: 'tut-2',
          tutanakNo: 'KT-2',
          tutanakTarihi: '2026-12-02',
          durum: 'kabul',
          tutar: 500
        }
      ]
    }

    const res = reconcileSaveInvoiceFromMali({
      existingPrefs,
      prevInvoice: existingPrefs.faturalar[0] as any,
      invoice: {
        id: 'fat-1',
        faturaNo: 'F-101',
        faturaTarihi: '2026-12-05',
        firmaTutar: 1500,
        kdvOrani: 20,
        durum: 'odendi',
        kaynak: 'mali_giris'
      }
    })

    expect(res.ok).toBe(true)
    if (!res.ok) return
    expect(res.nextPrefs.baskaAlan).toBe('korunmali')
    expect(res.savedInvoice.kaynak).toBe('kabul_tutanagi')
    expect(res.savedInvoice.tutanakId).toBe('tut-1')
    expect(res.nextPrefs.silinenFaturaNolari).toContain('f-100')

    const t1 = res.nextTutanaklar.find((t) => t.id === 'tut-1')
    const t2 = res.nextTutanaklar.find((t) => t.id === 'tut-2')
    expect(t1?.faturaNo).toBe('F-101')
    expect(t1?.faturaId).toBe('fat-1')
    expect(t1?.tutar).toBe(1500)
    expect(t2?.faturaNo).toBeUndefined()
    expect(t2?.tutar).toBe(500)
  })

  it('creates bidirectionally linked tutanak when saving a new invoice without existing tutanak', () => {
    const res = reconcileSaveInvoiceFromMali({
      existingPrefs: {},
      now: () => 1700000000999,
      invoice: {
        id: 'fat-new',
        faturaNo: 'MALI-99',
        faturaTarihi: '2026-12-10',
        firmaTutar: 3000,
        kdvOrani: 20,
        durum: 'beklemede',
        kaynak: 'mali_giris'
      }
    })

    expect(res.ok).toBe(true)
    if (!res.ok) return
    expect(res.nextFaturalar).toHaveLength(1)
    expect(res.nextTutanaklar).toHaveLength(1)
    expect(res.nextFaturalar[0].tutanakId).toBe(res.nextTutanaklar[0].id)
    expect(res.nextTutanaklar[0].faturaId).toBe('fat-new')
    expect(res.nextPrefs.faturaNo).toBe('MALI-99')
  })
})
