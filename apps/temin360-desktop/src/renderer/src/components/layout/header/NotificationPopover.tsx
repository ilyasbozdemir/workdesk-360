import React, { useRef, useState, useEffect, useCallback, useMemo } from 'react'
import {
  Bell,
  BellOff,
  BellRing,
  X,
  Info,
  CheckCircle,
  AlertCircle,
  Clock,
  CheckCheck,
  FolderOpen,
  RefreshCw,
  AlertTriangle,
  CalendarDays,
  Calendar,
  Maximize2
} from 'lucide-react'
import { useNavigate } from '@tanstack/react-router'
import { formatDate } from '@renderer/utils/formatters'
import { useClickOutside } from '@renderer/hooks/useClickOutside'
import { useWorkspaceStore } from '@renderer/store/workspaceStore'
import { APP_ROUTES } from '../../../constants/routeConstants'
import {
  fetchCalendarEvents,
  formatCalendarDate,
  type CalendarEventItem
} from '../../../screens/takvim/index.utils'

interface NotificationStatus {
  running: boolean
  scanning: boolean
  enabled: boolean
  desktopNotificationsEnabled: boolean
  intervalMs: number
  lastScanAt: string | null
  lastScannedDossiers: number
  lastFindingCount: number
  lastNewAlertsCount: number
  lastError: string | null
  workspaceOpen: boolean
}

type NotifFilter = 'all' | 'unread' | 'error' | 'warning'

function formatShortTime(iso: string | null): string {
  if (!iso) return 'Henüz yok'
  try {
    return new Date(iso).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })
  } catch {
    return iso
  }
}

