import React, { useEffect } from 'react'
import { useLocation, useNavigate } from '@tanstack/react-router'
import { Loader2, Sparkles } from 'lucide-react'
import { useAssistantStore } from '../../store/assistantStore'
import { useTabStore } from '../../store/tabStore'
import { useSettingsStore } from '../../store/settingsStore'
import { useWorkspaceStore } from '../../store/workspaceStore'
import { APP_ROUTES } from '../../constants/routeConstants'
import { AssistantChatPanel } from './AssistantChatPanel'

export function TeminAssistantWidget(): React.JSX.Element | null {
  const navigate = useNavigate()
  const location = useLocation()
  const addTab = useTabStore((s) => s.addTab)
  const isAiConfigured = useSettingsStore((s) => s.isAiConfigured)
  const activeDosyaId = useWorkspaceStore((s) => s.activeDosyaId)

  const mode = useAssistantStore((s) => s.mode)
  const isLoading = useAssistantStore((s) => s.isLoading)
  const setMode = useAssistantStore((s) => s.setMode)
  const openPanel = useAssistantStore((s) => s.openPanel)
  const minimizeToBalloon = useAssistantStore((s) => s.minimizeToBalloon)
  const openInTab = useAssistantStore((s) => s.openInTab)

  const isOnAssistantRoute = location.pathname.startsWith(APP_ROUTES.ASISTAN)

  useEffect(() => {
    if (isOnAssistantRoute && mode !== 'tab') {
      setMode('tab')
    } else if (!isOnAssistantRoute && mode === 'tab') {
      setMode('balloon')
    }
  }, [isOnAssistantRoute, mode, setMode])

  if (isOnAssistantRoute) {
    return null
  }

  const contextLabel = activeDosyaId
    ? `Dosya #${activeDosyaId}`
    : location.pathname === '/'
      ? 'Gösterge Paneli'
      : location.pathname

  const handleOpenInTab = (): void => {
    openInTab()
    addTab(APP_ROUTES.ASISTAN)
    void navigate({ to: APP_ROUTES.ASISTAN })
  }

  const handleOpenAiSettings = (): void => {
    minimizeToBalloon()
    const target = `${APP_ROUTES.AYARLAR}?tab=ai`
    addTab(target)
    void navigate({ to: APP_ROUTES.AYARLAR, search: { tab: 'ai' } as any })
  }

  return (
    <div className="fixed bottom-[90px] right-4 z-[9990] flex flex-col items-end gap-2">
      {mode === 'panel' && (
        <div className="animate-in fade-in slide-in-from-bottom-2 duration-150">
          <AssistantChatPanel
            variant="floating"
            contextLabel={contextLabel}
            onOpenInTab={handleOpenInTab}
            onClose={minimizeToBalloon}
            onOpenAiSettings={handleOpenAiSettings}
          />
        </div>
      )}

      <button
        type="button"
        onClick={() => (mode === 'panel' ? minimizeToBalloon() : openPanel())}
        aria-label="TEMİN 360 AI Asistanını aç"
        title="TEMİN 360 AI Asistanı (Anonim Mod)"
        className="relative flex h-12 w-12 items-center justify-center rounded-full bg-blue-600 text-white shadow-lg shadow-blue-600/30 transition-all hover:scale-105 hover:bg-blue-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
      >
        {isLoading ? (
          <Loader2 size={20} className="animate-spin" />
        ) : (
          <Sparkles size={20} />
        )}
        <span
          className={`absolute -top-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white dark:border-slate-900 ${
            isAiConfigured ? 'bg-emerald-500' : 'bg-amber-400'
          }`}
          title={isAiConfigured ? 'AI bağlantısı hazır' : 'API anahtarı gerekli'}
        />
      </button>
    </div>
  )
}
