import { useState, useCallback } from 'react'
import {
  INITIAL_BELGE_BILGILERI,
  INITIAL_IMZACILAR,
  INITIAL_SUREC_ASAMALARI,
  IslakImzaBelgeBilgileri,
  ImzaciSatiri,
  SurecAsamasi,
  YuklenenEvrak,
  IslakImzaDurum,
  IslakImzaTab,
  formatAsamaTimestamp
} from './index.utils'

export function useIslakImzaScreen(initialBilgiler?: Partial<IslakImzaBelgeBilgileri>) {
  const [bilgiler, setBilgiler] = useState<IslakImzaBelgeBilgileri>({
    ...INITIAL_BELGE_BILGILERI,
    ...initialBilgiler
  })

  const [signers, setSigners] = useState<ImzaciSatiri[]>(INITIAL_IMZACILAR)
  const [asamalar, setAsamalar] = useState<SurecAsamasi[]>(INITIAL_SUREC_ASAMALARI)
  const [yuklenenler, setYuklenenler] = useState<YuklenenEvrak[]>([])
  const [activeTab, setActiveTab] = useState<IslakImzaTab>('editor')
  const [toastMessage, setToastMessage] = useState<string | null>(null)

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg)
    setTimeout(() => setToastMessage(null), 3000)
  }, [])

  const handlePrint = useCallback(() => {
    showToast('Yazıcı çıktısı hazırlanıyor: A4 formatında fiziki imzaya gönderildi.')
    window.print()
  }, [showToast])

  const handleBilgilerChange = useCallback((upd: Partial<IslakImzaBelgeBilgileri>) => {
    setBilgiler((prev) => ({ ...prev, ...upd }))
  }, [])

  const handleAsamaGuncelle = useCallback(
    (durum: IslakImzaDurum, tamamlandi: boolean, not?: string) => {
      setAsamalar((prev) =>
        prev.map((a) =>
          a.durum === durum
            ? {
                ...a,
                tamamlandi,
                tarih: tamamlandi ? formatAsamaTimestamp() : undefined,
                not: not || a.not
              }
            : a
        )
      )
      showToast('Aşama durumu güncellendi.')
    },
    [showToast]
  )

  const handleYukle = useCallback(
    (evr: YuklenenEvrak) => {
      setYuklenenler((prev) => [evr, ...prev])
      showToast('İmzalı belge başarıyla sisteme aktarıldı.')
    },
    [showToast]
  )

  const handleSil = useCallback(
    (id: string) => {
      setYuklenenler((prev) => prev.filter((e) => e.id !== id))
      showToast('İmzalı belge kaydı kaldırıldı.')
    },
    [showToast]
  )

  return {
    bilgiler,
    signers,
    setSigners,
    asamalar,
    yuklenenler,
    activeTab,
    setActiveTab,
    toastMessage,
    handlePrint,
    handleBilgilerChange,
    handleAsamaGuncelle,
    handleYukle,
    handleSil
  }
}
