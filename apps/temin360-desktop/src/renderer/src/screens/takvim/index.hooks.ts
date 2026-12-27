import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { APP_ROUTES } from '../../constants/routeConstants'
import { useWorkspaceStore } from '../../store/workspaceStore'
import {
  fetchCalendarEvents,
  getMonthCells,
  getTodayIsoDate,
  type CalendarEventItem,
  type CalendarFilterMode,
  type CalendarViewMode
} from './index.utils'

export function useTakvimScreen() {
  const navigate = useNavigate()
  const { setActiveDosyaId } = useWorkspaceStore()

  const todayKey = useMemo(() => getTodayIsoDate(), [])
  const now = useMemo(() => new Date(), [])

  const [events, setEvents] = useState<CalendarEventItem[]>([])
  const [loadError, setLoadError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const [viewMode, setViewMode] = useState<CalendarViewMode>('month')
  const [filterMode, setFilterMode] = useState<CalendarFilterMode>('all')
  const [searchQuery, setSearchQuery] = useState('')

  const [cursorYear, setCursorYear] = useState(now.getFullYear())
  const [cursorMonth, setCursorMonth] = useState(now.getMonth())
  const [selectedDate, setSelectedDate] = useState<string>(todayKey)
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null)

  const loadEvents = useCallback(async () => {
    setLoading(true)
    const result = await fetchCalendarEvents(500)
    setEvents(result.events)
    setLoadError(result.error)
    setLoading(false)

    const currentMonthPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
    const hasCurrentMonthEvent = result.events.some((e) =>
      e.date.startsWith(currentMonthPrefix)
    )
    if (!hasCurrentMonthEvent && result.events.length > 0) {
      const latest = result.events[0]
      const dt = new Date(`${latest.date}T12:00:00`)
      if (!Number.isNaN(dt.getTime())) {
        setCursorYear(dt.getFullYear())
        setCursorMonth(dt.getMonth())
        setSelectedDate(latest.date)
        setSelectedEventId(latest.id)
      }
    }
  }, [now])

  useEffect(() => {
    void loadEvents()
  }, [loadEvents])

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLocaleLowerCase('tr-TR')
    return events.filter((e) => {
      if (filterMode === 'overdue' && !e.isOverdue) return false
      if (filterMode !== 'all' && filterMode !== 'overdue' && e.type !== filterMode) {
        return false
      }
      if (!q) return true
      return (
        e.title.toLocaleLowerCase('tr-TR').includes(q) ||
        e.dosyaNo.toLocaleLowerCase('tr-TR').includes(q) ||
        e.dosyaKonu.toLocaleLowerCase('tr-TR').includes(q) ||
        e.typeLabel.toLocaleLowerCase('tr-TR').includes(q)
      )
    })
  }, [events, filterMode, searchQuery])

  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarEventItem[]>()
    for (const evt of filteredEvents) {
      const list = map.get(evt.date) ?? []
      list.push(evt)
      map.set(evt.date, list)
    }
    return map
  }, [filteredEvents])

  const stats = useMemo(() => {
    const total = events.length
    const overdue = events.filter((e) => e.isOverdue).length
    const monthPrefix = `${cursorYear}-${String(cursorMonth + 1).padStart(2, '0')}`
    const thisMonth = events.filter((e) => e.date.startsWith(monthPrefix)).length

    const todayMs = new Date(`${todayKey}T00:00:00Z`).getTime()
    const upcoming = events.filter((e) => {
      const ms = new Date(`${e.date}T00:00:00Z`).getTime()
      const diff = Math.round((ms - todayMs) / 86_400_000)
      return !e.isOverdue && diff >= 0 && diff <= 7
    }).length

    return { total, overdue, thisMonth, upcoming }
  }, [events, cursorYear, cursorMonth, todayKey])

  const monthCells = useMemo(
    () => getMonthCells(cursorYear, cursorMonth),
    [cursorYear, cursorMonth]
  )

  const monthLabel = useMemo(() => {
    return new Date(cursorYear, cursorMonth, 1).toLocaleDateString('tr-TR', {
      month: 'long',
      year: 'numeric'
    })
  }, [cursorYear, cursorMonth])

  const selectedDayEvents = useMemo(
    () => eventsByDate.get(selectedDate) ?? [],
    [eventsByDate, selectedDate]
  )

  const fallbackEvents = useMemo(() => filteredEvents.slice(0, 8), [filteredEvents])

  const activeDetailEvent = useMemo(() => {
    if (selectedEventId) {
      const found = filteredEvents.find((e) => e.id === selectedEventId)
      if (found) return found
    }
    return selectedDayEvents[0] ?? null
  }, [filteredEvents, selectedDayEvents, selectedEventId])

  const groupedListEvents = useMemo(() => {
    const groups: Array<{ date: string; items: CalendarEventItem[] }> = []
    for (const evt of filteredEvents) {
      const last = groups[groups.length - 1]
      if (last && last.date === evt.date) {
        last.items.push(evt)
      } else {
        groups.push({ date: evt.date, items: [evt] })
      }
    }
    return groups
  }, [filteredEvents])

  const goPrevMonth = () => {
    if (cursorMonth === 0) {
      setCursorYear((y) => y - 1)
      setCursorMonth(11)
    } else {
      setCursorMonth((m) => m - 1)
    }
  }

  const goNextMonth = () => {
    if (cursorMonth === 11) {
      setCursorYear((y) => y + 1)
      setCursorMonth(0)
    } else {
      setCursorMonth((m) => m + 1)
    }
  }

  const goToday = () => {
    const t = new Date()
    setCursorYear(t.getFullYear())
    setCursorMonth(t.getMonth())
    setSelectedDate(todayKey)
    setSelectedEventId(null)
  }

  const selectDateAndEvent = (dateKey: string, eventId: string | null, jumpMonth = false) => {
    setSelectedDate(dateKey)
    setSelectedEventId(eventId)
    if (jumpMonth) {
      const dt = new Date(`${dateKey}T12:00:00`)
      if (!Number.isNaN(dt.getTime())) {
        setCursorYear(dt.getFullYear())
        setCursorMonth(dt.getMonth())
      }
    }
  }

  const openDosya = (evt: CalendarEventItem) => {
    setActiveDosyaId(evt.dosyaId)
    void navigate({ to: APP_ROUTES.DOSYA_DETAY_MERKEZI })
  }

  return {
    todayKey,
    events,
    filteredEvents,
    eventsByDate,
    groupedListEvents,
    loadError,
    loading,
    viewMode,
    setViewMode,
    filterMode,
    setFilterMode,
    searchQuery,
    setSearchQuery,
    monthCells,
    monthLabel,
    stats,
    selectedDate,
    selectedDayEvents,
    fallbackEvents,
    activeDetailEvent,
    loadEvents,
    goPrevMonth,
    goNextMonth,
    goToday,
    selectDateAndEvent,
    openDosya
  }
}
