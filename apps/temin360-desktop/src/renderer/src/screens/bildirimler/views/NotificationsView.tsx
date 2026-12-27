import React from 'react'
import { AlertCircle, AlertTriangle, CheckCircle2, Info } from 'lucide-react'
import { formatDate } from '../../../utils/formatters'
import { getCategoryLabel, type NotificationRecord } from '../index.utils'
import { BildirimDetailPanel } from '../components/BildirimDetailPanel'

interface NotificationsViewProps {
  loading: boolean
  notifications: NotificationRecord[]
  selectedNotification: NotificationRecord | null
  onSelect: (id: string) => void
  onOpenDosya: (dosyaId?: number | null) => void
  onMarkRead: (id: string) => void
}

function renderIcon(type: string) {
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

export const NotificationsView: React.FC<NotificationsViewProps> = ({
  loading,
  notifications,
  selectedNotification,
  onSelect,
  onOpenDosya,
  onMarkRead
}) => (
  <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_400px] gap-4 items-start">
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
      {loading ? (
        <div className="p-10 text-center text-xs text-slate-400">Bildirimler yükleniyor...</div>
      ) : notifications.length === 0 ? (
        <div className="p-10 text-center text-xs text-slate-400">
          Seçili filtreye uygun bildirim kaydı bulunmuyor.
        </div>
      ) : (
        <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[620px] overflow-y-auto custom-scrollbar">
          {notifications.map((item) => {
            const selected = selectedNotification?.id === item.id
            const isClosed = Boolean(item.readAt)
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelect(item.id)}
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

    <BildirimDetailPanel
      notification={selectedNotification}
      onOpenDosya={onOpenDosya}
      onMarkRead={onMarkRead}
    />
  </div>
)
