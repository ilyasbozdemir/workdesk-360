import { describe, expect, it } from 'vitest'
import { computeKabulTutanakOzet } from '../components/tutanaklar/kabulTutanakHesaplama'
import type { MalKalemiItem } from '../components/types'

describe('Muayene ve Kabul Tutanağı Teslimat Tutarı Hesaplama (#112)', () => {
  const sampleKalemler: MalKalemiItem[] = [
    {
      siraNo: 1,
      malzemeAdi: 'Yazılım Lisansı',
      ozelligi: '-',
      birimi: 'Adet',
      miktari: 2,
      oncekiTeslimAlinan: 1,
      toplamTeslimAlinan: 2,
      kabulMiktari: 1,
      birimFiyati: 8333,
      kdvOrani: 20
    },
    {
      siraNo: 2,
      malzemeAdi: 'Kurulum Hizmeti',
      ozelligi: '-',
      birimi: 'Adet',
      miktari: 3,
      oncekiTeslimAlinan: 0,
      toplamTeslimAlinan: 2,
      kabulMiktari: 2,
      birimFiyati: 500,
      kdvOrani: 10
    }
  ]

  it('varsayılan (KDV Hariç) modda yalnızca bu tutanaktaki kabul miktarı × KDV hariç birim fiyat toplamını döner', () => {
    const res = computeKabulTutanakOzet(sampleKalemler, false)
    // 1 × 8333 + 2 × 500 = 9333 (önceki 1 adet dahil edilmez)
    expect(res.kdvHaricToplam).toBe(9333)
    expect(res.teslimatTutari).toBe(9333)
  })

  it('KDV Dahil modda KDV hariç toplam + kalem bazlı KDV toplamını döner', () => {
    const res = computeKabulTutanakOzet(sampleKalemler, true)
    // Kalem 1 KDV (%20): 8333 * 0.20 = 1666.60
    // Kalem 2 KDV (%10): 1000 * 0.10 = 100.00
    // Toplam KDV: 1766.60 -> KDV Dahil: 9333 + 1766.60 = 11099.60
    expect(res.kdvHaricToplam).toBe(9333)
    expect(res.kdvToplam).toBe(1766.6)
    expect(res.kdvDahilToplam).toBe(11099.6)
    expect(res.teslimatTutari).toBe(11099.6)
  })
})
