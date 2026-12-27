import React, { useRef, useState, useEffect, useMemo, useCallback } from 'react'
import {
  CalendarDays,
  X,
  Clock,
  Calendar,
  AlertTriangle,
  Download,
  CheckCircle2,
  Maximize2
} from 'lucide-react'
import { useClickOutside } from '@renderer/hooks/useClickOutside'
import { useNavigate } from '@tanstack/react-router'
import { APP_ROUTES } from '../../../constants/routeConstants'
import {
  downloadICalFile,
  fetchCalendarEvents,
  formatCalendarDate,
  type CalendarEventItem
} from '../../../screens/takvim/index.utils'

export type { CalendarEventItem }

export const CalendarSchedulePopover: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false)
  const popoverRef = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()
  const [events, setEvents] = useState<CalendarEventItem[]>([])
  const [loadError, setLoadError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  useClickOutside(popoverRef, () => setIsOpen(false), isOpen)

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        setIsOpen(false)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen])

  const loadScheduleEvents = useCallback(async () => {
    try {
      setLoading(true)
      const result = await fetchCalendarEvents(50)
      setEvents(result.events)
      setLoadError(result.error)
    } catch (err) {
      console.warn('[CalendarPopover] Takvim olayları yüklenemedi:', err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (isOpen) {
      void loadScheduleEvents()
    }
  }, [isOpen, loadScheduleEvents])

  const overdueCount = useMemo(
    () => events.filter((e) => e.isOverdue).length,
    [events]
  )

  const handleOpenFullCalendar = () => {
    setIsOpen(false)
    void navigate({ to: APP_ROUTES.TAKVIM })
  }

  return (
    <div className="relative" ref={popoverRef}>
      {/* Tetikleyici Buton */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={`w-7 h-7 flex items-center justify-center rounded-lg transition-colors cursor-pointer relative ${
          isOpen
            ? 'bg-[#eef3ff] text-[#2d62d7] dark:bg-blue-950/50 dark:text-blue-400 font-bold'
            : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-[#f1f4f9] dark:hover:bg-slate-800'
        }`}
        title="İhale & Süreç Takvimi"
      >
        <CalendarDays className="w-3.5 h-3.5" />
        {overdueCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-rose-500" />
        )}
      </button>

      {/* Açılır Panel */}
      {isOpen && (
        <div
          className="absolute top-full right-0 mt-2 w-[380px] max-w-[calc(100vw-24px)] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden z-[100] animate-in fade-in slide-in-from-top-2 select-none text-left flex flex-col"
          style={{ maxHeight: 'min(540px, calc(100vh - 96px))' }}
        >
          {/* 1. Başlık Çubuğu */}
          <div className="p-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0 bg-slate-50/50 dark:bg-slate-800/30">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                <CalendarDays size={16} />
              </div>
              <div className="min-w-0">
                <h3 className="font-bold text-xs text-slate-900 dark:text-slate-100 truncate">
                  İhale &amp; Termin Takvimi
                </h3>
                <span className="text-[10px] font-semibold text-slate-400">
                  {new Date().getFullYear()} Mali Yılı Dönemi
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <span
                className={`text-[10px] px-2 py-0.5 rounded font-bold uppercase border ${
                  loadError
                    ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-800'
                    : 'bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-800'
                }`}
              >
                {loadError ? 'Hata' : 'Canlı Akış'}
              </span>
              <button
                type="button"
                onClick={handleOpenFullCalendar}
                className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors cursor-pointer"
                title="Detaylı takvim ekranını aç"
              >
                <Maximize2 size={14} />
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                title="Kapat"
              >
                <X size={15} />
              </button>
            </div>
          </div>

          {/* 2. Tıklanabilir Yaklaşan Süreçler Listesi */}
          <div className="flex-1 overflow-y-auto custom-scrollbar p-3 space-y-2 min-h-0">
            {loading && events.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400">
                Takvim yükleniyor...
              </div>
            ) : events.length === 0 ? (
              <div className="py-10 px-4 text-center text-xs text-slate-400">
                {loadError
                  ? 'Dosya kayıtları okunurken bir hata oluştu.'
                  : 'Aktif çalışma alanında takvimde gösterilecek dosya kaydı bulunmuyor.'}
              </div>
            ) : (
              events.map((evt) => (
                <button
                  key={evt.id}
                  type="button"
                  onClick={handleOpenFullCalendar}
                  className={`w-full text-left p-3 rounded-xl border transition-all text-xs bg-white dark:bg-slate-900 shadow-2xs hover:border-blue-400/80 dark:hover:border-blue-500/60 hover:bg-blue-50/30 dark:hover:bg-slate-800/50 flex flex-col gap-1.5 cursor-pointer ${
                    evt.isOverdue
                      ? 'border-rose-300 dark:border-rose-900/60 bg-rose-50/20'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  {/* Üst Satır: Etkinlik Başlığı ve Tarih */}
                  <div className="flex items-start justify-between gap-2 w-full">
                    <div className="font-bold text-slate-900 dark:text-slate-100 truncate flex-1">
                      {evt.title}
                    </div>
                    <div className="flex items-center gap-1 font-bold text-[11px] text-slate-700 dark:text-slate-300 shrink-0">
                      <Calendar size={12} className="text-blue-500" />
                      <span>{formatCalendarDate(evt.date)}</span>
                    </div>
                  </div>

                  {/* Orta Satır: Dosya Numarası, Konu ve Saat */}
                  <div className="flex items-center justify-between text-[11px] text-slate-500 gap-2 w-full">
                    <span className="truncate">
                      Dosya:{' '}
                      <strong className="text-slate-700 dark:text-slate-300">
                        {evt.dosyaNo}
                      </strong>{' '}
                      • {evt.dosyaKonu}
                    </span>
                    <div className="flex items-center gap-1 shrink-0 font-mono text-[10px] text-slate-400">
                      <Clock size={11} />
                      <span>{evt.time}</span>
                    </div>
                  </div>

                  {/* Alt Satır: Süreç Türü Rozeti ve Uyarı */}
                  <div className="flex items-center justify-between pt-1 border-t border-slate-100 dark:border-slate-800/80 w-full">
                    <span
                      className={`text-[9px] px-2 py-0.5 rounded font-bold uppercase border ${evt.typeColor}`}
                    >
                      {evt.typeLabel}
                    </span>

                    {evt.isOverdue ? (
                      <span className="text-[10px] font-bold text-rose-500 flex items-center gap-1">
                        <AlertTriangle size={11} />
                        <span>Süresi Geçti</span>
                      </span>
                    ) : (
                      <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                        <CheckCircle2 size={11} />
                        <span>Zamanında</span>
                      </span>
                    )}
                  </div>
                </button>
              ))
            )}
          </div>

          {/* 3. Alt İşlem Çubuğu */}
          <div className="p-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex items-center justify-between gap-2 text-xs shrink-0 flex-wrap">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-400">
              <span
                className={`w-2 h-2 rounded-full ${overdueCount > 0 ? 'bg-rose-500 animate-pulse' : 'bg-emerald-500'}`}
              />
              <span>
                Geciken: <strong>{overdueCount}</strong>
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleOpenFullCalendar}
                className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold text-[11px] flex items-center gap-1 transition-colors cursor-pointer"
              >
                <Maximize2 size={11} />
                <span>Detaylı Takvim</span>
              </button>
              <button
                type="button"
                onClick={() => downloadICalFile(events)}
                className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold text-[11px] flex items-center gap-1 transition-colors shadow-2xs active:scale-95 cursor-pointer"
                title="Outlook, Google Calendar ve Apple Calendar ile uyumlu takvim dosyası (.ics)"
              >
                <Download size={12} />
                <span>.ics</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
