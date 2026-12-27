import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import {
  AlertCircle,
  AlertTriangle,
  Bell,
  Calendar,
  CalendarDays,
  CheckCheck,
  CheckCircle2,
  Clock,
  FolderOpen,
  Info,
  RefreshCw,
  Search,
  ShieldAlert
} from 'lucide-react'
import { APP_ROUTES } from '../../constants/routeConstants'
import { useWorkspaceStore } from '../../store/workspaceStore'
import { formatDate } from '../../utils/formatters'
import {
  fetchCalendarEvents,
  formatCalendarDate,
  type CalendarEventItem
} from '../takvim/index.utils'

interface NotificationRecord {
  id: string
  taskId?: string | null
  dosyaId?: number | null
  userId?: string | null
  title: string
  message: string
  type: string
  channel?: string
  readAt?: string | null
  createdAt?: string | null
}

interface NotificationStatus {
  running: boolean
  workspaceOpen: boolean
  lastScannedDossiers: number
  lastScanAt: string | null
}

type ScreenFilter = 'all' | 'active' | 'closed' | 'error' | 'warning' | 'ekap' | 'calendar'

function isEkapNotification(n: NotificationRecord): boolean {
  const hay = `${n.id} ${n.title} ${n.message}`.toLocaleLowerCase('tr-TR')
  return hay.includes('ekap') || hay.includes('dtn')
}

function getCategoryLabel(n: NotificationRecord): string {
  if (n.id.startsWith('scan:missing_ekap_notification')) return 'EKAP Bildirim'
  if (n.id.startsWith('scan:missing_ekap_dtn')) return 'EKAP / DTN'
  if (n.id.startsWith('scan:overdue_delivery') || n.id.startsWith('scan:upcoming_delivery')) {
    return 'Teslim Tarihi'
  }
  if (n.id.startsWith('scan:overdue_offer') || n.id.startsWith('scan:upcoming_offer')) {
    return 'Son Teklif'
  }
  if (n.id.startsWith('scan:duplicate_fatura')) return 'Mükerrer Fatura'
  if (n.id.startsWith('scan:missing_')) return 'Eksik Veri'
  if (n.id.startsWith('scan:stale_dossier')) return 'Bekleyen Dosya'
  return 'Süreç Bildirimi'
}

