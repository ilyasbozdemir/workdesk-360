import type React from 'react'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { DocumentPreviewModalV3SandboxProps } from './types'
import { useDocumentPreviewModal } from './hooks/useDocumentPreviewModal'
import {
  clampSidebarPercent,
  loadStoredSidebarPercent,
  resolveKurumIciValue,
  saveStoredSidebarPercent
} from './index.utils'

export interface UseSidebarResizeResult {
  sidebarPercent: number
  setSidebarPercent: React.Dispatch<React.SetStateAction<number>>
  bodyContainerRef: React.RefObject<HTMLDivElement | null>
  handleMouseDownResize: (e: React.MouseEvent) => void
}

export function useSidebarResize(): UseSidebarResizeResult {
  const [sidebarPercent, setSidebarPercent] = useState<number>(loadStoredSidebarPercent)
  const bodyContainerRef = useRef<HTMLDivElement>(null)
  const isResizingRef = useRef(false)
  const listenersRef = useRef<{
    move: ((event: MouseEvent) => void) | null
    up: (() => void) | null
  }>({ move: null, up: null })

  const cleanupListeners = useCallback((): void => {
    isResizingRef.current = false
    document.body.style.cursor = ''
    document.body.style.userSelect = ''
    if (listenersRef.current.move) {
      window.removeEventListener('mousemove', listenersRef.current.move)
      listenersRef.current.move = null
    }
    if (listenersRef.current.up) {
      window.removeEventListener('mouseup', listenersRef.current.up)
      listenersRef.current.up = null
    }
  }, [])

  useEffect(() => {
    return (): void => {
      cleanupListeners()
    }
  }, [cleanupListeners])

  const handleMouseDownResize = useCallback(
    (e: React.MouseEvent): void => {
      e.preventDefault()
      cleanupListeners()
      isResizingRef.current = true
      document.body.style.cursor = 'col-resize'
      document.body.style.userSelect = 'none'

      const handleMouseMove = (moveEvent: MouseEvent): void => {
        if (!isResizingRef.current || !bodyContainerRef.current) return
        const rect = bodyContainerRef.current.getBoundingClientRect()
        if (rect.width <= 0) return
        const nextPercent = clampSidebarPercent(
          ((moveEvent.clientX - rect.left) / rect.width) * 100
        )
        setSidebarPercent(nextPercent)
        saveStoredSidebarPercent(nextPercent)
      }

      const handleMouseUp = (): void => {
        cleanupListeners()
      }

      listenersRef.current = { move: handleMouseMove, up: handleMouseUp }
      window.addEventListener('mousemove', handleMouseMove)
      window.addEventListener('mouseup', handleMouseUp)
    },
    [cleanupListeners]
  )

  return {
    sidebarPercent,
    setSidebarPercent,
    bodyContainerRef,
    handleMouseDownResize
  }
}

export type UseDocumentPreviewModalV3SandboxResult = ReturnType<typeof useDocumentPreviewModal> &
  UseSidebarResizeResult & {
    kurumIci: boolean
    handleChangeKurumIci: (val: boolean) => void
    handleExpandFromBalloon: () => void
    handleEnterBalloon: () => void
    handleOpenSidebar: () => void
    handleOpenDebugPanel: () => void
    handleCloseDebugPanel: () => void
  }

export function useDocumentPreviewModalV3Sandbox(
  props: DocumentPreviewModalV3SandboxProps
): UseDocumentPreviewModalV3SandboxResult {
  const modal = useDocumentPreviewModal(props)
  const resize = useSidebarResize()
  const { setFormData, setIsBalloon, setSidebarOpen, setShowDebugPanel } = modal

  const kurumIci = resolveKurumIciValue(modal.formData as Record<string, unknown>)

  const handleChangeKurumIci = useCallback(
    (val: boolean): void => {
      setFormData((prev) => ({
        ...prev,
        kurumIci: val,
        _kurumIciManualOverride: true
      }))
    },
    [setFormData]
  )

  const handleExpandFromBalloon = useCallback((): void => {
    setIsBalloon(false)
  }, [setIsBalloon])

  const handleEnterBalloon = useCallback((): void => {
    setIsBalloon(true)
  }, [setIsBalloon])

  const handleOpenSidebar = useCallback((): void => {
    setSidebarOpen(true)
  }, [setSidebarOpen])

  const handleOpenDebugPanel = useCallback((): void => {
    setShowDebugPanel(true)
  }, [setShowDebugPanel])

  const handleCloseDebugPanel = useCallback((): void => {
    setShowDebugPanel(false)
  }, [setShowDebugPanel])

  return {
    ...modal,
    ...resize,
    kurumIci,
    handleChangeKurumIci,
    handleExpandFromBalloon,
    handleEnterBalloon,
    handleOpenSidebar,
    handleOpenDebugPanel,
    handleCloseDebugPanel
  }
}
