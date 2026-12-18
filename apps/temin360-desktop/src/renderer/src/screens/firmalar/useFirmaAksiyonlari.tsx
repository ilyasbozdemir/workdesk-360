import { useCallback, useState } from 'react'
import { useAlert, useConfirm } from '../../components/ui/alertDialogContext'
import {
  describeFirmaEngelleyiciIliskiler,
  getFirmaIliskiOzeti
} from '../../services/firma/firmaService'
import { useFirmalarHooks } from './firmalar.hooks'

export type FirmaSilmeSonucu = 'deleted' | 'deactivated' | 'cancelled'

interface FirmaRef {
  id: number
  unvan?: string | null
  aktif_mi?: number | null
}

/**
 * Liste ve detay ekranlarının ORTAK firma aksiyonları (sil / aktif-pasif).
 * Tüm veri işlemleri mevcut firmaService + react-query mutasyonları üzerinden yürür;
 * böylece iki ekran da aynı iş kuralını ve aynı bildirim dilini kullanır.
 */
export function useFirmaAksiyonlari() {
  const confirm = useConfirm()
  const alert = useAlert()
  const { deleteFirma, hardDeleteFirma, deactivateFirma, reactivateFirma } = useFirmalarHooks()
  const [busyFirmaId, setBusyFirmaId] = useState<number | null>(null)

  const requestDelete = useCallback(
    async (firma: FirmaRef): Promise<FirmaSilmeSonucu> => {
      const unvan = firma.unvan || 'Seçili firma'
      setBusyFirmaId(firma.id)
      try {
        // 1) İlişki kontrolü — fiziksel silme kararı asla kontrolsüz verilmez.
        const ozet = await getFirmaIliskiOzeti(firma.id)
        const engelleyiciler = describeFirmaEngelleyiciIliskiler(ozet)

        if (engelleyiciler.length > 0) {
          if (firma.aktif_mi === 0) {
            await alert({
              title: 'Firma Silinemez',
              message: (
                <span className="block space-y-2 text-left">
                  <span className="block">
                    <strong>{unvan}</strong> aşağıdaki kayıtlarla ilişkili olduğu için veri
                    bütünlüğü gereği kalıcı olarak silinemez. Firma zaten pasif durumdadır.
                  </span>
                  <span className="block pl-2 text-xs space-y-0.5">
                    {engelleyiciler.map((e) => (
                      <span key={e} className="block">• {e}</span>
                    ))}
                  </span>
                </span>
              ),
              variant: 'info'
            })
            return 'cancelled'
          }

          const ok = await confirm({
            title: 'Firma Kalıcı Olarak Silinemez',
            message: (
              <span className="block space-y-2 text-left">
                <span className="block">
                  <strong>{unvan}</strong> aşağıdaki kayıtlarla ilişkilidir. Geçmiş temin, ihale
                  ve fatura kayıtlarının bütünlüğü için firma fiziksel olarak silinmez.
                </span>
                <span className="block pl-2 text-xs space-y-0.5">
                  {engelleyiciler.map((e) => (
                    <span key={e} className="block">• {e}</span>
                  ))}
                </span>
                <span className="block text-xs">
                  Bunun yerine firmayı <strong>pasife</strong> alabilirsiniz. Kayıt ve tüm geçmiş
                  ilişkileri korunur; dilediğiniz zaman yeniden aktifleştirebilirsiniz.
                </span>
              </span>
            ),
            confirmText: 'Pasife Al',
            cancelText: 'Vazgeç',
            variant: 'warning'
          })
          if (!ok) return 'cancelled'
          await deleteFirma(firma.id)
          await alert({
            title: 'Firma Pasife Alındı',
            message: `${unvan} pasif duruma alındı. Geçmiş kayıtlar korunmuştur.`,
            variant: 'success'
          })
          return 'deactivated'
        }

        // 2) İlişkisiz firma → kalıcı silme onayı (alt kayıtlar FK CASCADE ile silinir)
        const altKayitlar: string[] = []
        if (ozet.kisiSayisi > 0) altKayitlar.push(`${ozet.kisiSayisi} yetkili/kişi`)
        if (ozet.bankaHesabiSayisi > 0) altKayitlar.push(`${ozet.bankaHesabiSayisi} banka hesabı`)
        if (ozet.iletisimNotuSayisi > 0) altKayitlar.push(`${ozet.iletisimNotuSayisi} iletişim notu`)

        const ok = await confirm({
          title: 'Firmayı Kalıcı Olarak Sil',
          message: (
            <span className="block space-y-2 text-left">
              <span className="block">
                <strong>{unvan}</strong> herhangi bir temin, ihale veya fatura kaydıyla ilişkili
                değildir ve kalıcı olarak silinecektir.
              </span>
              {altKayitlar.length > 0 && (
                <span className="block text-xs">
                  Firmaya ait <strong>{altKayitlar.join(', ')}</strong> da birlikte silinecektir.
                </span>
              )}
              <span className="block text-xs font-semibold">Bu işlem geri alınamaz.</span>
            </span>
          ),
          confirmText: 'Evet, Kalıcı Sil',
          cancelText: 'Vazgeç',
          variant: 'danger'
        })
        if (!ok) return 'cancelled'
        await hardDeleteFirma(firma.id)
        await alert({
          title: 'Firma Silindi',
          message: `${unvan} kalıcı olarak silindi.`,
          variant: 'success'
        })
        return 'deleted'
      } catch (err: any) {
        await alert({
          title: 'Silme Hatası',
          message: err?.message || 'Silme sırasında hata oluştu!',
          variant: 'danger'
        })
        return 'cancelled'
      } finally {
        setBusyFirmaId(null)
      }
    },
    [alert, confirm, deleteFirma, hardDeleteFirma]
  )

  const toggleAktiflik = useCallback(
    async (firma: FirmaRef): Promise<boolean> => {
      const isPasif = firma.aktif_mi === 0
      const unvan = firma.unvan || 'Seçili firma'
      if (!isPasif) {
        const ok = await confirm({
          title: 'Firmayı Pasife Al',
          message: `${unvan} pasif duruma alınacak. Kayıt ve geçmiş ilişkileri korunur; dilediğiniz zaman yeniden aktifleştirebilirsiniz.`,
          confirmText: 'Pasife Al',
          cancelText: 'Vazgeç',
          variant: 'warning'
        })
        if (!ok) return false
      }
      setBusyFirmaId(firma.id)
      try {
        if (isPasif) await reactivateFirma(firma.id)
        else await deactivateFirma(firma.id)
        return true
      } catch (err: any) {
        await alert({
          title: 'Durum Güncelleme Hatası',
          message: err?.message || 'Firma durumu güncellenemedi!',
          variant: 'danger'
        })
        return false
      } finally {
        setBusyFirmaId(null)
      }
    },
    [alert, confirm, deactivateFirma, reactivateFirma]
  )

  return { requestDelete, toggleAktiflik, busyFirmaId }
}

export type FirmaAksiyonlari = ReturnType<typeof useFirmaAksiyonlari>
