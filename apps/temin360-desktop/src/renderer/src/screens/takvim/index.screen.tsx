import React from 'react'
import { useTakvimScreen } from './index.hooks'
import { TakvimHeader } from './components/TakvimHeader'
import { TakvimStats } from './components/TakvimStats'
import { TakvimToolbar } from './components/TakvimToolbar'
import { TakvimDetailPanel } from './components/TakvimDetailPanel'
import { AgendaView, MonthView } from './views'

export default function TakvimScreen(): React.JSX.Element {
  const {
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
  } = useTakvimScreen()

  return (
    <div className="w-full h-full overflow-y-auto bg-slate-50/70 dark:bg-slate-950 p-3 sm:p-5 lg:p-6 space-y-4">
      <TakvimHeader
        loadError={loadError}
        loading={loading}
        filteredEvents={filteredEvents}
        onToday={goToday}
        onRefresh={() => void loadEvents()}
      />

      <TakvimStats
        total={stats.total}
        thisMonth={stats.thisMonth}
        upcoming={stats.upcoming}
        overdue={stats.overdue}
        monthLabel={monthLabel}
      />

      <TakvimToolbar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        filterMode={filterMode}
        onFilterChange={setFilterMode}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        totalCount={events.length}
        overdueCount={stats.overdue}
      />

      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_360px] gap-4 items-start">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs overflow-hidden">
          {viewMode === 'month' ? (
            <MonthView
              monthLabel={monthLabel}
              monthCells={monthCells}
              eventsByDate={eventsByDate}
              todayKey={todayKey}
              selectedDate={selectedDate}
              onPrevMonth={goPrevMonth}
              onNextMonth={goNextMonth}
              onSelectDateAndEvent={(dateKey, eventId) =>
                selectDateAndEvent(dateKey, eventId, false)
              }
            />
          ) : (
            <AgendaView
              groupedListEvents={groupedListEvents}
              todayKey={todayKey}
              activeEventId={activeDetailEvent?.id ?? null}
              onSelectEvent={(dateKey, eventId) => selectDateAndEvent(dateKey, eventId, true)}
            />
          )}
        </div>

        <TakvimDetailPanel
          selectedDate={selectedDate}
          activeDetailEvent={activeDetailEvent}
          selectedDayEvents={selectedDayEvents}
          fallbackEvents={fallbackEvents}
          onOpenDosya={openDosya}
          onSelectEvent={(dateKey, eventId) => selectDateAndEvent(dateKey, eventId, true)}
        />
      </div>
    </div>
  )
}
