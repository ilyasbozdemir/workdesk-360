import { useState, useMemo, useCallback } from 'react'
import {
  getModulTier,
  isModulCekirdek,
  isModulPlus,
  type ModulPaketi,
  type ModulKategoriFiltresi
} from '../modulMagazasi.types'
import { RESMI_MODUL_PAKETLERI } from '../data/moduller.data'
import { useModuleStore } from '@renderer/store/moduleStore'

export function useModulMagazasiLogic() {
  const [searchQuery, setSearchQuery] = useState('')
  const [activeKategori, setActiveKategori] = useState<ModulKategoriFiltresi>('tum')
  const [activeDetailModul, setActiveDetailModul] = useState<ModulPaketi | null>(null)

  // Global store
  const {
    installedIds,
    isInstalled,
    isTrashed,
    getRemainingTrashDays,
    installModule,
    trashModule,
    restoreModule,
    permanentlyDeleteModule,
    trashedModules
  } = useModuleStore()

  // Kurulum animasyonu durumu
  const [installingId, setInstallingId] = useState<string | null>(null)

  // Kaldırma onay modalı adayı
  const [uninstallCandidate, setUninstallCandidate] = useState<ModulPaketi | null>(null)

  const handleStartInstall = useCallback(
    (id: string) => {
      const target = RESMI_MODUL_PAKETLERI.find((m) => m.id === id)
      if (!target || isModulPlus(target) || isModulCekirdek(target)) return
      setInstallingId(id)
      setTimeout(() => {
        installModule(id)
        setInstallingId(null)
      }, 1000)
    },
    [installModule]
  )

  const handleRestore = useCallback(
    (id: string) => {
      restoreModule(id)
    },
    [restoreModule]
  )

  const handlePromptUninstall = useCallback((modul: ModulPaketi) => {
    setUninstallCandidate(modul)
  }, [])

  const handleConfirmTrash = useCallback(
    (retentionDays: number) => {
      if (uninstallCandidate) {
        trashModule(uninstallCandidate.id, retentionDays)
        setUninstallCandidate(null)
      }
    },
    [uninstallCandidate, trashModule]
  )

  const handleConfirmPermanent = useCallback(() => {
    if (uninstallCandidate) {
      permanentlyDeleteModule(uninstallCandidate.id)
      setUninstallCandidate(null)
    }
  }, [uninstallCandidate, permanentlyDeleteModule])

  const handleCloseUninstallModal = useCallback(() => {
    setUninstallCandidate(null)
  }, [])

  const filteredModuller = useMemo(() => {
    return RESMI_MODUL_PAKETLERI.filter((modul) => {
      const tier = getModulTier(modul)
      // Katman, çöp kutusu veya kurulu filtresi
      if (activeKategori === 'cop_kutusu') {
        if (!isTrashed(modul.id)) return false
      } else if (activeKategori === 'tier_free_eklenti') {
        if (tier !== 'free_eklenti') return false
      } else if (activeKategori === 'tier_plus') {
        if (tier !== 'plus') return false
      } else if (activeKategori === 'tier_cekirdek') {
        if (tier !== 'cekirdek') return false
      } else if (activeKategori === 'kurulu') {
        if (tier === 'plus' || (!isModulCekirdek(modul) && !installedIds.includes(modul.id))) {
          return false
        }
      } else if (activeKategori === 'tip_modul') {
        if (modul.paketTipi !== 'modul') return false
      } else if (activeKategori === 'tip_extension') {
        if (modul.paketTipi !== 'extension') return false
      } else if (activeKategori === 'tip_utils') {
        if (modul.paketTipi !== 'utils') return false
      } else if (activeKategori !== 'tum') {
        if (modul.kategori !== activeKategori) return false
      }

      // Arama filtresi
      if (!searchQuery.trim()) return true
      const query = searchQuery.toLowerCase()
      const inBaslik = modul.baslik.toLowerCase().includes(query)
      const inKod = modul.kod.toLowerCase().includes(query)
      const inMevzuat = modul.mevzuat.toLowerCase().includes(query)
      const inAciklama = modul.kisaAciklama.toLowerCase().includes(query)
      const inEtiket = modul.etiketler.some((e) => e.toLowerCase().includes(query))
      const inBelge = modul.belgeler.some((b) => b.ad.toLowerCase().includes(query))

      return inBaslik || inKod || inMevzuat || inAciklama || inEtiket || inBelge
    })
  }, [activeKategori, searchQuery, installedIds, isTrashed])

  const groupedModuller = useMemo(() => {
    return {
      freeEklentiler: filteredModuller.filter((m) => getModulTier(m) === 'free_eklenti'),
      plusModuller: filteredModuller.filter((m) => getModulTier(m) === 'plus'),
      cekirdekModuller: filteredModuller.filter((m) => getModulTier(m) === 'cekirdek')
    }
  }, [filteredModuller])

  const stats = useMemo(() => {
    const coreCount = RESMI_MODUL_PAKETLERI.filter((m) => getModulTier(m) === 'cekirdek').length
    const freeExtensionList = RESMI_MODUL_PAKETLERI.filter(
      (m) => getModulTier(m) === 'free_eklenti'
    )
    const installedExtensions = freeExtensionList.filter((m) => installedIds.includes(m.id)).length
    const plusCount = RESMI_MODUL_PAKETLERI.filter((m) => getModulTier(m) === 'plus').length
    const trashedCount = RESMI_MODUL_PAKETLERI.filter((m) => isTrashed(m.id)).length
    return {
      total: RESMI_MODUL_PAKETLERI.length,
      installed: coreCount + installedExtensions,
      installedExtensions,
      freeExtensions: freeExtensionList.length,
      core: coreCount,
      plus: plusCount,
      trashed: trashedCount,
      available: freeExtensionList.length - installedExtensions,
      totalTemplates: RESMI_MODUL_PAKETLERI.reduce((sum, m) => sum + m.belgeler.length, 0)
    }
  }, [installedIds, isTrashed])

  return {
    searchQuery,
    setSearchQuery,
    activeKategori,
    setActiveKategori,
    activeDetailModul,
    setActiveDetailModul,
    installedIds,
    isInstalled,
    isTrashed,
    getRemainingTrashDays,
    installingId,
    handleStartInstall,
    handleRestore,
    uninstallCandidate,
    handlePromptUninstall,
    handleConfirmTrash,
    handleConfirmPermanent,
    handleCloseUninstallModal,
    filteredModuller,
    groupedModuller,
    stats,
    trashedModules
  }
}
