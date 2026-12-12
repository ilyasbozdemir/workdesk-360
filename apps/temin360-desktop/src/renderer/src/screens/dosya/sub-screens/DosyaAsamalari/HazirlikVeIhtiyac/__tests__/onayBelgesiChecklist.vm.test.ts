import { describe, expect, it } from 'vitest'
import { buildOnayBelgesiChecklistVM } from '../onayBelgesiChecklist.vm'

const EMPTY_INPUT = {
  kalemSayisi: 0,
  birimAtanmis: false,
  snapshotCodes: [] as string[],
  yaklasikMaliyet: 0,
  harcamaYetkilisiAdi: null,
  fiyatFarkiDayanagi: null
}

describe('buildOnayBelgesiChecklistVM (Onay Belgesi ön koşulları)', () => {
  it('boş dosyada tüm zorunlu maddeleri eksik olarak işaretler ve hazır saymaz', () => {
    const vm = buildOnayBelgesiChecklistVM(EMPTY_INPUT)
    expect(vm.isReady).toBe(false)
    expect(vm.mandatoryMissingCount).toBe(7)
    expect(vm.items.find((i) => i.id === 'kalem')?.status).toBe('missing')
    expect(vm.items.find((i) => i.id === 'ihtiyac-listesi')?.status).toBe('missing')
    expect(vm.readinessPercent).toBe(0)
  })

  it('tüm zorunlu veriler tamamlandığında hazır döner', () => {
    const vm = buildOnayBelgesiChecklistVM({
      kalemSayisi: 3,
      birimAtanmis: true,
      snapshotCodes: [
        'ihtiyac-listesi',
        'ihtiyac-talep-formu',
        'luzum-muzekkeresi'
      ],
      yaklasikMaliyet: 75000,
      harcamaYetkilisiAdi: 'Yetkili A',
      fiyatFarkiDayanagi: 'Fiyat Farkı Ödenmeyecek'
    })
    expect(vm.isReady).toBe(true)
    expect(vm.mandatoryMissingCount).toBe(0)
    expect(vm.missingCount).toBe(0)
    expect(vm.readinessPercent).toBe(100)
  })

  it('snapshot kodu alt çizgi/tire farklı yazılsa da belgeyi bulur', () => {
    const vm = buildOnayBelgesiChecklistVM({
      ...EMPTY_INPUT,
      snapshotCodes: ['ihtiyac_listesi', 'LUZUM_MUZEKKERESI', 'ihtiyac_talep_formu']
    })
    expect(vm.items.find((i) => i.id === 'ihtiyac-listesi')?.status).toBe('ok')
    expect(vm.items.find((i) => i.id === 'luzum-muzekkeresi')?.status).toBe('ok')
    expect(vm.items.find((i) => i.id === 'ihtiyac-talep-formu')?.status).toBe('ok')
  })

  it('opsiyonel fiyat farkı dayanağı eksikse uyarı verir ama hazır durumunu bozmaz', () => {
    const vm = buildOnayBelgesiChecklistVM({
      kalemSayisi: 1,
      birimAtanmis: true,
      snapshotCodes: ['ihtiyac-listesi', 'ihtiyac-talep-formu', 'luzum-muzekkeresi'],
      yaklasikMaliyet: 1000,
      harcamaYetkilisiAdi: 'Yetkili A'
    })
    expect(vm.items.find((i) => i.id === 'fiyat-farki-dayanagi')?.status).toBe('warning')
    expect(vm.items.find((i) => i.id === 'onay-belgesi')?.status).toBe('warning')
    expect(vm.warningCount).toBe(2)
    expect(vm.isReady).toBe(true)
  })

  it('eksik maddeler için düzeltme aksiyonu üretir', () => {
    const vm = buildOnayBelgesiChecklistVM(EMPTY_INPUT)
    expect(vm.items.find((i) => i.id === 'kalem')?.action).toEqual({
      kind: 'add-item',
      label: 'Kalem Ekle'
    })
    expect(vm.items.find((i) => i.id === 'luzum-muzekkeresi')?.action).toMatchObject({
      kind: 'open-document',
      documentCode: 'luzum-muzekkeresi'
    })
    // Tamamlanmış maddede aksiyon gösterilmez
    const okVm = buildOnayBelgesiChecklistVM({
      ...EMPTY_INPUT,
      kalemSayisi: 2
    })
    expect(okVm.items.find((i) => i.id === 'kalem')?.action).toBeUndefined()
  })
})
