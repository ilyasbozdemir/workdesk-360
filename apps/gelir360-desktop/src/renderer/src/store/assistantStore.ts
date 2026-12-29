import { create } from 'zustand'

export type AssistantViewMode = 'balloon' | 'panel' | 'tab'

export interface AssistantMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  timestamp: string
  isError?: boolean
}

const PRIVACY_STORAGE_KEY = 'temin_ai_privacy_accepted'
const MAX_HISTORY_TURNS = 8

function readPrivacyAccepted(): boolean {
  try {
    return localStorage.getItem(PRIVACY_STORAGE_KEY) === 'true'
  } catch {
    return false
  }
}

function createMessageId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

export function buildConversationPrompt(
  history: AssistantMessage[],
  userMessage: string,
  contextLabel?: string
): string {
  const recentTurns = history
    .filter((m) => !m.isError)
    .slice(-MAX_HISTORY_TURNS)
    .map((m) => `${m.role === 'user' ? 'Kullanıcı' : 'Asistan'}: ${m.content}`)

  const sections: string[] = []
  if (contextLabel) {
    sections.push(`Aktif Ekran Bağlamı: ${contextLabel}`)
  }
  if (recentTurns.length > 0) {
    sections.push(`Önceki Sohbet Özeti:\n${recentTurns.join('\n')}`)
  }
  sections.push(`Yeni Soru:\n${userMessage}`)
  return sections.join('\n\n')
}

interface AssistantState {
  mode: AssistantViewMode
  messages: AssistantMessage[]
  isLoading: boolean
  enableDatabaseAccess: boolean
  privacyAccepted: boolean
  setMode: (mode: AssistantViewMode) => void
  openPanel: () => void
  minimizeToBalloon: () => void
  openInTab: () => void
  setEnableDatabaseAccess: (enabled: boolean) => void
  acceptPrivacy: () => void
  clearMessages: () => void
  sendMessage: (
    rawContent: string,
    contextLabel?: string,
    activeDosyaId?: number | null
  ) => Promise<void>
}

export const useAssistantStore = create<AssistantState>((set, get) => ({
  mode: 'balloon',
  messages: [],
  isLoading: false,
  enableDatabaseAccess: true,
  privacyAccepted: readPrivacyAccepted(),

  setMode: (mode) => set({ mode }),
  openPanel: () => set({ mode: 'panel' }),
  minimizeToBalloon: () => set({ mode: 'balloon' }),
  openInTab: () => set({ mode: 'tab' }),

  setEnableDatabaseAccess: (enabled) => set({ enableDatabaseAccess: enabled }),

  acceptPrivacy: () => {
    try {
      localStorage.setItem(PRIVACY_STORAGE_KEY, 'true')
    } catch {
      // Depolama kapalıysa oturum içi onay geçerli kalır
    }
    set({ privacyAccepted: true })
  },

  clearMessages: () => set({ messages: [] }),

  sendMessage: async (rawContent, contextLabel, activeDosyaId) => {
    const content = rawContent.trim()
    if (!content || get().isLoading) return

    const previousMessages = get().messages
    const userMsg: AssistantMessage = {
      id: createMessageId('user'),
      role: 'user',
      content,
      timestamp: new Date().toISOString()
    }

    set({
      messages: [...previousMessages, userMsg],
      isLoading: true
    })

    try {
      const prompt = buildConversationPrompt(previousMessages, content, contextLabel)
      const res = await window.api.aiGenerate({
        prompt,
        enableDatabaseAccess: get().enableDatabaseAccess,
        activeDosyaId: activeDosyaId ?? null
      })

      if (res?.success && res.data) {
        const assistantMsg: AssistantMessage = {
          id: createMessageId('ai'),
          role: 'assistant',
          content: res.data,
          timestamp: new Date().toISOString()
        }
        set((state) => ({
          messages: [...state.messages, assistantMsg],
          isLoading: false
        }))
      } else {
        const errorMsg: AssistantMessage = {
          id: createMessageId('err'),
          role: 'assistant',
          content: res?.error || 'Yanıt alınırken beklenmeyen bir hata oluştu.',
          timestamp: new Date().toISOString(),
          isError: true
        }
        set((state) => ({
          messages: [...state.messages, errorMsg],
          isLoading: false
        }))
      }
    } catch (err: unknown) {
      const errorText =
        err instanceof Error ? err.message : 'Yapay zeka servisine bağlanılamadı.'
      const errorMsg: AssistantMessage = {
        id: createMessageId('err'),
        role: 'assistant',
        content: errorText,
        timestamp: new Date().toISOString(),
        isError: true
      }
      set((state) => ({
        messages: [...state.messages, errorMsg],
        isLoading: false
      }))
    }
  }
}))
