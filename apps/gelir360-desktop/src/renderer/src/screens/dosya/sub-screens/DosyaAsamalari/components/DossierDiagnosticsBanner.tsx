import React, { useState } from 'react'
import { AlertTriangle, CheckCircle2, ChevronDown, ChevronUp, Info, X, XCircle } from 'lucide-react'
import {
  useDossierDiagnosticsStore,
  type DiagnosticEkran
} from '@renderer/services/dossier/dossierDiagnosticsService'
import { useWorkspaceStore } from '@renderer/store/workspaceStore'

interface DossierDiagnosticsBannerProps {
  ekran: DiagnosticEkran
}

export const DossierDiagnosticsBanner: React.FC<DossierDiagnosticsBannerProps> = ({ ekran }) => {
  const { activeDosyaId } = useWorkspaceStore()
  const events = useDossierDiagnosticsStore((s) => s.events)
  const clearForScreen = useDossierDiagnosticsStore((s) => s.clearForScreen)
  const [expanded, setExpanded] = useState(false)

  const relevant = events.filter(
    (e) => e.ekran === ekran && (e.dosyaId === null || e.dosyaId === activeDosyaId)
  )

  if (relevant.length === 0) return null

  const latest = relevant[0]
  const hasError = relevant.some((e) => e.seviye === 'HATA')
  const hasWarning = !hasError && relevant.some((e) => e.seviye === 'UYARI')

  const toneClass = hasError
    ? 'bg-rose-50/90 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800/70 text-rose-900 dark:text-rose-200'
    : hasWarning
      ? 'bg-amber-50/90 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800/70 text-amber-900 dark:text-amber-200'
      : 'bg-emerald-50/90 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/70 text-emerald-900 dark:text-emerald-200'

  return (
    <div className={`rounded-xl border px-3 py-2 text-xs transition-all ${toneClass}`}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {hasError ? (
            <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
          ) : hasWarning ? (
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          )}
          <span className="font-bold truncate">
            Neler Oldu? ({relevant.length}): {latest.baslik}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white/70 dark:bg-slate-900/60 border border-current/15 text-[11px] font-semibold cursor-pointer"
          >
            {expanded ? (
              <>
                <span>Gizle</span>
                <ChevronUp className="w-3 h-3" />
              </>
            ) : (
              <>
                <span>Detay</span>
                <ChevronDown className="w-3 h-3" />
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => clearForScreen(activeDosyaId ?? null, ekran)}
            title="Bildirimi temizle"
            className="p-1 rounded-lg hover:bg-white/60 dark:hover:bg-slate-900/50 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {expanded && (
        <div className="mt-2 pt-2 border-t border-current/15 space-y-1.5">
          {relevant.map((ev) => (
            <div
              key={ev.id}
              className="flex items-start gap-2 text-[11px] bg-white/60 dark:bg-slate-900/50 rounded-lg px-2.5 py-1.5"
            >
              <Info className="w-3.5 h-3.5 mt-0.5 shrink-0 opacity-70" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold">
                    [{ev.seviye}] {ev.baslik}
                  </span>
                  <span className="text-[10px] opacity-70 shrink-0">
                    {new Date(ev.tarih).toLocaleTimeString('tr-TR')}
                  </span>
                </div>
                {ev.detay && <p className="opacity-85 mt-0.5">{ev.detay}</p>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
