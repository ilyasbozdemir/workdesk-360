import React, { useState } from 'react'
import { ExternalLink, Loader2, Mail, Send, X } from 'lucide-react'
import { Button } from '../../../components/ui/Button'

interface FirmaMailModalProps {
  isOpen: boolean
  onClose: () => void
  firmaUnvan: string
  toEmail: string
}

export const FirmaMailModal: React.FC<FirmaMailModalProps> = ({
  isOpen,
  onClose,
  firmaUnvan,
  toEmail
}) => {
  const [to, setTo] = useState(toEmail)
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [sending, setSending] = useState(false)
  const [status, setStatus] = useState<{ type: 'success' | 'error'; message: string } | null>(null)
  const [smtpPreview, setSmtpPreview] = useState<{
    loading: boolean
    configured: boolean
    senderName: string
    senderEmail: string
    host: string
    port: string
  }>({
    loading: true,
    configured: false,
    senderName: 'TEMİN 360',
    senderEmail: '',
    host: '',
    port: '587'
  })

  React.useEffect(() => {
    if (!isOpen) return
    setTo(toEmail)
    setStatus(null)
    if (!window.electron?.ipcRenderer) {
      setSmtpPreview((prev) => ({ ...prev, loading: false, configured: false }))
      return
    }
    let cancelled = false
    setSmtpPreview((prev) => ({ ...prev, loading: true }))
    window.electron.ipcRenderer
      .invoke('db:get-settings')
      .then((res: { success?: boolean; data?: Record<string, string> }) => {
        if (cancelled) return
        const s = res?.success && res.data ? res.data : {}
        const host = String(s.smtpHost || s.smtp_host || '').trim()
        const port = String(s.smtpPort || s.smtp_port || '587').trim()
        const senderEmail = String(s.smtpUser || s.smtp_user || '').trim()
        const hasPass = Boolean(String(s.smtpPass || s.smtp_pass || '').trim())
        const senderName = String(s.institutionName || s.kurumAdi || 'TEMİN 360').trim()
        setSmtpPreview({
          loading: false,
          configured: Boolean(host && senderEmail && hasPass),
          senderName,
          senderEmail,
          host,
          port
        })
      })
      .catch(() => {
        if (!cancelled) {
          setSmtpPreview((prev) => ({ ...prev, loading: false, configured: false }))
        }
      })
    return () => {
      cancelled = true
    }
  }, [isOpen, toEmail])

  if (!isOpen) return null

  const mailtoHref = `mailto:${encodeURIComponent(to.trim())}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`

  const escapeHtml = (s: string): string =>
    s
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/\n/g, '<br/>')

  const handleSendSmtp = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault()
    const recipient = to.trim()
    if (!recipient || !subject.trim() || !body.trim()) {
      setStatus({ type: 'error', message: 'Lütfen alıcı, konu ve mesaj alanlarını doldurun.' })
      return
    }
    if (!window.electron?.ipcRenderer) {
      setStatus({ type: 'error', message: 'SMTP gönderimi yalnızca masaüstü uygulamasında kullanılabilir.' })
      return
    }
    setSending(true)
    setStatus(null)
    try {
      const res = (await window.electron.ipcRenderer.invoke('email:send-firm-distribution', {
        to: recipient,
        subject: subject.trim(),
        html: `<div style="font-family: sans-serif; font-size: 13px; line-height: 1.5;">${escapeHtml(body)}</div>`
      })) as { success?: boolean; error?: string }
      if (res?.success) {
        setStatus({ type: 'success', message: `E-posta kayıtlı SMTP ile ${recipient} adresine gönderildi.` })
        setSubject('')
        setBody('')
      } else {
        setStatus({
          type: 'error',
          message: res?.error || 'E-posta gönderilemedi. SMTP ayarlarını kontrol edin.'
        })
      }
    } catch (err) {
      setStatus({
        type: 'error',
        message: err instanceof Error ? err.message : 'E-posta gönderimi sırasında hata oluştu.'
      })
    } finally {
      setSending(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <Mail className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                E-posta Gönder
              </h3>
              <p className="text-[11px] text-slate-500 truncate">{firmaUnvan}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSendSmtp(e)} className="p-4 space-y-3">
          {/* Kayıtlı SMTP Gönderen Önizlemesi */}
          <div
            className={`rounded-xl border px-3 py-2.5 text-xs ${
              smtpPreview.loading
                ? 'bg-slate-50 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800 text-slate-500'
                : smtpPreview.configured
                  ? 'bg-blue-50/60 dark:bg-blue-950/25 border-blue-200/80 dark:border-blue-900/60'
                  : 'bg-amber-50/70 dark:bg-amber-950/25 border-amber-200 dark:border-amber-900/60'
            }`}
          >
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
              Gönderen Önizlemesi (Kayıtlı SMTP)
            </div>
            {smtpPreview.loading ? (
              <div className="flex items-center gap-1.5 text-[11px]">
                <Loader2 className="w-3 h-3 animate-spin" />
                SMTP bilgileri yükleniyor...
              </div>
            ) : smtpPreview.configured ? (
              <div className="space-y-0.5">
                <div className="font-semibold text-slate-900 dark:text-slate-100">
                  {smtpPreview.senderName}{' '}
                  <span className="font-mono font-normal text-blue-700 dark:text-blue-300">
                    &lt;{smtpPreview.senderEmail}&gt;
                  </span>
                </div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                  Sunucu: {smtpPreview.host}:{smtpPreview.port}
                </div>
              </div>
            ) : (
              <div className="text-[11px] text-amber-800 dark:text-amber-300">
                Kayıtlı SMTP hesabı eksik veya tanımlanmamış.{' '}
                <strong>Ayarlar → E-Posta (SMTP)</strong> bölümünden ekleyebilir ya da aşağıdan{' '}
                <strong>Farklı Mail Uygulamasıyla Aç</strong> seçeneğini kullanabilirsiniz.
              </div>
            )}
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Alıcı E-posta
            </label>
            <input
              type="email"
              required
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Konu
            </label>
            <input
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Örn. Fiyat teklifi / bilgi talebi"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Mesaj
            </label>
            <textarea
              required
              rows={5}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Mesajınızı buraya yazın..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs resize-y"
            />
          </div>

          {status && (
            <div
              className={`px-3 py-2 rounded-xl text-xs font-medium ${
                status.type === 'success'
                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-900'
                  : 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 border border-rose-200/70 dark:border-rose-900'
              }`}
            >
              {status.message}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <a
              href={mailtoHref}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              title="Varsayılan mail uygulamasında (farklı hesapla) aç"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Farklı Mail Uygulamasıyla Aç
            </a>
            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" onClick={onClose} className="h-8 text-xs rounded-xl">
                Kapat
              </Button>
              <Button
                type="submit"
                disabled={sending}
                className="h-8 px-3 text-xs font-semibold rounded-xl gap-1.5 bg-blue-600 hover:bg-blue-700 text-white"
              >
                {sending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                Kayıtlı SMTP ile Gönder
              </Button>
            </div>
          </div>
        </form>
      </div>
    </div>
  )
}
