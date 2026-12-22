import React, { useCallback } from 'react'
import { Cloud } from 'lucide-react'
import { useSyncStore } from '../../../../store/syncStore'
import { useGoogleDrive } from '../../../../components/ui/google-drive/useGoogleDrive'
import { AuthSection } from '../../../../components/ui/google-drive/AuthSection'
import {
  DriveActionCards,
  StatusAlert
} from '../../../../components/ui/google-drive/DriveActionCards'
import { DriveFileList } from '../../../../components/ui/google-drive/DriveFileList'
import { MultiDeviceAwarenessBanner } from '../../../../components/ui/google-drive/MultiDeviceAwarenessBanner'
import { CloudConflictDialog } from '../../../../components/ui/google-drive/CloudConflictDialog'

export function SyncGdrivePanel(): React.JSX.Element {
  const { setActiveProvider } = useSyncStore()
  const handleNoopClose = useCallback(() => {}, [])
  const gd = useGoogleDrive(true, handleNoopClose)

  return (
    <div className="space-y-4">
      {/* Google Drive Bilgi Paneli */}
      <div className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-800 dark:text-emerald-300 rounded-2xl p-5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold flex items-center gap-2">
            <Cloud className="w-5 h-5 text-emerald-500 shrink-0" />
            Google Drive Bulut Depolama & Eşitleme Yöneticisi
          </h3>
          <span className="text-[10px] font-mono font-bold bg-emerald-500/20 px-2 py-0.5 rounded">
            OAuth 2.0 & Drive API
          </span>
        </div>
        <p className="text-xs text-emerald-700 dark:text-emerald-400 leading-relaxed">
          Çalışma (.temin) dosyalarınızı doğrudan bu panel üzerinden Google Drive hesabınıza
          yedekleyin, mevcut yedeklerinizi listeleyin, indirin veya silin.
        </p>
      </div>

      {/* Hesap Bağlantısı ve Yetkilendirme */}
      <AuthSection gd={gd} />

      {/* Çoklu Cihaz Farkındalık Uyarısı */}
      <MultiDeviceAwarenessBanner
        guidance={gd.presenceGuidance}
        loading={gd.isLoadingPresence}
        onRefresh={() => void gd.refreshPresence(true)}
        onOpenNetworkSync={() => setActiveProvider('server')}
        onAdoptCloudLatest={() => void gd.handleAdoptLatestCloudFile()}
      />

      {/* Durum Bildirimi */}
      <StatusAlert msg={gd.statusMsg} />

      {/* Yükleme & Listeleme Aksiyon Kartları */}
      <DriveActionCards gd={gd} />

      {/* Google Drive Yedek Listesi */}
      <DriveFileList gd={gd} />

      <CloudConflictDialog
        conflict={gd.pendingConflict}
        guidance={gd.presenceGuidance}
        isUploading={gd.isUploading}
        onStayLocal={gd.handleStayLocalOnConflict}
        onAdoptCloudLatest={() => void gd.handleAdoptLatestCloudFile()}
        onForceUpload={() => void gd.handleForceUploadCurrentFile()}
        onOpenNetworkSync={() => setActiveProvider('server')}
      />
    </div>
  )
}
