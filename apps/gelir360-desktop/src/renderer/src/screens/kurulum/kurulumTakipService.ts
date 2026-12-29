/**
 * WorkDesk 360 / Temin 360 - Kurulum ve Veritabanı Tablo Takip Servisi
 *
 * Sıfırdan açılan veritabanlarında hangi tablolara ne eklendiğini izler,
 * kurulum durumunu ve adımlarını veritabanı (SYS_KurulumTakip ve settings) seviyesinde
 * saklayarak dosyanın farklı bilgisayarlarda da tutarlı davranmasını sağlar.
 */
import type {
  KurulumGenelDurumuDto,
  KurulumTakipItemDto
} from '@temin360/direct-procurement-core'
import { getProcurementClient } from '../../services/procurement/procurementClient'

export type KurulumTakipItem = KurulumTakipItemDto
export type KurulumGenelDurumu = KurulumGenelDurumuDto

/**
 * Tablo varlığını ve kayıtlarını denetleyip SYS_KurulumTakip tablosunu günceller ve döndürür.
 */
export async function syncAndFetchKurulumTakip(): Promise<KurulumGenelDurumu> {
  if (typeof window === 'undefined' || !window.electron?.ipcRenderer) {
    return {
      isNewWorkspace: false,
      isSetupCompleted: true,
      isSetupDismissed: true,
      items: []
    }
  }

  try {
    const res = await getProcurementClient().syncAndFetchKurulumTakip()
    if (!res.success || !res.data) {
      throw new Error(res.success ? 'Kurulum takip verisi alınamadı' : res.error?.message)
    }
    return res.data
  } catch (err) {
    console.warn('[kurulumTakipService] Hata oluştu:', err)
    return {
      isNewWorkspace: false,
      isSetupCompleted: false,
      isSetupDismissed: false,
      items: []
    }
  }
}

/**
 * Kullanıcı kurulum modalını kapattığında (Daha sonra kur / İptal),
 * bu kararı doğrudan veritabanındaki settings tablosuna kalıcı olarak yazar.
 * Böylece dosya farklı bir bilgisayara götürüldüğünde zorla popup açılmaz.
 */
export async function dismissKurulumInDatabase(): Promise<boolean> {
  if (typeof window === 'undefined' || !window.electron?.ipcRenderer) return false
  try {
    const res = await getProcurementClient().dismissKurulum()
    return Boolean(res.success && res.data?.dismissed)
  } catch (err) {
    console.error('[dismissKurulumInDatabase] Kaydedilemedi:', err)
    return false
  }
}

/**
 * Kurulum tamamlandığında veritabanı ayarlarını ve takip kaydını mühürler.
 */
export async function completeKurulumInDatabase(): Promise<boolean> {
  if (typeof window === 'undefined' || !window.electron?.ipcRenderer) return false
  try {
    const res = await getProcurementClient().completeKurulum()
    return Boolean(res.success && res.data?.completed)
  } catch (err) {
    console.error('[completeKurulumInDatabase] Kaydedilemedi:', err)
    return false
  }
}
