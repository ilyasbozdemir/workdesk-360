import { useEffect, useMemo, useRef, useState, useCallback } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useShallow } from 'zustand/react/shallow'
import { useWorkspaceStore } from '../../../store/workspaceStore'
import { useWorkspaceContextStore } from '../../../store/workspaceContextStore'
import { useTabStore } from '../../../store/tabStore'
import { useClickOutside } from '../../../hooks/useClickOutside'
import { useDosyalarHooks } from '../../../screens/dosyalar/dosyalar.hooks'
import { isIhaleOrYapim } from './teminSelector.utils'
import {
  getInitial2886ActiveDosya,
  getInitial2886Dosyalar,
  getInitialProcurementMode,
  persist2886ActiveDosya
} from './teminSelector.storage'
import { Dosya2886Item, DosyaListItem, ProcurementMode } from './teminSelector.types'
import { APP_ROUTES } from '../../../constants/routeConstants'

export interface UseTeminSelectorReturn {
  isOpen: boolean
  setIsOpen: React.Dispatch<React.SetStateAction<boolean>>
  showYeniDosyaModal: boolean
  setShowYeniDosyaModal: React.Dispatch<React.SetStateAction<boolean>>
  showInspector: boolean
  setShowInspector: React.Dispatch<React.SetStateAction<boolean>>
  procurementMode: ProcurementMode
  setGlobalMode: (mode: ProcurementMode) => void
  isDt: boolean
  is2886: boolean
  activeDosyaId: number | null
  selectedDosya: DosyaListItem | undefined
  selectedIsIhale: boolean
  dosyalar: DosyaListItem[]
  isLoadingDosyalar: boolean
  dosyalar2886: Dosya2886Item[]
  active2886Dosya: Dosya2886Item | null
  dtCount: number
  ihaleCount: number
  ihale2886Count: number
  containerRef: React.RefObject<HTMLDivElement | null>
  navigate: ReturnType<typeof useNavigate>
  addTab: (path: string) => void
  handleSelect: (id: number) => void
  handleSelect2886: (item: Dosya2886Item) => void
  handleCloseDosya: () => void
  handleClose2886Dosya: () => void
  handleCreateYeniDosya: (e: React.MouseEvent) => void
}

export interface UseTeminSelectorOptions {
  disableClickOutside?: boolean
}