export const NotificationPopover = React.memo(function NotificationPopover(): React.JSX.Element {
  const [isOpen, setIsOpen] = useState(false)
  const [notifications, setNotifications] = useState<any[]>([])
  const [tasks, setTasks] = useState<any[]>([])
  const [calendarEvents, setCalendarEvents] = useState<CalendarEventItem[]>([])
  const [status, setStatus] = useState<NotificationStatus | null>(null)
  const [scanning, setScanning] = useState(false)
  const [activeTab, setActiveTab] = useState<'notifications' | 'tasks' | 'calendar'>('notifications')
  const [notifFilter, setNotifFilter] = useState<NotifFilter>('all')
  const { setActiveDosyaId } = useWorkspaceStore()
  const navigate = useNavigate()
  const popoverRef = useRef<HTMLDivElement>(null)

  useClickOutside(popoverRef, () => setIsOpen(false), isOpen)

  const loadData = useCallback(async () => {
    try {
      const notifApi = (window.api as any)?.notifications
      const tasksProm = window.api?.workflow
        ? window.api.workflow.getTasks({ status: 'OPEN' })
        : Promise.resolve([])
      const notifsProm = window.api?.workflow
        ? window.api.workflow.getNotifications()
        : Promise.resolve([])
      const statusProm = notifApi?.getStatus ? notifApi.getStatus() : Promise.resolve(null)
      const calendarProm = fetchCalendarEvents(30).catch(() => ({ events: [] as CalendarEventItem[], error: null }))

      const [notifs, tsks, st, calRes] = await Promise.all([
        notifsProm,
        tasksProm,
        statusProm,
        calendarProm
      ])
      setNotifications(Array.isArray(notifs) ? notifs : [])
      setTasks(Array.isArray(tsks) ? tsks : [])
      setCalendarEvents(Array.isArray(calRes?.events) ? calRes.events : [])
      if (st) setStatus(st)
    } catch {
      setNotifications([])
      setTasks([])
      setCalendarEvents([])
    }
  }, [])

  useEffect(() => {
    void loadData()
    const interval = setInterval(() => void loadData(), 30000)

    const ipc = window.electron?.ipcRenderer
    const handleUpdated = (_event: unknown, payload: { status?: NotificationStatus }) => {
      if (payload?.status) setStatus(payload.status)
      void loadData()
    }
    const cleanup = ipc?.on?.('notifications:updated', handleUpdated)

    return () => {
      clearInterval(interval)
      if (typeof cleanup === 'function') {
        cleanup()
      } else {
        ipc?.removeListener?.('notifications:updated', handleUpdated)
      }
    }
  }, [loadData])

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.readAt).length,
    [notifications]
  )
  const criticalUnreadCount = useMemo(
    () => notifications.filter((n) => !n.readAt && n.type === 'error').length,
    [notifications]
  )
  const overdueCalendarCount = useMemo(
    () => calendarEvents.filter((e) => e.isOverdue).length,
    [calendarEvents]
  )
  const openTaskCount = tasks.length
  const totalBadge = unreadCount + openTaskCount

  const visibleNotifications = useMemo(() => {
    if (notifFilter === 'unread') return notifications.filter((n) => !n.readAt)
    if (notifFilter === 'error') return notifications.filter((n) => n.type === 'error')
    if (notifFilter === 'warning') return notifications.filter((n) => n.type === 'warning')
    return notifications
  }, [notifications, notifFilter])

  const handleScanNow = async () => {
    const notifApi = (window.api as any)?.notifications
    if (!notifApi?.scanNow || scanning) return
    setScanning(true)
    try {
      await notifApi.scanNow()
      await loadData()
    } catch (err) {
      console.warn('[NotificationPopover] scan error:', err)
    } finally {
      setScanning(false)
    }
  }

  const handleToggleDesktop = async () => {
    const notifApi = (window.api as any)?.notifications
    if (!notifApi?.updateConfig || !status) return
    try {
      const next = await notifApi.updateConfig({
        desktopNotificationsEnabled: !status.desktopNotificationsEnabled
      })
      if (next) setStatus(next)
    } catch (err) {
      console.warn('[NotificationPopover] config update error:', err)
    }
  }

  const handleMarkAllRead = async () => {
    try {
      if (window.api?.workflow) {
        await window.api.workflow.markAllNotificationsRead()
        await loadData()
      }
    } catch (err) {
      console.warn('[NotificationPopover] mark all read error:', err)
    }
  }

  const handleItemClick = async (item: any) => {
    try {
      if (item.dosyaId && Number(item.dosyaId) > 0) {
        setActiveDosyaId(item.dosyaId)
      }
      if (item.id && !item.readAt && window.api?.workflow) {
        await window.api.workflow.markNotificationRead(item.id)
        await loadData()
      }
      setIsOpen(false)
    } catch (err) {
      console.warn('[NotificationPopover] click error:', err)
    }
  }

  const handleCalendarItemClick = (evt: CalendarEventItem) => {
    if (evt.dosyaId && Number(evt.dosyaId) > 0) {
      setActiveDosyaId(evt.dosyaId)
    }
    setIsOpen(false)
    void navigate({ to: APP_ROUTES.TAKVIM })
  }

  const handleOpenCalendar = () => {
    setIsOpen(false)
    void navigate({ to: APP_ROUTES.TAKVIM })
  }

  const handleOpenNotificationsScreen = () => {
    setIsOpen(false)
    void navigate({ to: APP_ROUTES.BILDIRIMLER })
  }

  const getIcon = (type: string): React.JSX.Element => {
    switch (type) {
      case 'WORKFLOW_COMPLETED':
      case 'success':
        return <CheckCircle className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
      case 'TASK_RETURNED':
      case 'error':
        return <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
      case 'warning':
        return <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
      case 'FINANCE_REVIEW_REQUESTED':
      case 'TASK_ASSIGNED':
        return <Clock className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
      default:
        return <Info className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />
    }
  }

  return (
    <div className="relative" ref={popoverRef}>
      <button
        type="button"
        onClick={(): void => {
          setIsOpen(!isOpen)
          if (!isOpen) void loadData()
        }}
        className="w-7 h-7 flex items-center justify-center text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 transition-colors rounded-lg hover:bg-slate-200/50 dark:hover:bg-slate-800 relative cursor-pointer"
        title="Bildirimler ve Otomatik Dosya İzleme"
      >
        <Bell className="w-3.5 h-3.5" />
        {totalBadge > 0 && (
          <span
            className={`absolute -top-1 -right-1 min-w-[15px] h-[15px] text-white rounded-full text-[9px] font-bold flex items-center justify-center px-0.5 shadow-sm ${
              criticalUnreadCount > 0 ? 'bg-rose-600 animate-pulse' : 'bg-rose-500'
            }`}
          >
            {totalBadge > 99 ? '99+' : totalBadge}
          </span>
        )}
      </button>

      {isOpen && (
        <div
          className="absolute top-full right-0 mt-2 w-[360px] max-w-[calc(100vw-32px)] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden z-[100] animate-in fade-in slide-in-from-top-2 flex flex-col"
          style={{ maxHeight: 'min(540px, calc(100vh - 100px))' }}
        >
          {/* Header */}
          <div className="p-3 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50/70 dark:bg-slate-900/70">
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-bold text-xs text-slate-800 dark:text-slate-200 truncate">
                Bildirim Merkezi
              </span>
              {unreadCount > 0 && (
                <span className="px-1.5 py-0.5 bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300 rounded text-[10px] font-bold shrink-0">
                  {unreadCount} yeni
                </span>
              )}
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleScanNow}
                disabled={scanning || !status?.workspaceOpen}
                className="p-1 rounded-md text-slate-500 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-slate-200/60 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer transition-colors"
                title="Dosyaları şimdi tara"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${scanning ? 'animate-spin text-blue-600' : ''}`} />
              </button>
              <button
                type="button"
                onClick={handleToggleDesktop}
                className={`p-1 rounded-md cursor-pointer transition-colors hover:bg-slate-200/60 dark:hover:bg-slate-800 ${
                  status?.desktopNotificationsEnabled
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-slate-400'
                }`}
                title={
                  status?.desktopNotificationsEnabled
                    ? 'Masaüstü uyarıları açık (kapatmak için tıkla)'
                    : 'Masaüstü uyarıları kapalı (açmak için tıkla)'
                }
              >
                {status?.desktopNotificationsEnabled ? (
                  <BellRing className="w-3.5 h-3.5" />
                ) : (
                  <BellOff className="w-3.5 h-3.5" />
                )}
              </button>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  className="text-[10px] text-blue-600 hover:text-blue-700 dark:text-blue-400 flex items-center gap-0.5 font-semibold px-1 cursor-pointer"
                  title="Tümünü okundu yap"
                >
                  <CheckCheck className="w-3 h-3" />
                  Oku
                </button>
              )}
              <button
                type="button"
                onClick={handleOpenNotificationsScreen}
                className="p-1 rounded-md text-slate-500 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-slate-200/60 dark:hover:bg-slate-800 cursor-pointer transition-colors"
                title="Bildirim Merkezi ekranını aç"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={(): void => setIsOpen(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer p-1"
                title="Kapat"
              >
                <X size={14} />
              </button>
            </div>
          </div>

          {/* Arka Plan İzleme Durum Şeridi */}
          <div className="px-3 py-1.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-950/30 flex items-center justify-between gap-2 text-[10px]">
            <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400 font-medium">
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  status?.running && status?.workspaceOpen
                    ? 'bg-emerald-500 animate-pulse'
                    : 'bg-slate-300 dark:bg-slate-600'
                }`}
              />
              {status?.running && status?.workspaceOpen ? (
                <span>
                  Otomatik izleme aktif • <strong>{status.lastScannedDossiers}</strong> dosya
                </span>
              ) : (
                <span>İzleme için çalışma alanı bekleniyor</span>
              )}
            </div>
            <span className="font-mono text-slate-400 shrink-0">
              Son: {formatShortTime(status?.lastScanAt ?? null)}
            </span>
          </div>

          {/* Tab Seçici */}
          <div className="flex border-b border-slate-100 dark:border-slate-800 text-[11px] bg-slate-50/30 dark:bg-slate-950/20">
            <button
              type="button"
              onClick={() => setActiveTab('notifications')}
              className={`flex-1 py-2 px-1 font-bold text-center border-b-2 transition-all cursor-pointer truncate ${
                activeTab === 'notifications'
                  ? 'border-blue-600 text-blue-600 dark:text-blue-400 bg-white dark:bg-slate-900'
                  : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              Bildirimler ({notifications.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('tasks')}
              className={`flex-1 py-2 px-1 font-bold text-center border-b-2 transition-all cursor-pointer truncate ${
                activeTab === 'tasks'
                  ? 'border-blue-600 text-blue-600 dark:text-blue-400 bg-white dark:bg-slate-900'
                  : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              Görevler ({tasks.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('calendar')}
              className={`flex-1 py-2 px-1 font-bold text-center border-b-2 transition-all cursor-pointer truncate inline-flex items-center justify-center gap-1 ${
                activeTab === 'calendar'
                  ? 'border-blue-600 text-blue-600 dark:text-blue-400 bg-white dark:bg-slate-900'
                  : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
              title="Doğrudan Temin Takvimi"
            >
              <span>Takvim ({calendarEvents.length})</span>
              {overdueCalendarCount > 0 && (
                <span className="w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0" />
              )}
            </button>
          </div>

          {/* Filtre Şeridi (Sadece Bildirimler sekmesinde) */}
          {activeTab === 'notifications' && notifications.length > 0 && (
            <div className="px-2.5 py-1.5 border-b border-slate-100 dark:border-slate-800 flex items-center gap-1 flex-wrap bg-white dark:bg-slate-900">
              {(
                [
                  { id: 'all', label: 'Tümü' },
                  { id: 'unread', label: `Okunmamış (${unreadCount})` },
                  { id: 'error', label: 'Kritik' },
                  { id: 'warning', label: 'Uyarı' }
                ] as Array<{ id: NotifFilter; label: string }>
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setNotifFilter(f.id)}
                  className={`px-2 py-0.5 rounded-full text-[10px] font-semibold transition-colors cursor-pointer ${
                    notifFilter === f.id
                      ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          )}

          {/* Liste İçeriği */}
          <div className="max-h-80 overflow-y-auto custom-scrollbar flex flex-col divide-y divide-slate-100 dark:divide-slate-800/60">
            {activeTab === 'notifications' ? (
              visibleNotifications.length > 0 ? (
                visibleNotifications.map((item, i) => (
                  <div
                    key={`notif-${item.id || i}`}
                    onClick={() => void handleItemClick(item)}
                    className={`p-3 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors flex gap-2.5 cursor-pointer ${
                      !item.readAt ? 'bg-blue-50/40 dark:bg-blue-950/20' : 'opacity-75'
                    }`}
                  >
                    {getIcon(item.type)}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1 mb-0.5">
                        <p
                          className={`text-xs leading-tight truncate ${
                            !item.readAt
                              ? 'font-bold text-slate-900 dark:text-slate-100'
                              : 'font-semibold text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {item.title}
                        </p>
                        {!item.readAt && (
                          <span
                            className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                              item.type === 'error'
                                ? 'bg-rose-600'
                                : item.type === 'warning'
                                  ? 'bg-amber-500'
                                  : 'bg-blue-600'
                            }`}
                          />
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed">
                        {item.message}
                      </p>
                      <div className="flex items-center justify-between mt-1.5 text-[9px] text-slate-400 font-mono">
                        <span>{formatDate(item.createdAt)}</span>
                        {Number(item.dosyaId) > 0 && (
                          <span className="text-blue-600 dark:text-blue-400 flex items-center gap-0.5">
                            <FolderOpen className="w-2.5 h-2.5" />
                            Dosya #{item.dosyaId}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="p-8 text-center text-slate-400 text-xs space-y-2">
                  <p>Bu filtreye uygun bildirim bulunmuyor.</p>
                  {status?.workspaceOpen && (
                    <button
                      type="button"
                      onClick={handleScanNow}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 text-blue-600 hover:bg-blue-100 dark:bg-blue-950/50 dark:text-blue-400 text-[11px] font-semibold cursor-pointer"
                    >
                      <RefreshCw className={`w-3 h-3 ${scanning ? 'animate-spin' : ''}`} />
                      Dosyaları Şimdi Tara
                    </button>
                  )}
                </div>
              )
            ) : activeTab === 'tasks' ? (
              tasks.length > 0 ? (
                tasks.map((task, i) => (
                  <div
                    key={`task-${task.id || i}`}
                    onClick={() => void handleItemClick(task)}
                    className="p-3 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors flex gap-2.5 cursor-pointer"
                  >
                    <Clock className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold text-slate-900 dark:text-slate-100 leading-tight mb-0.5">
                        {task.title}
                      </p>
                      {task.description && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">
                          {task.description}
                        </p>
                      )}
                      <div className="flex items-center justify-between mt-1 text-[9px] text-slate-400 font-mono">
                        <span>Rol: {task.requiredRole || 'Tüm'}</span>
                        {Number(task.dosyaId) > 0 && (
                          <span className="text-blue-600 dark:text-blue-400">
                            Dosya #{task.dosyaId}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="p-8 text-center text-slate-400 text-xs">
                  Bekleyen açık görev bulunmuyor.
                </div>
              )
            ) : calendarEvents.length > 0 ? (
              calendarEvents.map((evt) => (
                <button
                  key={evt.id}
                  type="button"
                  onClick={() => handleCalendarItemClick(evt)}
                  className={`w-full text-left p-3 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors flex gap-2.5 cursor-pointer ${
                    evt.isOverdue ? 'bg-rose-50/30 dark:bg-rose-950/15' : ''
                  }`}
                >
                  <CalendarDays
                    className={`w-4 h-4 shrink-0 mt-0.5 ${
                      evt.isOverdue ? 'text-rose-500' : 'text-blue-500'
                    }`}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 mb-0.5">
                      <p className="text-xs font-bold text-slate-900 dark:text-slate-100 leading-tight truncate">
                        {evt.title}
                      </p>
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-slate-600 dark:text-slate-300 shrink-0">
                        <Calendar className="w-2.5 h-2.5 text-blue-500" />
                        {formatCalendarDate(evt.date)}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      <strong className="text-slate-700 dark:text-slate-300">{evt.dosyaNo}</strong>{' '}
                      • {evt.dosyaKonu}
                    </p>
                    <div className="flex items-center justify-between mt-1.5 gap-2">
                      <span
                        className={`text-[9px] px-1.5 py-0.5 rounded font-bold uppercase border ${evt.typeColor}`}
                      >
                        {evt.typeLabel}
                      </span>
                      {evt.isOverdue ? (
                        <span className="text-[9px] font-bold text-rose-600 dark:text-rose-400 flex items-center gap-0.5">
                          <AlertTriangle className="w-2.5 h-2.5" />
                          Süresi Geçti
                        </span>
                      ) : (
                        <span className="text-[9px] font-mono text-slate-400 flex items-center gap-0.5">
                          <Clock className="w-2.5 h-2.5" />
                          {evt.time}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              ))
            ) : (
              <div className="p-8 text-center text-slate-400 text-xs">
                Doğrudan Temin Takvimi&apos;nde kayıtlı etkinlik bulunmuyor.
              </div>
            )}
          </div>

          {activeTab === 'calendar' ? (
            <div className="px-3 py-2 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex items-center justify-between gap-2 text-[11px] shrink-0">
              <span className="text-slate-600 dark:text-slate-400 font-medium">
                Geciken: <strong className={overdueCalendarCount > 0 ? 'text-rose-600 dark:text-rose-400' : ''}>{overdueCalendarCount}</strong>
              </span>
              <button
                type="button"
                onClick={handleOpenCalendar}
                className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold inline-flex items-center gap-1 transition-colors cursor-pointer"
              >
                <Maximize2 className="w-3 h-3" />
                <span>Doğrudan Temin Takvimi</span>
              </button>
            </div>
          ) : (
            <div className="px-3 py-2 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex items-center justify-between gap-2 text-[11px] shrink-0">
              <span className="text-slate-500 dark:text-slate-400 font-medium">
                Geçmiş &amp; kapattıklarım dahil
              </span>
              <button
                type="button"
                onClick={handleOpenNotificationsScreen}
                className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 font-bold inline-flex items-center gap-1 transition-colors cursor-pointer"
              >
                <Maximize2 className="w-3 h-3" />
                <span>Tüm Bildirimler</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
})
