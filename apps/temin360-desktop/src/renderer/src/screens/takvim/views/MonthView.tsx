import React from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { WEEKDAYS_TR, type CalendarEventItem, type MonthCell } from '../index.utils'

interface MonthViewProps {
  monthLabel: string
  monthCells: MonthCell[]
  eventsByDate: Map<string, CalendarEventItem[]>
  todayKey: string
  selectedDate: string
  onPrevMonth: () => void
  onNextMonth: () => void
  onSelectDateAndEvent: (dateKey: string, eventId: string | null) => void
}

export const MonthView: React.FC<MonthViewProps> = ({
  monthLabel,
  monthCells,
  eventsByDate,
  todayKey,
  selectedDate,
  onPrevMonth,
  onNextMonth,
  onSelectDateAndEvent
}) => (
  <>
    <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
      <button
        type="button"
        onClick={onPrevMonth}
        className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        aria-label="Önceki Ay"
      >
        <ChevronLeft className="w-4 h-4" />
      </button>
      <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-white capitalize">
        {monthLabel}
      </h2>
      <button
        type="button"
        onClick={onNextMonth}
        className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        aria-label="Sonraki Ay"
      >
        <ChevronRight className="w-4 h-4" />
      </button>
    </div>

    <div className="grid grid-cols-7 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40">
      {WEEKDAYS_TR.map((dayName) => (
        <div
          key={dayName}
          className="py-2 text-center text-[11px] font-bold text-slate-500 dark:text-slate-400"
        >
          {dayName}
        </div>
      ))}
    </div>

    <div className="grid grid-cols-7 divide-x divide-y divide-slate-100 dark:divide-slate-800/80">
      {monthCells.map((cell) => {
        const dayItems = eventsByDate.get(cell.dateKey) ?? []
        const isToday = cell.dateKey === todayKey
        const isSelected = cell.dateKey === selectedDate
        const hasOverdue = dayItems.some((e) => e.isOverdue)

        return (
          <button
            key={cell.dateKey}
            type="button"
            onClick={() => onSelectDateAndEvent(cell.dateKey, dayItems[0]?.id ?? null)}
            className={`min-h-[68px] sm:min-h-[92px] lg:min-h-[108px] p-1.5 sm:p-2 text-left flex flex-col gap-1 transition-colors cursor-pointer ${
              !cell.inMonth
                ? 'bg-slate-50/60 dark:bg-slate-950/40 text-slate-400'
                : 'bg-white dark:bg-slate-900 hover:bg-blue-50/40 dark:hover:bg-slate-800/50'
            } ${isSelected ? 'ring-2 ring-inset ring-blue-500 bg-blue-50/30 dark:bg-blue-950/20' : ''}`}
          >
            <div className="flex items-center justify-between w-full">
              <span
                className={`text-xs font-bold w-6 h-6 rounded-full flex items-center justify-center ${
                  isToday
                    ? 'bg-blue-600 text-white'
                    : cell.inMonth
                      ? 'text-slate-800 dark:text-slate-200'
                      : 'text-slate-400'
                }`}
              >
                {cell.day}
              </span>
              {hasOverdue && (
                <span
                  className="w-2 h-2 rounded-full bg-rose-500 animate-pulse"
                  title="Geciken işlem var"
                />
              )}
            </div>

            {dayItems.length > 0 && (
              <div className="flex sm:hidden items-center gap-1 flex-wrap mt-auto">
                {dayItems.slice(0, 4).map((evt) => (
                  <span
                    key={evt.id}
                    className={`w-2 h-2 rounded-full ${evt.isOverdue ? 'bg-rose-500' : evt.dotColor}`}
                  />
                ))}
                {dayItems.length > 4 && (
                  <span className="text-[9px] font-bold text-slate-500">
                    +{dayItems.length - 4}
                  </span>
                )}
              </div>
            )}

            <div className="hidden sm:flex flex-col gap-1 w-full overflow-hidden">
              {dayItems.slice(0, 2).map((evt) => (
                <div
                  key={evt.id}
                  onClick={(e) => {
                    e.stopPropagation()
                    onSelectDateAndEvent(cell.dateKey, evt.id)
                  }}
                  className={`px-1.5 py-0.5 rounded text-[10px] font-semibold truncate border ${
                    evt.isOverdue
                      ? 'bg-rose-500/10 text-rose-700 border-rose-500/30 dark:text-rose-300'
                      : evt.typeColor
                  }`}
                  title={`${evt.dosyaNo} — ${evt.title}`}
                >
                  {evt.dosyaNo} · {evt.title}
                </div>
              ))}
              {dayItems.length > 2 && (
                <span className="text-[10px] font-bold text-slate-500 px-1">
                  +{dayItems.length - 2} etkinlik daha
                </span>
              )}
            </div>
          </button>
        )
      })}
    </div>
  </>
)