export function useTeminSelector(options?: UseTeminSelectorOptions): UseTeminSelectorReturn {
  const [isOpen, setIsOpen] = useState(false)
  const [showYeniDosyaModal, setShowYeniDosyaModal] = useState(false)
  const [showInspector, setShowInspector] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  const [procurementMode, setProcurementMode] = useState<ProcurementMode>(getInitialProcurementMode)
  const isDt = procurementMode === 'dogrudan_temin'
  const is2886 = procurementMode === 'devlet_ihale_2886'

  const { activeDosyaId, setActiveDosyaId } = useWorkspaceStore(
    useShallow((state) => ({
      activeDosyaId: state.activeDosyaId,
      setActiveDosyaId: state.setActiveDosyaId
    }))
  )
  const { dosyalar, isLoadingDosyalar } = useDosyalarHooks()
  const { addTab } = useTabStore(
    useShallow((state) => ({
      addTab: state.addTab
    }))
  )
  const navigate = useNavigate()

  const [dosyalar2886, setDosyalar2886] = useState<Dosya2886Item[]>(getInitial2886Dosyalar)
  const [active2886Dosya, setActive2886Dosya] = useState<Dosya2886Item | null>(
    getInitial2886ActiveDosya
  )

  const refresh2886Data = useCallback((): void => {
    setDosyalar2886(getInitial2886Dosyalar())
    setActive2886Dosya(getInitial2886ActiveDosya())
  }, [])

  useEffect(() => {
    const handleModeEvent = (e: Event): void => {
      const customEvent = e as CustomEvent<{ mode: ProcurementMode }>
      if (customEvent.detail?.mode) {
        setProcurementMode(customEvent.detail.mode)
      }
    }
    window.addEventListener('procurement-mode-change', handleModeEvent)
    window.addEventListener('devlet-ihale-2886-reloaded', refresh2886Data)
    return () => {
      window.removeEventListener('procurement-mode-change', handleModeEvent)
      window.removeEventListener('devlet-ihale-2886-reloaded', refresh2886Data)
    }
  }, [refresh2886Data])

  const setGlobalMode = useCallback((mode: ProcurementMode): void => {
    setProcurementMode(mode)
    localStorage.setItem('temin_procurement_mode', mode)
    window.dispatchEvent(new CustomEvent('procurement-mode-change', { detail: { mode } }))
  }, [])

  useClickOutside(containerRef, () => setIsOpen(false), isOpen && !options?.disableClickOutside)

  const selectedDosya = useMemo(
    () => dosyalar.find((d) => d.id === activeDosyaId),
    [dosyalar, activeDosyaId]
  )

  const dtCount = useMemo(
    () => dosyalar.filter((d) => d.is_deleted !== 1 && !isIhaleOrYapim(d)).length,
    [dosyalar]
  )

  const ihaleCount = useMemo(
    () => dosyalar.filter((d) => d.is_deleted !== 1 && isIhaleOrYapim(d)).length,
    [dosyalar]
  )

  const ihale2886Count = dosyalar2886.length

  const handleSelect = useCallback(
    (id: number): void => {
      setActiveDosyaId(id)
      setIsOpen(false)
      const currentPath = window.location.hash || window.location.pathname
      const isFinanceContext =
        useWorkspaceContextStore.getState().activeWorkspace === 'finance' ||
        currentPath.includes('bkmybs')
      if (isFinanceContext) {
        navigate({
          to: APP_ROUTES.BKMYBS_MALI_YONETIM,
          search: { dosyaId: id } as any
        })
      } else {
        try {
          localStorage.setItem('temin_takip_view_mode', 'detay')
          window.dispatchEvent(
            new CustomEvent('takip:view-mode-changed', {
              detail: { mode: 'detay', dosyaId: id }
            })
          )
        } catch {
          // ignore
        }
        // Kullanıcı zaten bir dosya alt ekranında (örn. Belge Önizleme, İhtiyaç Listesi, Piyasa Fiyatı, Çıktı Merkezi)
        // ise mevcut ekranda kal — tüm dosya sekmeleri ve açık belge modalları yeni aktif dosyadan otomatik yeniden yüklenir.
        const cleanCurrentPath = currentPath.replace(/^#/, '').split('?')[0]
        const isAlreadyInsideDosyaScreen =
          cleanCurrentPath === '/dosya' ||
          cleanCurrentPath.startsWith('/dosya/') ||
          cleanCurrentPath.startsWith('/rota-yonetimi')

        if (!isAlreadyInsideDosyaScreen) {
          addTab(APP_ROUTES.DOSYA_DETAY)
          navigate({ to: APP_ROUTES.DOSYA_DETAY })
        }
      }
    },
    [setActiveDosyaId, navigate, addTab]
  )

  const handleSelect2886 = useCallback(
    (item: Dosya2886Item): void => {
      setActive2886Dosya(item)
      persist2886ActiveDosya(item)
      setIsOpen(false)
      navigate({ to: APP_ROUTES.DEVLET_IHALE_2886 })
    },
    [navigate]
  )

  const handleCloseDosya = useCallback((): void => {
    setActiveDosyaId(null)
    setIsOpen(false)
    const currentPath = window.location.hash || window.location.pathname
    const isFinanceContext =
      useWorkspaceContextStore.getState().activeWorkspace === 'finance' ||
      currentPath.includes('bkmybs')
    if (isFinanceContext) {
      navigate({ to: APP_ROUTES.BKMYBS_MALI_YONETIM })
    } else {
      navigate({ to: APP_ROUTES.DASHBOARD })
    }
  }, [setActiveDosyaId, navigate])

  const handleClose2886Dosya = useCallback((): void => {
    setActive2886Dosya(null)
    persist2886ActiveDosya(null)
    setIsOpen(false)
  }, [])

  const handleCreateYeniDosya = useCallback(
    (e: React.MouseEvent): void => {
      e.stopPropagation()
      setIsOpen(false)
      if (is2886) {
        navigate({ to: APP_ROUTES.DEVLET_IHALE_2886 })
      } else {
        setShowYeniDosyaModal(true)
      }
    },
    [is2886, navigate]
  )

  const selectedIsIhale = selectedDosya ? isIhaleOrYapim(selectedDosya) : false

  return {
    isOpen,
    setIsOpen,
    showYeniDosyaModal,
    setShowYeniDosyaModal,
    showInspector,
    setShowInspector,
    procurementMode,
    setGlobalMode,
    isDt,
    is2886,
    activeDosyaId,
    selectedDosya,
    selectedIsIhale,
    dosyalar,
    isLoadingDosyalar,
    dosyalar2886,
    active2886Dosya,
    dtCount,
    ihaleCount,
    ihale2886Count,
    containerRef,
    navigate,
    addTab,
    handleSelect,
    handleSelect2886,
    handleCloseDosya,
    handleClose2886Dosya,
    handleCreateYeniDosya
  }
}
