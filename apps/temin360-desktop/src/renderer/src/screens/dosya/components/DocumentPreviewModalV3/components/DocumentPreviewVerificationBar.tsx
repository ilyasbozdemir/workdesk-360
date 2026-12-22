import React, { useCallback, useEffect, useState } from 'react'
import { CheckCircle2, Clock, Loader2, MessageSquare, Save, XCircle } from 'lucide-react'

interface DocumentPreviewVerificationBarProps {
  sablonKodu?: string | null
  sablonAdi?: string | null
  dosyaId?: number | null
}

type TestDurum = 'bekliyor' | 'gecti' | 'kaldi'

export function DocumentPreviewVerificationBar({
  sablonKodu,
  sablonAdi,
  dosyaId
}: DocumentPreviewVerificationBarProps): React.JSX.Element | null {
  const [durum, setDurum] = useState<TestDurum>('bekliyor')
  const [yorum, setYorum] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [savedAt, setSavedAt] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const normalizedKey = String(sablonKodu || '').trim()

  useEffect(() => {
    let active = true
    if (!normalizedKey) return

    const load = async (): Promise<void> => {
      setIsLoading(true)
      setErrorMsg(null)
      setSavedAt(null)
      try {
        const res = await (window as any)?.electron?.ipcRenderer?.invoke(
          'sablon-dogrulama:get',
          normalizedKey
        )
        if (!active) return
        if (res?.success && res.data) {
          const d = res.data.durum
          setDurum(d === 'gecti' || d === 'kaldi' ? d : 'bekliyor')
          setYorum(String(res.data.yorum || ''))
          setSavedAt(res.data.updated_at || null)
        } else {
          setDurum('bekliyor')
          setYorum('')
        }
      } catch {
        if (active) {
          setDurum('bekliyor')
          setYorum('')
        }
      } finally {
        if (active) setIsLoading(false)
      }
    }

    void load()
    return () => {
      active = false
    }
  }, [normalizedKey])

  const persist = useCallback(
    async (nextDurum: TestDurum, nextYorum: string): Promise<void> => {
      if (!normalizedKey) return
      setIsSaving(true)
      setErrorMsg(null)
      try {
        const res = await (window as any)?.electron?.ipcRenderer?.invoke(
          'sablon-dogrulama:save',
          {
            sablonKodu: normalizedKey,
            sablonAdi: sablonAdi || normalizedKey,
            onaylandiMi: nextDurum === 'gecti',
            durum: nextDurum,
            yorum: nextYorum,
            dosyaId: typeof dosyaId === 'number' ? dosyaId : null
          }
        )
        if (res?.success) {
          setSavedAt(res.data?.updated_at || 'Kaydedildi')
        } else {
          setErrorMsg(res?.error || 'Kaydedilemedi')
        }
      } catch (err: any) {
        setErrorMsg(err?.message || 'Kaydedilemedi')
      } finally {
        setIsSaving(false)
      }
    },
    [normalizedKey, sablonAdi, dosyaId]
  )

  if (!normalizedKey) return null

  const handleSetDurum = (next: TestDurum): void => {
    setDurum(next)
    void persist(next, yorum)
  }

  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] dark:border-slate-800 dark:bg-slate-900/80 print:hidden">
      <span className="inline-flex items-center gap-1 rounded bg-slate-200/80 px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
        QA: {normalizedKey}
      </span>

      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => handleSetDurum('gecti')}
          disabled={isSaving}
          className={`inline-flex cursor-pointer items-center gap-1 rounded-md border px-2 py-0.5 font-semibold transition ${
            durum === 'gecti'
              ? 'border-emerald-600 bg-emerald-600 text-white'
              : 'border-slate-300 bg-white text-slate-600 hover:border-emerald-400 hover:text-emerald-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
          }`}
          title="Şablon testi geçti"
        >
          <CheckCircle2 className="h-3.5 w-3.5" />
          Geçti
        </button>

        <button
          type="button"
          onClick={() => handleSetDurum('kaldi')}
          disabled={isSaving}
          className={`inline-flex cursor-pointer items-center gap-1 rounded-md border px-2 py-0.5 font-semibold transition ${
            durum === 'kaldi'
              ? 'border-rose-600 bg-rose-600 text-white'
              : 'border-slate-300 bg-white text-slate-600 hover:border-rose-400 hover:text-rose-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
          }`}
          title="Şablon testi geçmedi / hatalı"
        >
          <XCircle className="h-3.5 w-3.5" />
          Kaldı
        </button>

        <button
          type="button"
          onClick={() => handleSetDurum('bekliyor')}
          disabled={isSaving}
          className={`inline-flex cursor-pointer items-center gap-1 rounded-md border px-2 py-0.5 font-semibold transition ${
            durum === 'bekliyor'
              ? 'border-amber-500 bg-amber-500 text-white'
              : 'border-slate-300 bg-white text-slate-600 hover:border-amber-400 hover:text-amber-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
          }`}
          title="Kontrol bekliyor"
        >
          <Clock className="h-3.5 w-3.5" />
          Bekliyor
        </button>
      </div>

      <div className="relative flex min-w-[200px] flex-1 items-center gap-1.5">
        <MessageSquare className="h-3.5 w-3.5 shrink-0 text-slate-400" />
        <input
          type="text"
          value={yorum}
          onChange={(e) => setYorum(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') void persist(durum, yorum)
          }}
          placeholder="Şablon doğruluk notu / yorum ekle..."
          className="h-6 flex-1 rounded-md border border-slate-300 bg-white px-2 text-[11px] text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
        />
        <button
          type="button"
          onClick={() => void persist(durum, yorum)}
          disabled={isSaving}
          className="inline-flex h-6 cursor-pointer items-center gap-1 rounded-md bg-blue-600 px-2 font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
        >
          {isSaving ? <Loader2 className="h-3 w-3 animate-spin" /> : <Save className="h-3 w-3" />}
          Kaydet
        </button>
      </div>

      {isLoading && <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-400" />}
      {!isLoading && errorMsg && (
        <span className="text-[10px] font-medium text-rose-600">{errorMsg}</span>
      )}
      {!isLoading && !errorMsg && savedAt && (
        <span className="text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
          Kayıtlı
        </span>
      )}
    </div>
  )
}
