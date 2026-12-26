import React, { useEffect, useState } from 'react'
import { Shield, Globe, Zap, HardDrive, Cloud } from 'lucide-react'
import { useSyncStore } from '../../../store/syncStore'
import { SyncServerPanel } from './sync/SyncServerPanel'
import { SyncPocketbasePanel } from './sync/SyncPocketbasePanel'
import { SyncMinioPanel } from './sync/SyncMinioPanel'
import { SyncGdrivePanel } from './sync/SyncGdrivePanel'
import { SyncClosePreferencePanel } from './sync/SyncClosePreferencePanel'

export const SyncTab: React.FC = () => {
  const [closePreferenceMode, setClosePreferenceMode] = useState<'ask' | 'auto'>('ask')
  const [closePreferenceActions, setClosePreferenceActions] = useState<string[]>([
    'gdrive',
    'backup'
  ])
  const [settingsData, setSettingsData] = useState<Record<string, string>>({})
  const [isSavedNotice, setIsSavedNotice] = useState<boolean>(false)

  const { activeProvider, setActiveProvider, loadSettings } = useSyncStore()

  useEffect(() => {
    loadSettings()
    if (window.electron?.ipcRenderer) {
      window.electron.ipcRenderer
        .invoke('db:get-settings')
        .then((s) => {
          if (s) {
            setSettingsData(s)
            if (
              s.closeActionRemember === 'true' &&
              s.closeActionPreference &&
              s.closeActionPreference !== 'ask'
            ) {
              setClosePreferenceMode('auto')
              try {
                const parsed = JSON.parse(s.closeActionPreference)
                if (Array.isArray(parsed)) {
                  setClosePreferenceActions(parsed)
                } else if (typeof parsed === 'string') {
                  setClosePreferenceActions([parsed])
                }
              } catch {
                if (typeof s.closeActionPreference === 'string') {
                  setClosePreferenceActions(
                    s.closeActionPreference.includes(',')
                      ? s.closeActionPreference.split(',').map((x: string) => x.trim())
                      : [s.closeActionPreference]
                  )
                }
              }
            } else {
              setClosePreferenceMode('ask')
            }
          }
        })
        .catch(console.error)
    }
  }, [loadSettings])

  const handleSaveCloseSettings = async (mode: 'ask' | 'auto', newActions?: string[]) => {
    setClosePreferenceMode(mode)
    const actions = newActions !== undefined ? newActions : closePreferenceActions
    if (newActions !== undefined) {
      setClosePreferenceActions(newActions)
    }

    try {
      if (window.electron?.ipcRenderer) {
        if (mode === 'ask') {
          await window.electron.ipcRenderer.invoke('db:save-settings', {
            closeActionPreference: 'ask',
            closeActionRemember: 'false'
          })
        } else {
          await window.electron.ipcRenderer.invoke('db:save-settings', {
            closeActionPreference: JSON.stringify(actions.length > 0 ? actions : ['none']),
            closeActionRemember: 'true'
          })
        }
        setIsSavedNotice(true)
        setTimeout(() => setIsSavedNotice(false), 2000)
      }
    } catch (err) {
      console.error('Save close preference error:', err)
    }
  }

  return (
    <div className="space-y-5">
      <div className="space-y-4 border-b border-slate-100 dark:border-slate-800 pb-4">
        <div>
          <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <Shield className="w-5 h-5 text-blue-500 shrink-0" />
            Bulut Entegrasyonu ve Depolama Yönetimi
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Yerel verilerinizi API Web Sunucusu, PocketBase, MinIO / S3 veya Google Drive ile
            senkronize edin.
          </p>
        </div>

        {/* Bulut Sağlayıcı Seçim Sekmeleri */}
        <div
          role="tablist"
          aria-label="Bulut sağlayıcı sekmeleri"
          className="grid grid-cols-2 sm:grid-cols-4 bg-slate-100 dark:bg-slate-950 p-1.5 rounded-xl gap-1.5 border border-slate-200 dark:border-slate-800"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeProvider === 'server'}
            onClick={() => setActiveProvider('server')}
            className={`px-3 py-2 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap ${
              activeProvider === 'server'
                ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-xs ring-1 ring-slate-200/80 dark:ring-slate-700'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-white/50 dark:hover:bg-slate-900/60'
            }`}
          >
            <Globe className="w-3.5 h-3.5 shrink-0" />
            <span>API Web Sunucu</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeProvider === 'pocketbase'}
            onClick={() => setActiveProvider('pocketbase')}
            className={`px-3 py-2 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap ${
              activeProvider === 'pocketbase'
                ? 'bg-white dark:bg-slate-800 text-amber-600 dark:text-amber-400 shadow-xs ring-1 ring-slate-200/80 dark:ring-slate-700'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-white/50 dark:hover:bg-slate-900/60'
            }`}
          >
            <Zap className="w-3.5 h-3.5 shrink-0" />
            <span>PocketBase</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeProvider === 'minio'}
            onClick={() => setActiveProvider('minio')}
            className={`px-3 py-2 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap ${
              activeProvider === 'minio'
                ? 'bg-white dark:bg-slate-800 text-rose-600 dark:text-rose-400 shadow-xs ring-1 ring-slate-200/80 dark:ring-slate-700'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-white/50 dark:hover:bg-slate-900/60'
            }`}
          >
            <HardDrive className="w-3.5 h-3.5 shrink-0" />
            <span>MinIO / S3</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeProvider === 'gdrive'}
            onClick={() => setActiveProvider('gdrive')}
            className={`px-3 py-2 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap ${
              activeProvider === 'gdrive'
                ? 'bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 shadow-xs ring-1 ring-slate-200/80 dark:ring-slate-700'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-white/50 dark:hover:bg-slate-900/60'
            }`}
          >
            <Cloud className="w-3.5 h-3.5 shrink-0" />
            <span>Google Drive</span>
          </button>
        </div>
      </div>

      {activeProvider === 'server' && <SyncServerPanel />}
      {activeProvider === 'pocketbase' && <SyncPocketbasePanel />}
      {activeProvider === 'minio' && <SyncMinioPanel />}
      {activeProvider === 'gdrive' && <SyncGdrivePanel />}

      <SyncClosePreferencePanel
        closePreferenceMode={closePreferenceMode}
        closePreferenceActions={closePreferenceActions}
        settingsData={settingsData}
        isSavedNotice={isSavedNotice}
        handleSaveCloseSettings={handleSaveCloseSettings}
      />
    </div>
  )
}
