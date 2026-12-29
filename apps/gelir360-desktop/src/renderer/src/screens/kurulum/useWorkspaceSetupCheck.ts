import { useState, useEffect, useCallback } from 'react'
import { useWorkspaceStore } from '../../store/workspaceStore'
import { getProcurementClient } from '../../services/procurement/procurementClient'
import {
  dismissKurulumInDatabase,
  type KurulumTakipItem
} from './kurulumTakipService'

export interface WorkspaceSetupCheckResult {
  needsSetup: boolean
  isModalOpen: boolean
  openSetupModal: () => void
  closeSetupModal: () => void
  recheckSetup: () => Promise<boolean>
  takipItems: KurulumTakipItem[]
}

export function useWorkspaceSetupCheck(): WorkspaceSetupCheckResult {
  const { activeFilePath } = useWorkspaceStore()
  const [needsSetup, setNeedsSetup] = useState(false)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [takipItems] = useState<KurulumTakipItem[]>([])

  const checkSetup = useCallback(async (): Promise<boolean> => {
    if (!activeFilePath || typeof window === 'undefined' || !window.electron?.ipcRenderer) {
      setNeedsSetup(false)
      setIsModalOpen(false)
      return false
    }

    try {
      // SessionStorage kontrolü (yerel oturum)
      const sessionDismissed = sessionStorage.getItem(`setup_dismissed_${activeFilePath}`) === 'true'
      if (sessionDismissed) {
        setNeedsSetup(false)
        setIsModalOpen(false)
        return false
      }

      const res = await getProcurementClient().checkKurulumSetupStatus({ sessionDismissed })
      if (!res.success || !res.data) {
        setNeedsSetup(false)
        setIsModalOpen(false)
        return false
      }

      const status = res.data

      // Eğer kullanıcı kurulumu tamamladıysa veya ertelediyse (veritabanı ya da session bazlı):
      // FARKLI BİR BİLGİSAYARDA DA ASLA OTOMATİK KURULUM POPUPI AÇILMAZ!
      if (status.isCompleted || status.isDismissed || status.hasExistingData) {
        setNeedsSetup(false)
        setIsModalOpen(false)
        return false
      }

      const isBareKurum =
        !status.kurumAdi ||
        status.kurumAdi === 'Yeni Kurum' ||
        status.kurumAdi === 'Bilinmeyen Kurum'

      // Yalnızca açıkça sıfırdan oluşturulmuş ve henüz kurulmamış veritabanında kurulum gereklidir
      const isUnconfigured =
        status.isNewWorkspace &&
        (status.birimCount === 0 || status.personelCount === 0 || isBareKurum)
      setNeedsSetup(isUnconfigured)
      setIsModalOpen(isUnconfigured)

      return isUnconfigured
    } catch (err) {
      console.warn('[useWorkspaceSetupCheck] Kurulum kontrolü yapılamadı:', err)
    }

    setNeedsSetup(false)
    setIsModalOpen(false)
    return false
  }, [activeFilePath])

  useEffect(() => {
    checkSetup()
  }, [checkSetup])

  const openSetupModal = useCallback(() => {
    setIsModalOpen(true)
  }, [])

  const closeSetupModal = useCallback(() => {
    if (activeFilePath) {
      sessionStorage.setItem(`setup_dismissed_${activeFilePath}`, 'true')
    }
    // Veritabanına kalıcı olarak kaydet ki farklı bir bilgisayara dosya taşındığında da hatırlasın
    dismissKurulumInDatabase().catch(() => {})
    setIsModalOpen(false)
  }, [activeFilePath])

  return {
    needsSetup,
    isModalOpen,
    openSetupModal,
    closeSetupModal,
    recheckSetup: checkSetup,
    takipItems
  }
}
