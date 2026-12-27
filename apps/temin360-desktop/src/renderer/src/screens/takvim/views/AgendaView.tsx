import React from 'react'
import { AlertTriangle, Calendar as CalendarIcon, CheckCircle2, Clock } from 'lucide-react'
import { formatCalendarDate, type CalendarEventItem } from '../index.utils'

interface AgendaViewProps {
  groupedListEvents: Array<{ date: string; items: CalendarEventItem[] }>
  todayKey: string
  activeEventId: string | null
  onSelectEvent: (dateKey: string, eventId: string) => void
}

export const AgendaView: React.FC<AgendaViewProps> = ({
  groupedListEvents,
  todayKey,
  activeEventId,
  onSelectEvent
}) => (
  <div className="p-4 space-y-4 max-h-[680px] overflow-y-auto custom-scrollbar">
    {groupedListEvents.length === 0 ? (
      <div className="py-12 text-center text-sm text-slate-400">
        Arama veya filtreye uygun takvim etkinliği bulunamadı.
      </div>
    ) : (
      groupedListEvents.map((group) => (
        <div key={group.date} className="space-y-2">
          <div className="flex items-center gap-2 text-xs font-black text-slate-700 dark:text-slate-200 border-b border-slate-100 dark:border-slate-800 pb-1.5">
            <CalendarIcon className="w-3.5 h-3.5 text-blue-500" />
            <span className="capitalize">{formatCalendarDate(group.date, true)}</span>
            {group.date === todayKey && (
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
                Bugün
              </span>
            )}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {group.items.map((evt) => (
              <button
                key={evt.id}
                type="button"
                onClick={() => onSelectEvent(evt.date, evt.id)}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col gap-1.5 ${
                  activeEventId === evt.id
                    ? 'border-blue-500 bg-blue-50/40 dark:bg-blue-950/20 shadow-xs'
                    : evt.isOverdue
                      ? 'border-rose-300 dark:border-rose-900/60 bg-rose-50/20 hover:border-rose-400'
                      : 'border-slate-200 dark:border-slate-800 hover:border-blue-400'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="font-bold text-xs text-slate-900 dark:text-slate-100 line-clamp-2">
                    {evt.title}
                  </span>
                  <span className="text-[10px] font-mono text-slate-400 shrink-0 flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {evt.time}
                  </span>
                </div>
                <div className="text-[11px] text-slate-500 truncate">
                  <strong className="text-slate-700 dark:text-slate-300">{evt.dosyaNo}</strong> •{' '}
                  {evt.dosyaKonu}
                </div>
                <div className="flex items-center justify-between pt-1">
                  <span
                    className={`text-[9px] px-2 py-0.5 rounded font-bold uppercase border ${evt.typeColor}`}
                  >
                    {evt.typeLabel}
                  </span>
                  {evt.isOverdue ? (
                    <span className="text-[10px] font-bold text-rose-500 flex items-center gap-1">
                      <AlertTriangle className="w-3 h-3" />
                      Süresi Geçti
                    </span>
                  ) : (
                    <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" />
                      Zamanında
                    </span>
                  )}
                </div>
              </button>
            ))}
          </div>
        </div>
      ))
    )}
  </div>
)
