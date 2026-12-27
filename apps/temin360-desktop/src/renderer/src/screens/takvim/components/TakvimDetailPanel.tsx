import React from 'react'
import { AlertTriangle, CheckCircle2, Clock, Download, FolderOpen } from 'lucide-react'
import {
  downloadICalFile,
  formatCalendarDate,
  type CalendarEventItem
} from '../index.utils'

interface TakvimDetailPanelProps {
  selectedDate: string
  activeDetailEvent: CalendarEventItem | null
  selectedDayEvents: CalendarEventItem[]
  fallbackEvents: CalendarEventItem[]
  onOpenDosya: (evt: CalendarEventItem) => void
  onSelectEvent: (dateKey: string, eventId: string) => void
}

export const TakvimDetailPanel: React.FC<TakvimDetailPanelProps> = ({
  selectedDate,
  activeDetailEvent,
  selectedDayEvents,
  fallbackEvents,
  onOpenDosya,
  onSelectEvent
}) => {
  const listToShow = selectedDayEvents.length > 0 ? selectedDayEvents : fallbackEvents

  return (
    <aside className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs p-4 space-y-4">
      <div className="border-b border-slate-100 dark:border-slate-800 pb-3">
        <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Seçili Gün</p>
        <h3 className="text-sm font-black text-slate-900 dark:text-white capitalize mt-0.5">
          {formatCalendarDate(selectedDate, true)}
        </h3>
      </div>

      {activeDetailEvent && (
        <div className="rounded-xl border border-blue-200/80 dark:border-blue-900/60 bg-blue-50/40 dark:bg-blue-950/20 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span
              className={`text-[10px] px-2 py-0.5 rounded font-bold uppercase border ${activeDetailEvent.typeColor}`}
            >
              {activeDetailEvent.typeLabel}
            </span>
            {activeDetailEvent.isOverdue ? (
              <span className="text-[10px] font-bold text-rose-600 dark:text-rose-400 flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5" />
                Gecikti
              </span>
            ) : (
              <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Zamanında
              </span>
            )}
          </div>

          <h4 className="text-sm font-black text-slate-900 dark:text-white leading-snug">
            {activeDetailEvent.title}
          </h4>

          <div className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
            <div>
              <span className="text-slate-400">Dosya:</span>{' '}
              <strong className="text-slate-800 dark:text-slate-100">
                {activeDetailEvent.dosyaNo}
              </strong>
            </div>
            <div>
              <span className="text-slate-400">Konu:</span> {activeDetailEvent.dosyaKonu}
            </div>
            <div className="flex items-center gap-1.5 font-mono text-[11px] text-slate-500">
              <Clock className="w-3.5 h-3.5" />
              <span>
                {formatCalendarDate(activeDetailEvent.date)} • {activeDetailEvent.time}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 pt-2">
            <button
              type="button"
              onClick={() => onOpenDosya(activeDetailEvent)}
              className="flex-1 h-8 px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <FolderOpen className="w-3.5 h-3.5" />
              Dosyayı Aç
            </button>
            <button
              type="button"
              onClick={() =>
                downloadICalFile(
                  [activeDetailEvent],
                  `etkinlik-${activeDetailEvent.dosyaNo.replace(/[^a-zA-Z0-9_-]/g, '_')}`
                )
              }
              className="h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer transition-colors"
              title="Bu etkinliği takvime (.ics) indir"
            >
              <Download className="w-3.5 h-3.5" />
              .ics
            </button>
          </div>
        </div>
      )}

      <div className="space-y-2">
        <h4 className="text-[11px] font-bold uppercase tracking-wide text-slate-400">
          {selectedDayEvents.length > 0
            ? 'Bu Gündeki Etkinlikler'
            : 'Son Dosya Kayıtları (Geçmiş Dahil)'}
        </h4>
        {listToShow.length === 0 ? (
          <p className="text-xs text-slate-400 py-4 text-center">
            Gösterilecek etkinlik bulunmuyor.
          </p>
        ) : (
          listToShow.map((evt) => (
            <button
              key={evt.id}
              type="button"
              onClick={() => onSelectEvent(evt.date, evt.id)}
              className={`w-full p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                activeDetailEvent?.id === evt.id
                  ? 'border-blue-400 bg-blue-50/40 dark:bg-blue-950/20'
                  : 'border-slate-200/80 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                  {evt.title}
                </span>
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${evt.isOverdue ? 'bg-rose-500' : evt.dotColor}`}
                />
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                {evt.dosyaNo} • {formatCalendarDate(evt.date)} {evt.time}
              </div>
            </button>
          ))
        )}
      </div>
    </aside>
  )
}
