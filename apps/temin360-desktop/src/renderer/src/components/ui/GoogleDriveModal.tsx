import React from 'react'
import { Modal } from './Modal'
import { useGoogleDrive } from './google-drive/useGoogleDrive'
import { AuthSection } from './google-drive/AuthSection'
import { DriveActionCards, StatusAlert } from './google-drive/DriveActionCards'
import { DriveFileList } from './google-drive/DriveFileList'
import { MultiDeviceAwarenessBanner } from './google-drive/MultiDeviceAwarenessBanner'

interface GoogleDriveModalProps {
  isOpen: boolean
  onClose: () => void
}

export function GoogleDriveModal({ isOpen, onClose }: GoogleDriveModalProps): React.JSX.Element {
  const gd = useGoogleDrive(isOpen, onClose)

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Google Drive Bulut Entegrasyonu"
      description="Google hesabınızla giriş yaparak çalışma dosyalarınızı buluta yedekleyin veya mevcut yedeklerinizi indirin."
      className="max-w-7xl"
    >
      <div className="space-y-5">
        <AuthSection gd={gd} />
        <MultiDeviceAwarenessBanner
          guidance={gd.presenceGuidance}
          pendingConflict={gd.pendingConflict}
          loading={gd.isLoadingPresence}
          onRefresh={() => void gd.refreshPresence(true)}
          onOpenNetworkSync={() => {
            onClose()
            window.dispatchEvent(new CustomEvent('open-network-sync-modal'))
          }}
          onStayLocal={gd.handleStayLocalOnConflict}
          onAdoptCloudLatest={() => void gd.handleAdoptLatestCloudFile()}
          onForceUpload={() => void gd.handleForceUploadCurrentFile()}
        />
        <StatusAlert msg={gd.statusMsg} />
        <DriveActionCards gd={gd} />
        <DriveFileList gd={gd} />
      </div>
    </Modal>
  )
}
