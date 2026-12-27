import React from 'react'
import { Calendar } from 'lucide-react'
import { formatCalendarDate, type CalendarEventItem } from '../../takvim/index.utils'

interface CalendarBridgeViewProps {
  events: CalendarEventItem[]
  onOpenDosya: (dosyaId?: number | null) => void
}

export const CalendarBridgeView: React.FC<CalendarBridgeViewProps> = ({ events, onOpenDosya }) => (
  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
    {events.length === 0 ? (
      <div className="p-10 text-center text-xs text-slate-400">
        Takvimde görüntülenecek kayıt bulunamadı.
      </div>
    ) : (
      events.map((evt) => (
        <button
          key={evt.id}
          type="button"
          onClick={() => onOpenDosya(evt.dosyaId)}
          className="w-full text-left p-4 hover:bg-slate-50 dark:hover:bg-slate-800/40 flex items-center justify-between gap-4 cursor-pointer transition-colors"
        >
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className={`text-[10px] px-2 py-0.5 rounded font-bold uppercase border ${evt.typeColor}`}
              >
                {evt.typeLabel}
              </span>
              <span className="font-bold text-sm text-slate-900 dark:text-white truncate">
                {evt.title}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              <strong className="text-slate-700 dark:text-slate-300">{evt.dosyaNo}</strong> •{' '}
              {evt.dosyaKonu}
            </p>
          </div>
          <div className="shrink-0 text-right space-y-1">
            <div className="text-xs font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-blue-500" />
              {formatCalendarDate(evt.date)}
            </div>
            <div>
              {evt.isOverdue ? (
                <span className="text-[10px] font-bold text-rose-600 dark:text-rose-400">
                  Süresi Geçti
                </span>
              ) : (
                <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                  Takipte
                </span>
              )}
            </div>
          </div>
        </button>
      ))
    )}
  </div>
)
