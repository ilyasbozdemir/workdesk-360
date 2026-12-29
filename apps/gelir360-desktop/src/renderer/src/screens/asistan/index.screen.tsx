import React from 'react'
import { useNavigate } from '@tanstack/react-router'
import { AssistantChatPanel } from '../../components/assistant/AssistantChatPanel'
import { APP_ROUTES } from '../../constants/routeConstants'
import { useAssistantStore } from '../../store/assistantStore'
import { useTabStore } from '../../store/tabStore'
import { useWorkspaceStore } from '../../store/workspaceStore'

export default function TeminAsistanScreen(): React.JSX.Element {
  const navigate = useNavigate()
  const closeTab = useTabStore((s) => s.closeTab)
  const addTab = useTabStore((s) => s.addTab)
  const activeDosyaId = useWorkspaceStore((s) => s.activeDosyaId)
  const minimizeToBalloon = useAssistantStore((s) => s.minimizeToBalloon)

  const contextLabel = activeDosyaId ? `Dosya #${activeDosyaId}` : 'Genel Sohbet'

  const handleMinimizeToBalloon = (): void => {
    const nextPath = closeTab(APP_ROUTES.ASISTAN) || APP_ROUTES.DASHBOARD
    minimizeToBalloon()
    void navigate({ to: nextPath as any })
  }

  const handleOpenAiSettings = (): void => {
    const target = `${APP_ROUTES.AYARLAR}?tab=ai`
    addTab(target)
    void navigate({ to: APP_ROUTES.AYARLAR, search: { tab: 'ai' } as any })
  }

  return (
    <div className="flex-1 min-h-0 h-full w-full flex flex-col bg-white dark:bg-slate-900">
      <AssistantChatPanel
        variant="tab"
        contextLabel={contextLabel}
        onMinimizeToBalloon={handleMinimizeToBalloon}
        onOpenAiSettings={handleOpenAiSettings}
      />
    </div>
  )
}
