import React from 'react'
import { HardDrive, RefreshCw, ShieldCheck } from 'lucide-react'
import { DriveFileRow } from './DriveFileRow'
import type { GoogleDriveState } from './useGoogleDrive'

export function DriveFileList({ gd }: { gd: GoogleDriveState }): React.JSX.Element {
  const { files, isLoadingList, isConnected } = gd

  return (
    <div className="space-y-2">
      {/* Güvenlik & Gizlilik Garantisi */}
      <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-400 flex items-center gap-2">
        <ShieldCheck size={16} className="text-emerald-500 shrink-0" />
        <span>
          <strong>Güvenlik ve İzolasyon Garantisi:</strong> Drive&apos;ınızdaki diğer şahsi
          dosyalarınıza kesinlikle erişilmez. Yalnızca <strong>TEMIN_360_YEDEKLER</strong>{' '}
          klasöründeki son 7 adet <strong>.temin</strong> çalışma dosyası listelenir ve korunur.
        </span>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-2">
          <HardDrive size={15} className="text-slate-500" />
          <span>Klasör: TEMIN_360_YEDEKLER</span>
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
            {files.length}
          </span>
        </h4>
        <span className="text-[10px] text-slate-400 font-mono">
          Google Drive / TEMIN_360_YEDEKLER
        </span>
      </div>

      <div className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden bg-white dark:bg-slate-950 max-h-80 overflow-y-auto shadow-xs">
        {isLoadingList ? (
          <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400 flex items-center justify-center gap-2">
            <RefreshCw size={16} className="animate-spin text-blue-500" /> Dosyalar listeleniyor...
          </div>
        ) : files.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <div className="w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center mx-auto">
              <HardDrive size={18} />
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
              {!isConnected
                ? 'Devam etmek için yukarıdan Google Hesabınızla bağlanın veya Access Token kaydedin.'
                : 'TEMIN_360_YEDEKLER klasöründe henüz proje yedek dosyası yok. Yukarıdaki "Aktif Dosyayı Buluta Yükle" butonuyla ilk yedeğinizi yükleyebilirsiniz.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {files.map((file, index) => (
              <DriveFileRow
                key={file.id}
                file={file}
                index={index}
                total={files.length}
                isDownloading={gd.downloadingId === file.id}
                isDeleting={gd.deletingId === file.id}
                onDownload={gd.handleDownloadFile}
                onDelete={gd.handleDeleteFile}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
