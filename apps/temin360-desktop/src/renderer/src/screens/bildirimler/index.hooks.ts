import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { APP_ROUTES } from '../../constants/routeConstants'
import { useWorkspaceStore } from '../../store/workspaceStore'
import { useTabStore } from '../../store/tabStore'
import { fetchCalendarEvents, type CalendarEventItem } from '../takvim/index.utils'
import {
  isEkapNotification,
  parseInitialBildirimParams,
  type BildirimTabFilter,
  type NotificationRecord,
  type NotificationStatus
} from './index.utils'

export function useBildirimlerScreen() {
  const navigate = useNavigate()
  const { setActiveDosyaId } = useWorkspaceStore()
  const addTab = useTabStore((s) => s.addTab)

  const initial = useMemo(() => parseInitialBildirimParams(), [])

  const [notifications, setNotifications] = useState<NotificationRecord[]>([])
  const [calendarEvents, setCalendarEvents] = useState<CalendarEventItem[]>([])
  const [status, setStatus] = useState<NotificationStatus | null>(null)
  const [loading, setLoading] = useState(true)
  const [scanning, setScanning] = useState(false)
  const [filter, setFilter] = useState<BildirimTabFilter>(initial.tab)
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(initial.id)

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

  // URL query (?tab=...&id=...) değişimlerinde görünümü ve seçili bildirimi eşitle
  useEffect(() => {
    const syncFromUrl = () => {
      const next = parseInitialBildirimParams()
      if (next.tab) setFilter(next.tab)
      if (next.id) setSelectedId(next.id)
    }
    window.addEventListener('hashchange', syncFromUrl)
    return () => window.removeEventListener('hashchange', syncFromUrl)
  }, [])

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

  const handleUpdateConfig = async (partial: Record<string, boolean>) => {
    const notifApi = (window.api as any)?.notifications
    if (!notifApi?.updateConfig) return
    const next = await notifApi.updateConfig(partial)
    if (next) setStatus(next)
  }

  const openDosya = (dosyaId?: number | null) => {
    if (!dosyaId || Number(dosyaId) <= 0) return
    setActiveDosyaId(Number(dosyaId))
    void navigate({ to: APP_ROUTES.DOSYA_DETAY_MERKEZI })
  }

  const openTakvim = () => {
    void navigate({ to: APP_ROUTES.TAKVIM })
  }

  const openSettings = () => {
    addTab(APP_ROUTES.AYARLAR)
    void navigate({ to: APP_ROUTES.AYARLAR as any, search: { tab: 'genel' } as any })
  }

  return {
    status,
    loading,
    scanning,
    filter,
    setFilter,
    searchQuery,
    setSearchQuery,
    stats,
    calendarCount: calendarEvents.length,
    filteredNotifications,
    filteredCalendar,
    selectedNotification,
    setSelectedId,
    handleScanNow,
    handleMarkRead,
    handleMarkAllRead,
    handleUpdateConfig,
    openDosya,
    openTakvim,
    openSettings
  }
}
