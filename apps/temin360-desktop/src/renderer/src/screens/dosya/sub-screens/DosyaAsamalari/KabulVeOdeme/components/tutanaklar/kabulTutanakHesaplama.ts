import {
  hesaplaSatirVeKdvGruplari,
  type GrupluFaturaSonuc
} from '../../../../../../../../../shared/utils/faturaHesaplama'
import type { MalKalemiItem } from '../types'

export interface KabulTutanakHesapResult {
  ozet: GrupluFaturaSonuc
  kdvHaricToplam: number
  kdvToplam: number
  kdvDahilToplam: number
  teslimatTutari: number
}

/**
 * Issue #112:
 * Her kalem için kabul tutarı = kabulMiktari × KDV hariç birim fiyat.
 * KDV hariç toplam = tüm kalem kabul tutarlarının toplamı.
 * KDV dahil toplam = KDV hariç toplam + (kalem bazlı KDV tutarı toplamı).
 */
export function computeKabulTutanakOzet(
  kalemler: MalKalemiItem[],
  kdvDahil = false
): KabulTutanakHesapResult {
  const ozet = hesaplaSatirVeKdvGruplari(
    kalemler.map((k) => ({
      miktar: Number(k.kabulMiktari || 0),
      birimFiyat: Number(k.birimFiyati || 0),
      kdvOrani: Number(k.kdvOrani ?? 20)
    })),
    false
  )

  const kdvHaricToplam = ozet.toplamMatrah.toNumber()
  const kdvToplam = ozet.toplamKdv.toNumber()
  const kdvDahilToplam = ozet.vergilerDahilToplam.toNumber()

  return {
    ozet,
    kdvHaricToplam,
    kdvToplam,
    kdvDahilToplam,
    teslimatTutari: kdvDahil ? kdvDahilToplam : kdvHaricToplam
  }
}
