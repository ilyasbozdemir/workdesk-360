import { useEffect, useState } from 'react'

export function useOnlineStatus(): boolean {
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  )

  useEffect(() => {
    let active = true

    const syncFromMain = async (): Promise<void> => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        if (active) setIsOnline(false)
        return
      }
      if (window.electron?.ipcRenderer) {
        try {
          const res = (await window.electron.ipcRenderer.invoke('network:is-online')) as {
            online?: boolean
          }
          if (active && typeof res?.online === 'boolean') {
            setIsOnline(res.online)
            return
          }
        } catch {
          // Renderer navigator.onLine fallback
        }
      }
      if (active && typeof navigator !== 'undefined') {
        setIsOnline(navigator.onLine)
      }
    }

    const handleOnline = (): void => {
      void syncFromMain()
    }
    const handleOffline = (): void => {
      if (active) setIsOnline(false)
    }

    void syncFromMain()
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)

    return () => {
      active = false
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])

  return isOnline
}
