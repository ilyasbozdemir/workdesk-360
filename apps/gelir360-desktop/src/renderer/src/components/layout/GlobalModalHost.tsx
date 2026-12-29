import React, { useEffect, useRef } from 'react'
import { useGlobalModalStore } from '../../store/globalModalStore'
import { MalzemeEkleModal } from '../../screens/dosya/sub-screens/components/MalzemeListesi/MalzemeEkleModal'
import { useMalzemeListesi } from '../../screens/dosya/sub-screens/components/MalzemeListesi/useMalzemeListesi'
import { IstekliFirmalarModal } from '../modals/IstekliFirmalarModal'

function MalzemeEkleGlobalModal({
  dosyaId,
  activeDosya,
  onClose
}: {
  dosyaId: number | null
  activeDosya?: unknown
  onClose: () => void
}): React.JSX.Element {
  const malzemeState = useMalzemeListesi(dosyaId, activeDosya)
  const wasOpenRef = useRef(false)

  useEffect(() => {
    malzemeState.setIsAddModalOpen(true)
  }, [])

  useEffect(() => {
    if (malzemeState.isAddModalOpen) {
      wasOpenRef.current = true
    } else if (wasOpenRef.current) {
      onClose()
    }
  }, [malzemeState.isAddModalOpen, onClose])

  return <MalzemeEkleModal state={malzemeState} activeDosya={activeDosya} />
}

/**
 * Uygulama kökünde tek kez mount edilen merkezi modal sunucusu.
 * Modal kapalıyken ilgili hook'lar ve bileşenler mount edilmez (sıfır ek maliyet).
 */
export function GlobalModalHost(): React.JSX.Element | null {
  const activeModal = useGlobalModalStore((s) => s.activeModal)
  const closeModal = useGlobalModalStore((s) => s.closeModal)

  if (!activeModal) return null

  switch (activeModal.id) {
    case 'malzeme-ekle':
      return (
        <MalzemeEkleGlobalModal
          dosyaId={activeModal.payload.dosyaId}
          activeDosya={activeModal.payload.activeDosya}
          onClose={closeModal}
        />
      )

    case 'istekli-firmalar':
      return (
        <IstekliFirmalarModal
          isOpen
          onClose={closeModal}
          firmalar={activeModal.payload.firmalar}
          docs={activeModal.payload.docs}
          onOpenDoc={activeModal.payload.onOpenDoc}
          onOpenStage={activeModal.payload.onOpenStage}
          onOpenCiktiMerkezi={activeModal.payload.onOpenCiktiMerkezi}
        />
      )

    default:
      return null
  }
}
