import React from 'react'
import {
  AlertCircle,
  AlertTriangle,
  CheckCheck,
  CheckCircle2,
  Clock,
  FolderOpen,
  Info
} from 'lucide-react'
import { formatDate } from '../../../utils/formatters'
import { getCategoryLabel, type NotificationRecord } from '../index.utils'

interface BildirimDetailPanelProps {
  notification: NotificationRecord | null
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

export const BildirimDetailPanel: React.FC<BildirimDetailPanelProps> = ({
  notification,
  onOpenDosya,
  onMarkRead
}) => (
  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 h-fit sticky top-4 space-y-4">
    {notification ? (
      <>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="mt-0.5">{renderIcon(notification.type)}</div>
            <div className="min-w-0">
              <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                {getCategoryLabel(notification)}
              </span>
              <h2 className="text-sm font-black text-slate-900 dark:text-white leading-snug mt-0.5">
                {notification.title}
              </h2>
            </div>
          </div>
          <span
            className={`text-[10px] px-2 py-0.5 rounded-full font-bold shrink-0 ${
              notification.readAt
                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                : 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
            }`}
          >
            {notification.readAt ? 'Kapattım / Okundu' : 'Açık / Takipte'}
          </span>
        </div>

        <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-slate-800 p-3.5 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
          {notification.message}
        </div>

        <dl className="grid grid-cols-2 gap-3 text-xs">
          <div className="rounded-xl border border-slate-100 dark:border-slate-800 p-2.5">
            <dt className="text-[10px] font-semibold text-slate-400">Oluşturulma</dt>
            <dd className="font-bold text-slate-800 dark:text-slate-200 mt-0.5 inline-flex items-center gap-1">
              <Clock className="w-3 h-3 text-slate-400" />
              {notification.createdAt ? formatDate(notification.createdAt) : '—'}
            </dd>
          </div>
          <div className="rounded-xl border border-slate-100 dark:border-slate-800 p-2.5">
            <dt className="text-[10px] font-semibold text-slate-400">Kapatılma / Okunma</dt>
            <dd className="font-bold text-slate-800 dark:text-slate-200 mt-0.5">
              {notification.readAt ? formatDate(notification.readAt) : 'Henüz kapatılmadı'}
            </dd>
          </div>
        </dl>

        <div className="flex items-center gap-2 flex-wrap pt-2 border-t border-slate-100 dark:border-slate-800">
          {Number(notification.dosyaId) > 0 && (
            <button
              type="button"
              onClick={() => onOpenDosya(notification.dosyaId)}
              className="h-9 px-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <FolderOpen className="w-3.5 h-3.5" />
              <span>Dosyayı Aç (#{notification.dosyaId})</span>
            </button>
          )}
          {!notification.readAt && (
            <button
              type="button"
              onClick={() => onMarkRead(notification.id)}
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
)