export default function BildirimlerScreen(): React.JSX.Element {
  const navigate = useNavigate()
  const { setActiveDosyaId } = useWorkspaceStore()

  const [notifications, setNotifications] = useState<NotificationRecord[]>([])
  const [calendarEvents, setCalendarEvents] = useState<CalendarEventItem[]>([])
  const [status, setStatus] = useState<NotificationStatus | null>(null)
  const [loading, setLoading] = useState(true)
  const [scanning, setScanning] = useState(false)
  const [filter, setFilter] = useState<ScreenFilter>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const loadAll = useCallback(async () => {
    setLoading(true)
    try {
      const notifApi = (window.api as any)?.notifications
      const [notifs, calRes, st] = await Promise.all([
        window.api?.workflow ? window.api.workflow.getNotifications() : Promise.resolve([]),
        fetchCalendarEvents(500).catch(() => ({ events: [] as CalendarEventItem[], error: null })),
        notifApi?.getStatus ? notifApi.getStatus() : Promise.resolve(null)
      ])
      const list = Array.isArray(notifs) ? (notifs as NotificationRecord[]) : []
      setNotifications(list)
      setCalendarEvents(Array.isArray(calRes?.events) ? calRes.events : [])
      if (st) setStatus(st)
      setSelectedId((prev) => prev ?? list[0]?.id ?? null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadAll()
  }, [loadAll])

  const stats = useMemo(() => {
    const total = notifications.length
    const active = notifications.filter((n) => !n.readAt).length
    const closed = notifications.filter((n) => Boolean(n.readAt)).length
    const critical = notifications.filter(
      (n) => !n.readAt && (n.type === 'error' || n.type === 'warning')
    ).length
    const ekap = notifications.filter((n) => isEkapNotification(n)).length
    return { total, active, closed, critical, ekap }
  }, [notifications])

  const filteredNotifications = useMemo(() => {
    const q = searchQuery.trim().toLocaleLowerCase('tr-TR')
    return notifications.filter((n) => {
      if (filter === 'active' && n.readAt) return false
      if (filter === 'closed' && !n.readAt) return false
      if (filter === 'error' && n.type !== 'error') return false
      if (filter === 'warning' && n.type !== 'warning') return false
      if (filter === 'ekap' && !isEkapNotification(n)) return false
      if (!q) return true
      return (
        n.title.toLocaleLowerCase('tr-TR').includes(q) ||
        n.message.toLocaleLowerCase('tr-TR').includes(q) ||
        String(n.dosyaId ?? '').includes(q)
      )
    })
  }, [notifications, filter, searchQuery])

  const filteredCalendar = useMemo(() => {
    const q = searchQuery.trim().toLocaleLowerCase('tr-TR')
    if (!q) return calendarEvents
    return calendarEvents.filter(
      (e) =>
        e.title.toLocaleLowerCase('tr-TR').includes(q) ||
        e.dosyaNo.toLocaleLowerCase('tr-TR').includes(q) ||
        e.dosyaKonu.toLocaleLowerCase('tr-TR').includes(q) ||
        e.typeLabel.toLocaleLowerCase('tr-TR').includes(q)
    )
  }, [calendarEvents, searchQuery])

  const selectedNotification = useMemo(
    () =>
      filteredNotifications.find((n) => n.id === selectedId) ??
      filteredNotifications[0] ??
      null,
    [filteredNotifications, selectedId]
  )

  const handleScanNow = async () => {
    const notifApi = (window.api as any)?.notifications
    if (!notifApi?.scanNow || scanning) return
    setScanning(true)
    try {
      await notifApi.scanNow()
      await loadAll()
    } finally {
      setScanning(false)
    }
  }

  const handleMarkRead = async (id: string) => {
    if (!window.api?.workflow) return
    await window.api.workflow.markNotificationRead(id)
    await loadAll()
  }

  const handleMarkAllRead = async () => {
    if (!window.api?.workflow) return
    await window.api.workflow.markAllNotificationsRead()
    await loadAll()
  }

  const openDosya = (dosyaId?: number | null) => {
    if (!dosyaId || Number(dosyaId) <= 0) return
    setActiveDosyaId(Number(dosyaId))
    void navigate({ to: APP_ROUTES.DOSYA_DETAY_MERKEZI })
  }

  const renderIcon = (type: string) => {
    switch (type) {
      case 'error':
      case 'TASK_RETURNED':
        return <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
      case 'warning':
      case 'TASK_ASSIGNED':
        return <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
      case 'success':
      case 'WORKFLOW_COMPLETED':
        return <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
      default:
        return <Info className="w-4 h-4 text-blue-500 shrink-0" />
    }
  }

  return (
    <div className="p-4 sm:p-6 space-y-4 max-w-[1600px] mx-auto">
      {/* Başlık */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-blue-600/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <Bell className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white truncate">
                Bildirim Merkezi
              </h1>
              <span className="text-[10px] px-2 py-0.5 rounded-full font-bold uppercase border bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800">
                {status?.running && status?.workspaceOpen ? 'Canlı İzleme' : 'Geçmiş & Kayıt'}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Aktif uyarılar, EKAP/DTN sorumlulukları, kapattığınız bildirimler ve takvim kayıtları tek ekranda
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => void navigate({ to: APP_ROUTES.TAKVIM })}
            className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <CalendarDays className="w-3.5 h-3.5 text-blue-500" />
            <span>Doğrudan Temin Takvimi</span>
          </button>
          <button
            type="button"
            onClick={handleScanNow}
            disabled={scanning}
            className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${scanning ? 'animate-spin' : ''}`} />
            <span>Şimdi Tara</span>
          </button>
          {stats.active > 0 && (
            <button
              type="button"
              onClick={handleMarkAllRead}
              className="h-9 px-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm cursor-pointer transition-colors"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              <span>Tümünü Kapat / Oku</span>
            </button>
          )}
        </div>
      </header>

      {/* Özet Kartları */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
            Toplam Kayıt (Geçmiş Dahil)
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-1">
            {stats.total}
          </div>
        </div>
        <div className="rounded-2xl border border-blue-200 dark:border-blue-900/50 bg-blue-50/40 dark:bg-blue-950/20 p-4">
          <div className="text-[11px] font-bold text-blue-700 dark:text-blue-400">
            Açık / Okunmamış
          </div>
          <div className="text-2xl font-black text-blue-700 dark:text-blue-400 mt-1">
            {stats.active}
          </div>
        </div>
        <div className="rounded-2xl border border-rose-200 dark:border-rose-900/50 bg-rose-50/40 dark:bg-rose-950/20 p-4">
          <div className="text-[11px] font-bold text-rose-700 dark:text-rose-400 inline-flex items-center gap-1">
            <ShieldAlert className="w-3.5 h-3.5" />
            Kritik &amp; Uyarı
          </div>
          <div className="text-2xl font-black text-rose-700 dark:text-rose-400 mt-1">
            {stats.critical}
          </div>
        </div>
        <div className="rounded-2xl border border-emerald-200 dark:border-emerald-900/50 bg-emerald-50/40 dark:bg-emerald-950/20 p-4">
          <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
            Kapattıklarım / Okunan
          </div>
          <div className="text-2xl font-black text-emerald-700 dark:text-emerald-400 mt-1">
            {stats.closed}
          </div>
        </div>
      </section>

      {/* Arama ve Filtre Çubuğu */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Bildirim başlığı, mesaj veya dosya no ara..."
            className="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
          />
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {(
            [
              { id: 'all', label: `Tümü (${stats.total})` },
              { id: 'active', label: `Açık (${stats.active})` },
              { id: 'closed', label: `Kapattıklarım (${stats.closed})` },
              { id: 'ekap', label: `EKAP / DTN (${stats.ekap})` },
              { id: 'error', label: 'Kritik' },
              { id: 'warning', label: 'Uyarı' },
              { id: 'calendar', label: `Takvim (${calendarEvents.length})` }
            ] as Array<{ id: ScreenFilter; label: string }>
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`h-7 px-2.5 rounded-full text-[11px] font-bold border transition-colors cursor-pointer ${
                filter === f.id
                  ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </section>

      {/* İçerik Alanı */}
      {filter === 'calendar' ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
          {filteredCalendar.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-400">
              Takvimde görüntülenecek kayıt bulunamadı.
            </div>
          ) : (
            filteredCalendar.map((evt) => (
              <button
                key={evt.id}
                type="button"
                onClick={() => openDosya(evt.dosyaId)}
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
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Sol: Liste */}
          <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            {loading ? (
              <div className="p-10 text-center text-xs text-slate-400">
                Bildirimler yükleniyor...
              </div>
            ) : filteredNotifications.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-400">
                Seçili filtreye uygun bildirim kaydı bulunmuyor.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[600px] overflow-y-auto custom-scrollbar">
                {filteredNotifications.map((item) => {
                  const selected = selectedNotification?.id === item.id
                  const isClosed = Boolean(item.readAt)
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedId(item.id)}
                      className={`w-full text-left p-3.5 flex gap-3 transition-colors cursor-pointer ${
                        selected
                          ? 'bg-blue-50/70 dark:bg-blue-950/30'
                          : isClosed
                            ? 'opacity-75 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <div className="mt-0.5">{renderIcon(item.type)}</div>
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                            {item.title}
                          </span>
                          <span
                            className={`text-[9px] px-1.5 py-0.5 rounded font-bold uppercase shrink-0 ${
                              isClosed
                                ? 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                                : 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300'
                            }`}
                          >
                            {isClosed ? 'Kapattım' : 'Açık'}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">
                          {item.message}
                        </p>
                        <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono">
                          <span>{getCategoryLabel(item)}</span>
                          <span>{item.createdAt ? formatDate(item.createdAt) : ''}</span>
                        </div>
                      </div>
                    </button>
                  )
                })}
              </div>
            )}
          </div>

          {/* Sağ: Detay Paneli */}
          <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 h-fit sticky top-4 space-y-4">
            {selectedNotification ? (
              <>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div className="mt-0.5">{renderIcon(selectedNotification.type)}</div>
                    <div className="min-w-0">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                        {getCategoryLabel(selectedNotification)}
                      </span>
                      <h2 className="text-sm font-black text-slate-900 dark:text-white leading-snug mt-0.5">
                        {selectedNotification.title}
                      </h2>
                    </div>
                  </div>
                  <span
                    className={`text-[10px] px-2 py-0.5 rounded-full font-bold shrink-0 ${
                      selectedNotification.readAt
                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                        : 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
                    }`}
                  >
                    {selectedNotification.readAt ? 'Kapattım / Okundu' : 'Açık / Takipte'}
                  </span>
                </div>

                <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-slate-800 p-3.5 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  {selectedNotification.message}
                </div>

                <dl className="grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded-xl border border-slate-100 dark:border-slate-800 p-2.5">
                    <dt className="text-[10px] font-semibold text-slate-400">Oluşturulma</dt>
                    <dd className="font-bold text-slate-800 dark:text-slate-200 mt-0.5 inline-flex items-center gap-1">
                      <Clock className="w-3 h-3 text-slate-400" />
                      {selectedNotification.createdAt
                        ? formatDate(selectedNotification.createdAt)
                        : '—'}
                    </dd>
                  </div>
                  <div className="rounded-xl border border-slate-100 dark:border-slate-800 p-2.5">
                    <dt className="text-[10px] font-semibold text-slate-400">Kapatılma / Okunma</dt>
                    <dd className="font-bold text-slate-800 dark:text-slate-200 mt-0.5">
                      {selectedNotification.readAt
                        ? formatDate(selectedNotification.readAt)
                        : 'Henüz kapatılmadı'}
                    </dd>
                  </div>
                </dl>

                <div className="flex items-center gap-2 flex-wrap pt-2 border-t border-slate-100 dark:border-slate-800">
                  {Number(selectedNotification.dosyaId) > 0 && (
                    <button
                      type="button"
                      onClick={() => openDosya(selectedNotification.dosyaId)}
                      className="h-9 px-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <FolderOpen className="w-3.5 h-3.5" />
                      <span>Dosyayı Aç (#{selectedNotification.dosyaId})</span>
                    </button>
                  )}
                  {!selectedNotification.readAt && (
                    <button
                      type="button"
                      onClick={() => void handleMarkRead(selectedNotification.id)}
                      className="h-9 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <CheckCheck className="w-3.5 h-3.5 text-emerald-500" />
                      <span>Okundu / Kapat</span>
                    </button>
                  )}
                </div>
              </>
            ) : (
              <div className="py-12 text-center text-xs text-slate-400">
                Detaylarını görmek için soldan bir bildirim seçin.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
