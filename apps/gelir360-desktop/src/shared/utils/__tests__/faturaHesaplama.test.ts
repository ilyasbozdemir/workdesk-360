import { describe, expect, it } from 'vitest'
import { hesaplaSatirVeKdvGruplari } from '../faturaHesaplama'

describe('hesaplaSatirVeKdvGruplari — GİB / e-Fatura Uyumlu KDV Gruplama', () => {
  it('KDV dahil karışık oranları (%10 ve %20) satır bazında geriye doğru çözer ve özette gruplar', () => {
    const res = hesaplaSatirVeKdvGruplari(
      [
        { miktar: 1, birimFiyat: 120, kdvOrani: 20 },
        { miktar: 1, birimFiyat: 110, kdvOrani: 10 }
      ],
      true
    )

    expect(res.gruplar).toHaveLength(2)
    expect(res.gruplar[0].kdvOrani).toBe(10)
    expect(res.gruplar[0].matrah.toNumber()).toBe(100)
    expect(res.gruplar[0].kdv.toNumber()).toBe(10)
    expect(res.gruplar[1].kdvOrani).toBe(20)
    expect(res.gruplar[1].matrah.toNumber()).toBe(100)
    expect(res.gruplar[1].kdv.toNumber()).toBe(20)
    expect(res.toplamMatrah.toNumber()).toBe(200)
    expect(res.toplamKdv.toNumber()).toBe(30)
    expect(res.vergilerDahilToplam.toNumber()).toBe(230)
  })

  it('KDV hariç aynı oranlı satırlarda ara yuvarlama yapmadan grup bazında ROUND_HALF_UP uygular', () => {
    const res = hesaplaSatirVeKdvGruplari(
      [
        { miktar: 1, birimFiyat: 1, kdvOrani: 18 },
        { miktar: 1, birimFiyat: 1, kdvOrani: 18 }
      ],
      false
    )

    expect(res.gruplar).toHaveLength(1)
    expect(res.gruplar[0].kdvOrani).toBe(18)
    expect(res.toplamMatrah.toNumber()).toBe(2)
    expect(res.toplamKdv.toNumber()).toBe(0.36)
    expect(res.vergilerDahilToplam.toNumber()).toBe(2.36)
  })
})
