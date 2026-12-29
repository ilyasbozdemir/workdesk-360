import React, { useEffect, useRef, useState } from 'react'
import {
  Bot,
  Database,
  ExternalLink,
  KeyRound,
  Loader2,
  Minimize2,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  X
} from 'lucide-react'
import { useAssistantStore } from '../../store/assistantStore'
import { useSettingsStore } from '../../store/settingsStore'
import { useWorkspaceStore } from '../../store/workspaceStore'
import { AIPrivacyModal } from '../ui/AIPrivacyModal'
import { cn } from '../../utils/cn'

export interface AssistantChatPanelProps {
  variant: 'floating' | 'tab'
  contextLabel?: string
  onOpenInTab?: () => void
  onMinimizeToBalloon?: () => void
  onClose?: () => void
  onOpenAiSettings: () => void
}

const QUICK_PROMPTS = [
  '4734 sayılı Kanun Madde 22/d kapsamındaki temel kurallar nelerdir?',
  'Bu yılki aktif doğrudan temin dosyalarının özetini çıkar.',
  'Hizmet alımı ile mal alımında kabul tutanağı farkı nedir?',
  'Yaklaşık maliyet ve piyasa fiyat araştırması kontrol listesi ver.'
]

export function AssistantChatPanel({
  variant,
  contextLabel,
  onOpenInTab,
  onMinimizeToBalloon,
  onClose,
  onOpenAiSettings
}: AssistantChatPanelProps): React.JSX.Element {
  const {
    messages,
    isLoading,
    enableDatabaseAccess,
    privacyAccepted,
    setEnableDatabaseAccess,
    acceptPrivacy,
    clearMessages,
    sendMessage
  } = useAssistantStore()

  const isAiConfigured = useSettingsStore((s) => s.isAiConfigured)
  const aiProvider = useSettingsStore((s) => s.aiProvider)
  const activeDosyaId = useWorkspaceStore((s) => s.activeDosyaId)

  const [draft, setDraft] = useState('')
  const [showPrivacyModal, setShowPrivacyModal] = useState(false)
  const [pendingPrompt, setPendingPrompt] = useState<string | null>(null)
  const scrollEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages.length, isLoading])

  const submitPrompt = async (text: string): Promise<void> => {
    const trimmed = text.trim()
    if (!trimmed || isLoading) return
    if (!isAiConfigured) return

    if (!privacyAccepted) {
      setPendingPrompt(trimmed)
      setShowPrivacyModal(true)
      return
    }

    setDraft('')
    await sendMessage(trimmed, contextLabel, activeDosyaId)
    inputRef.current?.focus()
  }

  const handlePrivacyAccept = async (): Promise<void> => {
    acceptPrivacy()
    setShowPrivacyModal(false)
    if (pendingPrompt) {
      const toSend = pendingPrompt
      setPendingPrompt(null)
      setDraft('')
      await sendMessage(toSend, contextLabel, activeDosyaId)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>): void => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      void submitPrompt(draft)
    }
  }

  const providerLabel =
    aiProvider === 'openai'
      ? 'OpenAI'
      : aiProvider === 'anthropic'
        ? 'Anthropic'
        : 'Google Gemini'

  return (
    <div
      className={cn(
        'flex flex-col bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 overflow-hidden',
        variant === 'floating'
          ? 'h-[540px] w-[390px] max-w-[calc(100vw-2rem)] rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xl'
          : 'h-full w-full rounded-none'
      )}
    >
      {/* Üst Başlık */}
      <header className="flex items-center justify-between gap-2 px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-sm">
            <Sparkles size={16} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h2 className="text-sm font-bold truncate">TEMİN 360 Asistan</h2>
              <span
                className="inline-flex items-center gap-1 rounded-full bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 shrink-0"
                title="Kişisel veriler (TCKN, IBAN, telefon, e-posta, şifreli alanlar) dış AI sağlayıcısına gitmeden önce otomatik maskelenir."
              >
                <ShieldCheck size={11} />
                Anonim
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {isAiConfigured ? `${providerLabel} · Hazır` : 'API anahtarı bekleniyor'}
              {contextLabel ? ` · ${contextLabel}` : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {messages.length > 0 && (
            <button
              type="button"
              onClick={clearMessages}
              title="Sohbeti temizle"
              aria-label="Sohbeti temizle"
              className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors"
            >
              <Trash2 size={15} />
            </button>
          )}
          {variant === 'floating' && onOpenInTab && (
            <button
              type="button"
              onClick={onOpenInTab}
              title="Sekmede aç"
              aria-label="Sekmede aç"
              className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors"
            >
              <ExternalLink size={15} />
            </button>
          )}
          {variant === 'tab' && onMinimizeToBalloon && (
            <button
              type="button"
              onClick={onMinimizeToBalloon}
              title="Balona küçült"
              aria-label="Balona küçült"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <Minimize2 size={14} />
              Balona Küçült
            </button>
          )}
          {variant === 'floating' && onClose && (
            <button
              type="button"
              onClick={onClose}
              title="Küçült"
              aria-label="Küçült"
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors"
            >
              <X size={16} />
            </button>
          )}
        </div>
      </header>

      {/* Mesaj Alanı */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3 bg-white dark:bg-slate-950/40">
        {!isAiConfigured ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-4 py-6">
            <div className="w-12 h-12 rounded-2xl bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400 flex items-center justify-center mb-3">
              <KeyRound size={22} />
            </div>
            <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">
              AI API Anahtarı Gerekli
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 max-w-xs leading-relaxed">
              Sohbet asistanını kullanmak için Ayarlar → Yapay Zeka sekmesinden Google Gemini,
              OpenAI veya Anthropic anahtarınızı tanımlayın. Verileriniz dışarıya anonimleştirilerek
              gönderilir.
            </p>
            <button
              type="button"
              onClick={onOpenAiSettings}
              className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white shadow-sm transition-colors"
            >
              <KeyRound size={14} />
              AI Ayarlarına Git
            </button>
          </div>
        ) : messages.length === 0 ? (
          <div className="h-full flex flex-col justify-center">
            <div className="flex flex-col items-center text-center mb-5">
              <div className="w-11 h-11 rounded-2xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center mb-2.5">
                <Bot size={22} />
              </div>
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">
                Doğrudan Temin & Mevzuat Asistanı
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md">
                Sorularınız ve veritabanı sorgu sonuçları dış AI sağlayıcısına gitmeden önce
                otomatik olarak anonimleştirilir.
              </p>
            </div>
            <div
              className={cn(
                'grid gap-2',
                variant === 'tab' ? 'grid-cols-1 md:grid-cols-2 max-w-2xl mx-auto w-full' : 'grid-cols-1'
              )}
            >
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => void submitPrompt(q)}
                  className="text-left text-xs px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900 hover:border-blue-400 hover:bg-blue-50/50 dark:hover:bg-blue-950/30 transition-colors text-slate-700 dark:text-slate-300"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <>
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={cn(
                  'flex flex-col',
                  msg.role === 'user' ? 'items-end' : 'items-start'
                )}
              >
                <div
                  className={cn(
                    'rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap break-words',
                    variant === 'tab' ? 'max-w-[78%]' : 'max-w-[88%]',
                    msg.role === 'user'
                      ? 'bg-blue-600 text-white rounded-br-sm'
                      : msg.isError
                        ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900 rounded-bl-sm'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 rounded-bl-sm'
                  )}
                >
                  {msg.content}
                </div>
                <span className="text-[10px] text-slate-400 mt-1 px-1">
                  {new Date(msg.timestamp).toLocaleTimeString('tr-TR', {
                    hour: '2-digit',
                    minute: '2-digit'
                  })}
                </span>
              </div>
            ))}
            {isLoading && (
              <div className="flex items-center gap-2 text-xs text-slate-500 px-2 py-1">
                <Loader2 size={14} className="animate-spin text-blue-600" />
                Anonim sorgu işleniyor...
              </div>
            )}
          </>
        )}
        <div ref={scrollEndRef} />
      </div>

      {/* Alt Yazım Alanı */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900 p-3 shrink-0 space-y-2">
        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
          <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={enableDatabaseAccess}
              onChange={(e) => setEnableDatabaseAccess(e.target.checked)}
              className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            <Database size={12} />
            <span>Anonim veritabanı sorgusu (salt okunur)</span>
          </label>
          <span className="hidden sm:inline text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">
            PII otomatik maskelenir
          </span>
        </div>

        <div className="flex items-end gap-2">
          <textarea
            ref={inputRef}
            rows={variant === 'tab' ? 2 : 1}
            value={draft}
            disabled={!isAiConfigured || isLoading}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              isAiConfigured
                ? 'Sorunuzu yazın... (Enter: gönder, Shift+Enter: yeni satır)'
                : 'Önce AI ayarlarından API anahtarınızı girin...'
            }
            className="flex-1 resize-none max-h-28 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30 disabled:opacity-60"
          />
          <button
            type="button"
            disabled={!isAiConfigured || isLoading || !draft.trim()}
            onClick={() => void submitPrompt(draft)}
            aria-label="Mesaj gönder"
            className="h-9 w-9 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 dark:disabled:bg-slate-700 text-white flex items-center justify-center shrink-0 transition-colors"
          >
            {isLoading ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
          </button>
        </div>
      </footer>

      {showPrivacyModal && (
        <AIPrivacyModal
          onAccept={() => void handlePrivacyAccept()}
          onDecline={() => {
            setShowPrivacyModal(false)
            setPendingPrompt(null)
          }}
        />
      )}
    </div>
  )
}
