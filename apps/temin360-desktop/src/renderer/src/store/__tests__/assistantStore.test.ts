import { beforeEach, describe, expect, it, vi } from 'vitest'
import { buildConversationPrompt, useAssistantStore } from '../assistantStore'

describe('TEMİN 360 AI Asistanı store ve geçiş akışı', () => {
  const aiGenerateMock = vi.fn()

  beforeEach(() => {
    localStorage.clear()
    aiGenerateMock.mockReset()
    ;(window as any).api = {
      ...(window as any).api,
      aiGenerate: aiGenerateMock
    }
    useAssistantStore.setState({
      mode: 'balloon',
      messages: [],
      isLoading: false,
      enableDatabaseAccess: true,
      privacyAccepted: false
    })
  })

  it('balloon -> panel -> tab -> balloon mod geçişleri sohbet geçmişini korur', () => {
    useAssistantStore.setState({
      messages: [
        {
          id: 'u1',
          role: 'user',
          content: '22/d nedir?',
          timestamp: new Date().toISOString()
        }
      ]
    })

    const store = useAssistantStore.getState()
    store.openPanel()
    expect(useAssistantStore.getState().mode).toBe('panel')

    store.openInTab()
    expect(useAssistantStore.getState().mode).toBe('tab')
    expect(useAssistantStore.getState().messages).toHaveLength(1)

    store.minimizeToBalloon()
    expect(useAssistantStore.getState().mode).toBe('balloon')
    expect(useAssistantStore.getState().messages).toHaveLength(1)
  })

  it('sendMessage başarılı yanıtta kullanıcı ve asistan mesajını ekler', async () => {
    aiGenerateMock.mockResolvedValueOnce({
      success: true,
      data: '4734 Madde 22/d limitleri her yıl güncellenir.'
    })

    await useAssistantStore.getState().sendMessage('22/d limiti?', 'Dosya #7')

    expect(aiGenerateMock).toHaveBeenCalledTimes(1)
    const callArg = aiGenerateMock.mock.calls[0][0]
    expect(callArg.enableDatabaseAccess).toBe(true)
    expect(callArg.prompt).toContain('Dosya #7')
    expect(callArg.prompt).toContain('22/d limiti?')

    const msgs = useAssistantStore.getState().messages
    expect(msgs).toHaveLength(2)
    expect(msgs[0].role).toBe('user')
    expect(msgs[1].role).toBe('assistant')
    expect(msgs[1].isError).toBeUndefined()
  })

  it('sendMessage hata durumunda isError işaretli mesaj ekler', async () => {
    aiGenerateMock.mockResolvedValueOnce({
      success: false,
      error: 'API anahtarı bulunamadı.'
    })

    await useAssistantStore.getState().sendMessage('Test')

    const msgs = useAssistantStore.getState().messages
    expect(msgs).toHaveLength(2)
    expect(msgs[1].isError).toBe(true)
    expect(msgs[1].content).toContain('API anahtarı')
  })

  it('buildConversationPrompt hatalı mesajları geçmişten hariç tutar', () => {
    const prompt = buildConversationPrompt(
      [
        { id: '1', role: 'user', content: 'İlk soru', timestamp: '2026-01-01T00:00:00Z' },
        {
          id: '2',
          role: 'assistant',
          content: 'Hata oluştu',
          timestamp: '2026-01-01T00:00:01Z',
          isError: true
        },
        { id: '3', role: 'assistant', content: 'İlk yanıt', timestamp: '2026-01-01T00:00:02Z' }
      ],
      'Devam sorusu',
      'Gösterge Paneli'
    )

    expect(prompt).toContain('Aktif Ekran Bağlamı: Gösterge Paneli')
    expect(prompt).toContain('İlk soru')
    expect(prompt).toContain('İlk yanıt')
    expect(prompt).not.toContain('Hata oluştu')
    expect(prompt).toContain('Devam sorusu')
  })

  it('acceptPrivacy onayı localStorage içine yazar', () => {
    useAssistantStore.getState().acceptPrivacy()
    expect(useAssistantStore.getState().privacyAccepted).toBe(true)
    expect(localStorage.getItem('temin_ai_privacy_accepted')).toBe('true')
  })
})
