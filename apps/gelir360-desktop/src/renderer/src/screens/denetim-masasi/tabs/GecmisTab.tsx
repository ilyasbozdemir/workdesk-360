import React, { useMemo, useState } from 'react'
import { AlertTriangle, History, Printer, Send } from 'lucide-react'
import type { DistributionRecord } from '../../../services/print/DistributionService'
import type { PrintJobRecord } from '../../../services/print/PrinterPreferenceService'
import { useDossierDiagnosticsStore } from '../../../services/dossier/dossierDiagnosticsService'

interface GecmisTabProps {
  activeDosyaId: number | null
  jobHistory: PrintJobRecord[]
  distributions: DistributionRecord[]
}

export const GecmisTab: React.FC<GecmisTabProps> = ({
  activeDosyaId,
  jobHistory,
  distributions
}) => {
  const diagnosticEvents = useDossierDiagnosticsStore((s) => s.events)
  const [onlyActiveDosya, setOnlyActiveDosya] = useState(Boolean(activeDosyaId))

  const visibleJobs = useMemo(() => {
    if (!onlyActiveDosya || !activeDosyaId) return jobHistory
    return jobHistory.filter((j) => j.dosyaId === activeDosyaId)
  }, [jobHistory, onlyActiveDosya, activeDosyaId])

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
        <div className="text-xs font-extrabold flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Printer className="w-4 h-4 text-blue-500" />
            <span>Yazdırma Kuyruğu &amp; İşlem Geçmişi ({visibleJobs.length})</span>
          </div>
          {activeDosyaId && (
            <button
              type="button"
              onClick={() => setOnlyActiveDosya((v) => !v)}
              className="px-2 py-0.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[10px] font-bold cursor-pointer"
            >
              {onlyActiveDosya ? 'Aktif Dosya' : 'Tüm Dosyalar'}
            </button>
          )}
        </div>
        {visibleJobs.length === 0 ? (
          <p className="text-xs text-slate-400 italic">Henüz yazdırma kaydı yok.</p>
        ) : (
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {visibleJobs.map((j) => (
              <div
                key={j.jobId}
                className="p-2.5 rounded-xl border border-slate-100 dark:border-slate-800 text-xs flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="font-bold truncate">{j.belgeAdi}</div>
                  <div className="text-[11px] text-slate-500">
                    {j.dosyaId ? `Dosya #${j.dosyaId} · ` : ''}
                    {j.yazici} · {j.nusha} nüsha ·{' '}
                    {new Date(j.islemZamani).toLocaleString('tr-TR')}
                    {j.reprintCount > 0 && ` · Tekrar: ${j.reprintCount}`}
                  </div>
                </div>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                    j.durum === 'spooler_submitted'
                      ? 'bg-emerald-50 text-emerald-700'
                      : j.durum === 'failed'
                        ? 'bg-rose-50 text-rose-700'
                        : 'bg-amber-50 text-amber-700'
                  }`}
                >
                  {j.durum === 'spooler_submitted'
                    ? 'Spooler’a İletildi'
                    : j.durum === 'failed'
                      ? 'Başarısız'
                      : 'Bekliyor'}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
        <div className="text-xs font-extrabold flex items-center gap-2">
          <Send className="w-4 h-4 text-indigo-500" />
          <span>Dağıtım &amp; Gönderim Geçmişi ({distributions.length})</span>
        </div>
        {distributions.length === 0 ? (
          <p className="text-xs text-slate-400 italic">Henüz dağıtım kaydı yok.</p>
        ) : (
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {distributions.map((d) => (
              <div
                key={d.id}
                className="p-2.5 rounded-xl border border-slate-100 dark:border-slate-800 text-xs flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="font-bold truncate">
                    {d.belgeAdi} → {d.aliciAdi}
                  </div>
                  <div className="text-[11px] text-slate-500 flex items-center gap-1">
                    <History className="w-3 h-3" />
                    <span>
                      {d.belgeAdedi} adet · {d.kanal} ·{' '}
                      {new Date(d.gonderimTarihi).toLocaleString('tr-TR')}
                    </span>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-bold shrink-0">
                  {d.durum}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
        <div className="text-xs font-extrabold flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-500" />
          <span>Otomatik Onarım &amp; Hata Günlüğü ({diagnosticEvents.length})</span>
        </div>
        {diagnosticEvents.length === 0 ? (
          <p className="text-xs text-slate-400 italic">Henüz kaydedilmiş onarım veya hata olayı yok.</p>
        ) : (
          <div className="space-y-2 max-h-80 overflow-y-auto">
            {diagnosticEvents.map((ev) => (
              <div
                key={ev.id}
                className="p-2.5 rounded-xl border border-slate-100 dark:border-slate-800 text-xs flex items-start justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="font-bold">
                    [{ev.ekran.toUpperCase()}] {ev.baslik}
                  </div>
                  {ev.detay && <div className="text-[11px] text-slate-500 mt-0.5">{ev.detay}</div>}
                  <div className="text-[10px] text-slate-400 mt-0.5">
                    {ev.dosyaId ? `Dosya #${ev.dosyaId} · ` : ''}
                    {new Date(ev.tarih).toLocaleString('tr-TR')}
                  </div>
                </div>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                    ev.seviye === 'ONARILDI'
                      ? 'bg-emerald-50 text-emerald-700'
                      : ev.seviye === 'HATA'
                        ? 'bg-rose-50 text-rose-700'
                        : 'bg-amber-50 text-amber-700'
                  }`}
                >
                  {ev.seviye}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
