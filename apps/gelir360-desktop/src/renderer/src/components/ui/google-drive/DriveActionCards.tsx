import React from 'react'
import { AlertCircle, CheckCircle, Download, RefreshCw, Upload } from 'lucide-react'
import { Button } from '../Button'
import type { StatusMsg } from './gdriveUtils'
import type { GoogleDriveState } from './useGoogleDrive'

const statusCls: Record<StatusMsg['type'], string> = {
  success:
    'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300',
  error:
    'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300',
  info: 'bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300'
}

export function StatusAlert({ msg }: { msg: StatusMsg | null }): React.JSX.Element | null {
  if (!msg) return null
  return (
    <div
      className={`p-3.5 rounded-xl border text-xs font-medium flex items-center gap-2.5 ${statusCls[msg.type]}`}
    >
      {msg.type === 'error' ? <AlertCircle size={16} /> : <CheckCircle size={16} />}
      <span className="flex-1">{msg.text}</span>
    </div>
  )
}

export function DriveActionCards({ gd }: { gd: GoogleDriveState }): React.JSX.Element {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {/* Buluta Yükleme (Export) */}
      <div className="flex flex-col h-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-300 dark:hover:border-blue-800/80 p-5 rounded-2xl shadow-xs transition-colors gap-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200/70 dark:border-blue-800/60 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0">
              <Upload size={18} />
            </div>
            <div className="min-w-0">
              <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100 leading-tight">
                Buluta Yükleme
              </h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Aktif .temin dosyanızı Drive&apos;a yedekler
              </p>
            </div>
          </div>
          <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-200/70 dark:border-blue-800/60 shrink-0">
            Export
          </span>
        </div>

        <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
          Çalışma alanınızdaki tüm verileri ve belgeleri paketleyerek tarih damgasıyla Google Drive
          hesabınıza yeni bir yedek olarak kaydeder.
        </p>

        <div className="mt-auto pt-1 space-y-1.5">
          <Button
            onClick={gd.handleUploadCurrentFile}
            disabled={gd.isUploading || !gd.isConnected}
            className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold text-xs py-2.5 px-4 rounded-xl flex items-center justify-center gap-2 shadow-xs cursor-pointer transition-colors"
          >
            {gd.isUploading ? (
              <>
                <RefreshCw size={14} className="animate-spin" />
                <span>Yedek Yükleniyor...</span>
              </>
            ) : (
              <>
                <Upload size={14} />
                <span>Aktif Dosyayı Buluta Yükle</span>
              </>
            )}
          </Button>
          {!gd.isConnected && (
            <p className="text-[10px] text-center text-amber-600 dark:text-amber-400">
              Önce yukarıdan Google Drive bağlantısı kurun.
            </p>
          )}
        </div>
      </div>

      {/* Buluttan İndirme (Import) */}
      <div className="flex flex-col h-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-emerald-300 dark:hover:border-emerald-800/80 p-5 rounded-2xl shadow-xs transition-colors gap-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200/70 dark:border-emerald-800/60 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
              <Download size={18} />
            </div>
            <div className="min-w-0">
              <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100 leading-tight">
                Buluttan İndirme
              </h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Drive&apos;daki .temin yedeklerini listeler
              </p>
            </div>
          </div>
          <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border border-emerald-200/70 dark:border-emerald-800/60 shrink-0">
            Import
          </span>
        </div>

        <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
          Google Drive hesabınızdaki geçmiş .temin yedeklerini yenileyerek aşağıda listeler;
          seçtiğiniz yedeği indirip aktif çalışma alanı yapabilirsiniz.
        </p>

        <div className="mt-auto pt-1 space-y-1.5">
          <Button
            onClick={() => gd.fetchDriveFiles()}
            disabled={gd.isLoadingList || !gd.isConnected}
            className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold text-xs py-2.5 px-4 rounded-xl flex items-center justify-center gap-2 shadow-xs cursor-pointer transition-colors"
          >
            <RefreshCw size={14} className={gd.isLoadingList ? 'animate-spin' : ''} />
            <span>{gd.isLoadingList ? 'Liste Yenileniyor...' : 'Bulut Yedeklerini Yenile'}</span>
          </Button>
          {!gd.isConnected && (
            <p className="text-[10px] text-center text-amber-600 dark:text-amber-400">
              Önce yukarıdan Google Drive bağlantısı kurun.
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
