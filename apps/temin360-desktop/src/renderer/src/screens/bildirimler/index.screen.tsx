import React from 'react'
import { useBildirimlerScreen } from './index.hooks'
import { BildirimHeader } from './components/BildirimHeader'
import { BildirimSettingsBar } from './components/BildirimSettingsBar'
import { BildirimStats } from './components/BildirimStats'
import { BildirimToolbar } from './components/BildirimToolbar'
import { CalendarBridgeView, NotificationsView } from './views'

export function BildirimlerScreen(): React.JSX.Element {
  const {
    status,
    loading,
    scanning,
    filter,
    setFilter,
    searchQuery,
    setSearchQuery,
    stats,
    calendarCount,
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
  } = useBildirimlerScreen()

  return (
    <div className="w-full h-full overflow-y-auto bg-slate-50/70 dark:bg-slate-950 p-3 sm:p-5 lg:p-6 space-y-4">
      <BildirimHeader
        status={status}
        scanning={scanning}
        activeCount={stats.active}
        onOpenSettings={openSettings}
        onOpenTakvim={openTakvim}
        onScanNow={() => void handleScanNow()}
        onMarkAllRead={() => void handleMarkAllRead()}
      />

      <BildirimSettingsBar
        status={status}
        onUpdateConfig={(partial) => void handleUpdateConfig(partial)}
        onOpenSettings={openSettings}
      />

      <BildirimStats
        total={stats.total}
        active={stats.active}
        critical={stats.critical}
        closed={stats.closed}
      />

      <BildirimToolbar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        filter={filter}
        onFilterChange={setFilter}
        stats={stats}
        calendarCount={calendarCount}
      />

      {filter === 'calendar' ? (
        <CalendarBridgeView events={filteredCalendar} onOpenDosya={openDosya} />
      ) : (
        <NotificationsView
          loading={loading}
          notifications={filteredNotifications}
          selectedNotification={selectedNotification}
          onSelect={setSelectedId}
          onOpenDosya={openDosya}
          onMarkRead={(id) => void handleMarkRead(id)}
        />
      )}
    </div>
  )
}

export default BildirimlerScreen
