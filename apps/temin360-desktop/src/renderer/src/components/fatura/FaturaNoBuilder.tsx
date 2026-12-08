import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Check, Copy } from 'lucide-react'
import {
  SIRA_UZUNLUK,
  parseFaturaNoParts,
  type FirmaFaturaSeri
} from '../../../../shared/utils/faturaHesaplama'

interface FaturaNoBuilderProps {
  faturaNo: string
  faturaTarihi: string
  onChangeFaturaNo: (nextNo: string) => void
  onChangeFaturaTarihi: (nextTarihi: string) => void
  firmaId?: number | null
  seriler?: FirmaFaturaSeri[]
}

export const FaturaNoBuilder: React.FC<FaturaNoBuilderProps> = ({
  faturaNo,
  faturaTarihi,
  onChangeFaturaNo,
  onChangeFaturaTarihi,
  firmaId,
  seriler: propSeriler
}) => {
  const [loadedSeriler, setLoadedSeriler] = useState<FirmaFaturaSeri[]>([])
  const [seri, setSeri] = useState('')
  const [sira, setSira] = useState('')
  const [copied, setCopied] = useState(false)
  const lastEmittedNoRef = useRef<string | null>(null)

  const seriler = propSeriler ?? loadedSeriler
  const activeSeriler = useMemo(() => seriler.filter((s) => s.aktif), [seriler])

  // Firmaya tanımlı serileri yükle
  useEffect(() => {
    if (propSeriler || !firmaId) return
    let cancelled = false
    window.electron.ipcRenderer
      .invoke('db:get-settings')
      .then((res: { success?: boolean; data?: Record<string, string> }) => {
        if (cancelled || !res?.success || !res.data) return
        const raw = res.data[`firma_fatura_serileri_${firmaId}`]
        if (!raw) return
        try {
          const parsed = JSON.parse(raw)
          if (Array.isArray(parsed)) setLoadedSeriler(parsed)
        } catch {
          // ignore
        }
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [firmaId, propSeriler])

  // Dışarıdan gelen mevcut faturaNo değiştiğinde seri/sıra alanlarına yansıt
  useEffect(() => {
    if (faturaNo === lastEmittedNoRef.current) return
    lastEmittedNoRef.current = faturaNo
    const parts = parseFaturaNoParts(faturaNo)
    if (parts.seri) {
      setSeri(parts.seri)
      setSira(parts.sira)
    }
  }, [faturaNo])

  // Fatura no boşsa ve firma serisi yüklendiyse varsayılan seriyi doldur
  useEffect(() => {
    if (!faturaNo && !seri && activeSeriler.length > 0) {
      const def = activeSeriler.find((s) => s.varsayilan) ?? activeSeriler[0]
      if (def) setSeri(def.kod)
    }
  }, [faturaNo, seri, activeSeriler])

  const yil = useMemo(() => {
    const m = String(faturaTarihi ?? '').match(/^(\d{4})-\d{2}-\d{2}$/)
    return m ? m[1] : ''
  }, [faturaTarihi])

  const previewNo = useMemo(() => {
    const cleanSeri = seri.trim().toUpperCase()
    const cleanSira = sira.trim()
    if (!cleanSeri || !yil || !cleanSira) return '-'
    return `${cleanSeri}${yil}${cleanSira.padStart(SIRA_UZUNLUK, '0')}`
  }, [seri, yil, sira])

  const displayNo = previewNo !== '-' ? previewNo : faturaNo.trim() || '-'

  const syncComposite = (nextSeri: string, nextYil: string, nextSira: string): void => {
    const cleanSeri = nextSeri.trim().toUpperCase()
    const cleanSira = nextSira.trim()
    if (cleanSeri.length === 3 && nextYil.length === 4 && /^\d+$/.test(cleanSira)) {
      const built = `${cleanSeri}${nextYil}${cleanSira.padStart(SIRA_UZUNLUK, '0')}`
      lastEmittedNoRef.current = built
      onChangeFaturaNo(built)
    }
  }

  const handleCopy = async (): Promise<void> => {
    if (displayNo === '-') return
    try {
      await navigator.clipboard.writeText(displayNo)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      // ignore
    }
  }

  return (
    <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/60 p-3 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
          Fatura numarası
        </span>
        {faturaNo && previewNo === '-' && (
          <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono truncate max-w-[180px]">
            Mevcut: {faturaNo}
          </span>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-0.5">
            Fatura tarihi
          </label>
          <input
            type="date"
            value={faturaTarihi}
            onChange={(e) => {
              const nextDate = e.target.value
              onChangeFaturaTarihi(nextDate)
              const m = nextDate.match(/^(\d{4})-\d{2}-\d{2}$/)
              if (m) syncComposite(seri, m[1], sira)
            }}
            className="w-full px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-800 dark:text-slate-200"
          />
        </div>

        <div>
          <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-0.5">
            Yıl (tarihten)
          </label>
          <input
            type="text"
            readOnly
            value={yil || '-'}
            className="w-full px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-800 text-xs font-mono text-slate-600 dark:text-slate-300"
          />
        </div>

        <div>
          <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-0.5">
            Seri
          </label>
          <div className="flex gap-1">
            {activeSeriler.length > 0 && (
              <select
                value={activeSeriler.some((s) => s.kod === seri) ? seri : '__custom__'}
                onChange={(e) => {
                  if (e.target.value === '__custom__') return
                  const nextSeri = e.target.value
                  setSeri(nextSeri)
                  syncComposite(nextSeri, yil, sira)
                }}
                className="px-2 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono font-semibold text-slate-800 dark:text-slate-200"
              >
                {activeSeriler.map((s) => (
                  <option key={s.kod} value={s.kod}>
                    {s.kod} {s.varsayilan ? '(Varsayılan)' : ''}
                  </option>
                ))}
                <option value="__custom__">Diğer...</option>
              </select>
            )}
            <input
              type="text"
              maxLength={3}
              value={seri}
              onChange={(e) => {
                const nextSeri = e.target.value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase()
                setSeri(nextSeri)
                syncComposite(nextSeri, yil, sira)
              }}
              placeholder="ACA"
              className="w-full px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono uppercase text-slate-800 dark:text-slate-200"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-0.5">
            Sıra no
          </label>
          <input
            type="text"
            inputMode="numeric"
            maxLength={SIRA_UZUNLUK}
            value={sira}
            onChange={(e) => {
              const digitsOnly = e.target.value.replace(/\D/g, '')
              setSira(digitsOnly)
              syncComposite(seri, yil, digitsOnly)
            }}
            onBlur={() => {
              if (sira) {
                const padded = sira.padStart(SIRA_UZUNLUK, '0')
                setSira(padded)
                syncComposite(seri, yil, padded)
              }
            }}
            placeholder="1"
            className="w-full px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono text-slate-800 dark:text-slate-200"
          />
        </div>
      </div>

      {/* Kompakt Önizleme + Kopyala */}
      <div className="flex items-center justify-between gap-2 rounded-md bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-800/50 px-2.5 py-1.5">
        <div className="min-w-0 flex items-center gap-1.5">
          <span className="text-[11px] text-slate-500 dark:text-slate-400 shrink-0">Önizleme:</span>
          <span className="text-xs font-mono font-bold text-slate-900 dark:text-slate-100 truncate">
            {displayNo}
          </span>
        </div>
        <button
          type="button"
          disabled={displayNo === '-'}
          onClick={() => void handleCopy()}
          className="shrink-0 py-1 px-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-[11px] font-medium text-slate-700 dark:text-slate-200 flex items-center gap-1 cursor-pointer disabled:opacity-40 transition-colors"
        >
          {copied ? (
            <>
              <Check size={12} className="text-emerald-600" />
              <span>Kopyalandı</span>
            </>
          ) : (
            <>
              <Copy size={12} />
              <span>Kopyala</span>
            </>
          )}
        </button>
      </div>
    </div>
  )
}
