import type React from 'react'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { DocumentPreviewModalV3Props } from './types'
import { useDocumentPreviewModal } from './hooks/useDocumentPreviewModal'
import { clampSidebarPercent, loadStoredSidebarPercent, saveStoredSidebarPercent } from './utils'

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

export type UseDocumentPreviewModalV3Result = ReturnType<typeof useDocumentPreviewModal> &
  UseSidebarResizeResult

export function useDocumentPreviewModalV3(
  props: DocumentPreviewModalV3Props
): UseDocumentPreviewModalV3Result {
  const modal = useDocumentPreviewModal(props)
  const resize = useSidebarResize()

  return {
    ...modal,
    ...resize
  }
}
