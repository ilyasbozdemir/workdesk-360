/* eslint-disable */
import { useState, useEffect, useCallback } from 'react'
import fallbackAnnouncements from '../../../constants/announcements.fallback.json'
import { useAppEventListener } from '../../../utils/appEvents'
import { useSettingsStore } from '../../../store/settingsStore'
import { useModuleStore } from '../../../store/moduleStore'
import { RESMI_MODUL_PAKETLERI } from '../../modul-magazasi/data/moduller.data'
import { formatTRY } from '@renderer/utils/formatters'
import { getProcurementClient } from '../../../services/procurement/procurementClient'
import type { Announcement } from './types'

export function useAnnouncements() {
  const [announcements, setAnnouncements] = useState<Announcement[]>([])
  const [isLoading, setIsLoading] = useState(true)

  const loadAnnouncements = useCallback(async () => {
    setIsLoading(true)
    try {
      const remoteData: Announcement[] = (fallbackAnnouncements as Announcement[]).map(
        (item, idx) => ({
          ...item,
          id: `fallback_${item.id || idx}`
        })
      )

      // Fetch system logs, recent files, and trashed files via typed Core IPC
      let localLogs: Announcement[] = []
      let fileNotifications: Announcement[] = []
      let fileTrashNotifications: Announcement[] = []
      try {
        if (window.electron) {
          const dataRes = await getProcurementClient().listHomeAnnouncementsData()
          if (dataRes.success && dataRes.data) {
            localLogs = dataRes.data.systemLogs.map((row) => ({
              id: `syslog_${row.id}`,
              title: row.title || 'Sistem Bildirimi',
              content: row.message || '',
              date: row.created_at
                ? new Date(row.created_at).toLocaleDateString('tr-TR', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric'
                  })
                : '',
              _rawDate: row.created_at ? new Date(row.created_at).getTime() : 0,
              type: (row.type as 'info' | 'success' | 'warning' | 'error') || 'info'
            }))

            fileNotifications = dataRes.data.recentFiles.map((row) => {
              const dateObj = new Date(row.created_at || Date.now())
              const dateStr = dateObj.toLocaleDateString('tr-TR', {
                day: '2-digit',
                month: 'short',
                year: 'numeric'
              })
              const formattedMaliyet = formatTRY(row.yaklasik_maliyet || 0)

              let title = 'Temin Dosyası Güncellemesi'
              let content = `"${row.konu || 'Konu Belirtilmedi'}" (${row.temin_no || 'No Yok'}) dosyası işlem görüyor.`
              let type: 'info' | 'success' | 'warning' | 'error' = 'info'

              if (row.status === 'iptal') {
                title = 'Dosya İptal Edildi'
                content = `"${row.konu}" (${row.temin_no}) dosyası iptal edildi.`
                type = 'error'
              } else if (row.status === 'tamamlandi') {
                title = 'Dosya Tamamlandı'
                content = `"${row.konu}" (${row.temin_no}) dosyası başarıyla sonuçlandırıldı.`
                type = 'success'
              } else {
                switch (row.durum_asama_id) {
                  case 1:
                    title = 'Yeni Dosya Açıldı'
                    content = `"${row.konu}" (${row.temin_no}) dosyası İhtiyaç Tespiti aşamasında oluşturuldu. Maliyet: ${formattedMaliyet}.`
                    type = 'info'
                    break
                  case 2:
                    title = 'Piyasa Fiyat Araştırması'
                    if (row.firma_adi) {
                      title = 'Firma Belirlendi'
                      content = `"${row.konu}" (${row.temin_no}) dosyası için piyasa fiyat araştırması tamamlandı. Firma: ${row.firma_adi}.`
                      type = 'success'
                    } else {
                      content = `"${row.konu}" (${row.temin_no}) dosyası için teklif toplama/fiyat araştırması yapılıyor.`
                      type = 'info'
                    }
                    break
                  case 3:
                    title = 'Sipariş & Sözleşme'
                    content = `"${row.konu}" (${row.temin_no}) dosyası Sipariş & Sözleşme aşamasında onay bekliyor.`
                    type = 'warning'
                    break
                  case 4:
                    title = 'Muayene & Kabul & Ödeme İşlemleri'
                    content = `"${row.konu}" (${row.temin_no}) dosyası teslim ve faturalandırma aşamasına sevk edildi.`
                    type = 'success'
                    break
                  default:
                    if ((row.yaklasik_maliyet || 0) > 500000) {
                      title = 'Yüksek Limitli Doğrudan Temin'
                      content = `"${row.konu}" (${row.temin_no}) dosyası yüksek maliyet limitine sahip: ${formattedMaliyet}.`
                      type = 'warning'
                    }
                    break
                }
              }

              return {
                id: `file_${row.id}_${row.durum_asama_id || 0}_${row.status}`,
                title,
                content,
                date: dateStr,
                _rawDate: dateObj.getTime(),
                type
              }
            })

            const retentionDays = useSettingsStore.getState().trashRetentionDays || 30
            fileTrashNotifications = dataRes.data.trashedFiles.map((row) => {
              const dateObj = new Date(row.updated_at || Date.now())
              const dateStr = dateObj.toLocaleDateString('tr-TR', {
                day: '2-digit',
                month: 'short',
                year: 'numeric'
              })
              const elapsedDays = Math.floor(
                (Date.now() - dateObj.getTime()) / (1000 * 60 * 60 * 24)
              )
              const remainingDays = Math.max(0, retentionDays - elapsedDays)

              return {
                id: `trash_file_${row.id}`,
                title: `🗑️ Çöp Kutusu: ${row.konu ? `"${row.konu}"` : row.temin_no || 'Temin Dosyası'}`,
                content: `Dosya çöp kutusunda bekletiliyor. ${remainingDays > 0 ? `${remainingDays} gün sonra kalıcı olarak temizlenecektir.` : 'Saklama süresi doldu, kalıcı olarak silinebilir.'} (Saklama Süresi: ${retentionDays} gün)`,
                date: dateStr,
                _rawDate: dateObj.getTime(),
                type: 'warning'
              }
            })
          }
        }
      } catch {
        // quiet fallback
      }

      // Modules in trash notifications
      const moduleTrashNotifications: Announcement[] = []
      try {
        const moduleStore = useModuleStore.getState()
        const trashed = Object.values(moduleStore.trashedModules || {})
        for (const item of trashed) {
          const modDef = RESMI_MODUL_PAKETLERI.find((m) => m.id === item.id)
          const modTitle = modDef?.baslik || item.id
          const dateObj = new Date(item.trashedAt)
          const remainingDays = moduleStore.getRemainingTrashDays(item.id)
          moduleTrashNotifications.push({
            id: `trash_mod_${item.id}`,
            title: `📦 Çöp Kutusu: ${modTitle}`,
            content: `"${modTitle}" paketi çöp kutusunda bekliyor. ${remainingDays > 0 ? `${remainingDays} gün sonra kalıcı olarak kaldırılacaktır.` : 'Saklama süresi doldu.'} Modül Mağazasından geri yükleyebilirsiniz.`,
            date: dateObj.toLocaleDateString('tr-TR', {
              day: '2-digit',
              month: 'short',
              year: 'numeric'
            }),
            _rawDate: dateObj.getTime(),
            type: 'warning'
          })
        }
      } catch {
        // quiet fallback
      }

      // Merge and sort
      const merged = [
        ...remoteData,
        ...localLogs,
        ...fileNotifications,
        ...fileTrashNotifications,
        ...moduleTrashNotifications
      ].sort((a: any, b: any) => {
        const timeA = a._rawDate || 0
        const timeB = b._rawDate || 0
        return timeB - timeA
      })

      setAnnouncements(merged as Announcement[])
    } finally {
      setIsLoading(false)
    }
  }, [])

  // Realtime updates for system notifications & file updates
  useAppEventListener(
    [
      'dossier:created',
      'dossier:updated',
      'dossier:deleted',
      'status:changed',
      'workspace:refreshed',
      'module:installed',
      'module:uninstalled',
      'module:trashed',
      'module:restored'
    ],
    () => {
      loadAnnouncements()
    }
  )

  useEffect(() => {
    loadAnnouncements()
  }, [loadAnnouncements])

  return { announcements, isLoading, refetch: loadAnnouncements }
}
