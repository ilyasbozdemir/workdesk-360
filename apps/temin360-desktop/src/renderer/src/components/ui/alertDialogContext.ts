import type React from 'react'
import { createContext, useContext } from 'react'

export type DialogVariant = 'default' | 'danger' | 'warning' | 'info' | 'success'

export interface ConfirmDialogOptions {
  title?: string
  message: React.ReactNode
  confirmText?: string
  cancelText?: string
  variant?: DialogVariant
}

export interface AlertDialogOptions {
  title?: string
  message: React.ReactNode
  confirmText?: string
  variant?: DialogVariant
}

export interface AlertDialogContextType {
  confirm: (options: ConfirmDialogOptions | string) => Promise<boolean>
  alert: (options: AlertDialogOptions | string) => Promise<void>
}

export const AlertDialogContext = createContext<AlertDialogContextType | null>(null)

interface ElectronDialogBridge {
  confirmSync?: (message: string) => boolean
  alertSync?: (message: string) => void
}

function getElectronDialogBridge(): ElectronDialogBridge | undefined {
  if (typeof window === 'undefined') return undefined
  const win = window as unknown as {
    electronDialogs?: ElectronDialogBridge
    electron?: { dialog?: ElectronDialogBridge }
  }
  return win.electronDialogs ?? win.electron?.dialog
}

// Singleton for imperative calls outside React tree
let globalDialogHandler: AlertDialogContextType | null = null

export function setGlobalDialogHandler(handler: AlertDialogContextType | null): void {
  globalDialogHandler = handler
}

export const dialogs: AlertDialogContextType = {
  confirm: (options: ConfirmDialogOptions | string): Promise<boolean> => {
    if (globalDialogHandler) {
      return globalDialogHandler.confirm(options)
    }
    // Fallback if provider not yet mounted: use Electron IPC sync bridge instead of native window.confirm
    const msg = typeof options === 'string' ? options : String(options.message)
    const bridge = getElectronDialogBridge()
    if (bridge?.confirmSync) {
      return Promise.resolve(Boolean(bridge.confirmSync(msg)))
    }
    console.warn('[dialogs.confirm] AlertDialogProvider henüz mount edilmedi:', msg)
    return Promise.resolve(false)
  },
  alert: (options: AlertDialogOptions | string): Promise<void> => {
    if (globalDialogHandler) {
      return globalDialogHandler.alert(options)
    }
    const msg = typeof options === 'string' ? options : String(options.message)
    const bridge = getElectronDialogBridge()
    if (bridge?.alertSync) {
      bridge.alertSync(msg)
    } else {
      console.warn('[dialogs.alert] AlertDialogProvider henüz mount edilmedi:', msg)
    }
    return Promise.resolve()
  }
}

export function useConfirm(): (options: ConfirmDialogOptions | string) => Promise<boolean> {
  const context = useContext(AlertDialogContext)
  if (!context) {
    return (options) => dialogs.confirm(options)
  }
  return context.confirm
}

export function useAlert(): (options: AlertDialogOptions | string) => Promise<void> {
  const context = useContext(AlertDialogContext)
  if (!context) {
    return (options) => dialogs.alert(options)
  }
  return context.alert
}
