import React, { useEffect, useState } from 'react'
import { useAyarlarHooks } from './index.hooks'
import { menuItems } from './ayarlar.constants'
import { Button } from '../../components/ui/Button'
import { useSettingsStore } from '../../store/settingsStore'
import { Save, Settings } from 'lucide-react'
import { InnerMenu } from '../../components/ui/InnerMenu'
import TemaScreen from './TemaScreen'
import { useLocation } from '@tanstack/react-router'

// Subcomponents
import { SmtpTab } from './components/SmtpTab'
import { DatabaseArchiveTab } from './components/DatabaseArchiveTab'
import { DeveloperTab } from './components/DeveloperTab'
import { AiTab } from './components/AiTab'
import { SyncTab } from './components/SyncTab'
import { GenelTab } from './components/GenelTab'
import { MonthlyClosingRuleSettingsCard } from './components/MonthlyClosingRuleSettingsCard'
import { DocumentThemeTab } from './components/DocumentThemeTab'
import { NewFeaturesTab } from './components/NewFeaturesTab'
import { dialogs } from '@renderer/components/ui/alertDialogContext'

type TabType =
  | 'genel'
  | 'kapanis-kurali'
  | 'yeni-ozellikler'
  | 'smtp'
  | 'tema'
  | 'belge-tema'
  | 'developer'
  | 'ai'
  | 'archive'
  | 'sync'

export default function AyarlarScreen(): React.ReactNode {
  const { settings, isLoadingSettings, saveSettings, importSmtp, exportSmtp } = useAyarlarHooks()
  const { loadSettings: reloadSettingsStore } = useSettingsStore()

  const location = useLocation()
  const searchRecord =
    typeof location.search === 'object' && location.search !== null
      ? (location.search as Record<string, unknown>)
      : {}
  const searchTab = typeof searchRecord.tab === 'string' ? (searchRecord.tab as TabType) : undefined

  const [activeTab, setActiveTab] = useState<TabType>(() => {
    if (
      searchTab === 'genel' ||
      searchTab === 'kapanis-kurali' ||
      searchTab === 'yeni-ozellikler' ||
      searchTab === 'smtp' ||
      searchTab === 'tema' ||
      searchTab === 'belge-tema' ||
      searchTab === 'developer' ||
      searchTab === 'ai' ||
      searchTab === 'archive' ||
      searchTab === 'sync'
    ) {
      return searchTab
    }
    return 'genel'
  })

  useEffect(() => {
    if (
      searchTab === 'genel' ||
      searchTab === 'kapanis-kurali' ||
      searchTab === 'yeni-ozellikler' ||
      searchTab === 'smtp' ||
      searchTab === 'tema' ||
      searchTab === 'belge-tema' ||
      searchTab === 'developer' ||
      searchTab === 'ai' ||
      searchTab === 'archive' ||
      searchTab === 'sync'
    ) {
      setActiveTab(searchTab)
    }
  }, [searchTab])

  const [saving, setSaving] = useState(false)

  // Tab: SMTP Ayarları (Normal & Yedekleme Profilleri)
  const [smtpHost, setSmtpHost] = useState('')
  const [smtpPort, setSmtpPort] = useState('')
  const [smtpUser, setSmtpUser] = useState('')
  const [smtpPass, setSmtpPass] = useState('')
  const [showSmtpPass, setShowSmtpPass] = useState(false)
  const [smtpSecure, setSmtpSecure] = useState(false)

  const [smtpBackupUseSeparate, setSmtpBackupUseSeparate] = useState(false)
  const [smtpBackupHost, setSmtpBackupHost] = useState('')
  const [smtpBackupPort, setSmtpBackupPort] = useState('')
  const [smtpBackupUser, setSmtpBackupUser] = useState('')
  const [smtpBackupPass, setSmtpBackupPass] = useState('')
  const [smtpBackupSecure, setSmtpBackupSecure] = useState(false)
  const [smtpBackupReceiver, setSmtpBackupReceiver] = useState('')

  // Tab: Genel
  const [disableDocumentGuidance, setDisableDocumentGuidance] = useState(true)
  const [unifiedStepperMode, setUnifiedStepperMode] = useState(true)
  const [trashRetentionDays, setTrashRetentionDays] = useState(30)
  const [useDesktopUserAsDefault, setUseDesktopUserAsDefault] = useState(false)
  const [alwaysShowQuickMenu, setAlwaysShowQuickMenu] = useState(true)
  const [pcInfo, setPcInfo] = useState<{
    hostname?: string
    osUsername?: string
    platform?: string
    osType?: string
    userDomain?: string
    suggestedDisplayName?: string
  } | null>(null)

  // Tab: Geliştirici Ayarları
  const [devUpdateTestMode, setDevUpdateTestMode] = useState(false)
  const [devUpdateVersion, setDevUpdateVersion] = useState('')
  const [githubReleases, setGithubReleases] = useState<string[]>([])

  // Tab: Yapay Zeka
  const [aiProvider, setAiProvider] = useState('gemini')
  const [aiGeminiApiKey, setAiGeminiApiKey] = useState('')
  const [aiOpenaiApiKey, setAiOpenaiApiKey] = useState('')
  const [aiAnthropicApiKey, setAiAnthropicApiKey] = useState('')
  const [aiTestStatus, setAiTestStatus] = useState<'idle' | 'loading' | 'ok' | 'error'>('idle')
  const [aiTestMsg, setAiTestMsg] = useState('')

  const [isPackaged, setIsPackaged] = useState(false)

  // Tab: Arşiv
  const [archiveYear, setArchiveYear] = useState<number>(new Date().getFullYear() - 1)
  const [isArchiving, setIsArchiving] = useState(false)

  useEffect(() => {
    window.electron.ipcRenderer
      .invoke('app:isPackaged')
      .then((packaged: boolean) => {
        setIsPackaged(packaged)
      })
      .catch(console.error)

    window.electron.ipcRenderer
      .invoke('system:get-pc-info')
      .then((info) => {
        if (info) setPcInfo(info)
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    if (settings) {
      setTimeout(() => {
        setSmtpHost(settings.smtp_host || settings.smtpHost || '')
        setSmtpPort(settings.smtp_port || settings.smtpPort || '')
        setSmtpUser(settings.smtp_user || settings.smtpUser || '')
        setSmtpPass(settings.smtp_pass || settings.smtpPass || '')
        setSmtpSecure(settings.smtp_secure === 'true' || settings.smtpSecure === 'true')

        setSmtpBackupUseSeparate(
          settings.smtp_backup_use_separate === 'true' ||
            settings.smtpBackupUseSeparate === 'true'
        )
        setSmtpBackupHost(settings.smtp_backup_host || settings.smtpBackupHost || '')
        setSmtpBackupPort(settings.smtp_backup_port || settings.smtpBackupPort || '')
        setSmtpBackupUser(settings.smtp_backup_user || settings.smtpBackupUser || '')
        setSmtpBackupPass(settings.smtp_backup_pass || settings.smtpBackupPass || '')
        setSmtpBackupSecure(
          settings.smtp_backup_secure === 'true' || settings.smtpBackupSecure === 'true'
        )
        setSmtpBackupReceiver(
          settings.smtp_backup_receiver ||
            settings.smtpBackupReceiver ||
            settings.smtp_receiver ||
            settings.smtpReceiver ||
            ''
        )

        const mode = settings.devUpdateTestMode === 'true'
        const ver = settings.devUpdateVersion || ''
        setDevUpdateTestMode(mode)
        setDevUpdateVersion(ver)
        if (window.api?.setDevVersion) {
          window.api.setDevVersion(mode, ver)
          window.dispatchEvent(new Event('app-version-changed'))
          window.electron?.ipcRenderer.invoke('updater:check')
        }

        setAiProvider(settings.ai_provider || 'gemini')
        setAiGeminiApiKey(settings.ai_gemini_api_key || '')
        setAiOpenaiApiKey(settings.ai_openai_api_key || '')
        setAiAnthropicApiKey(settings.ai_anthropic_api_key || '')

        setDisableDocumentGuidance(settings.disableDocumentGuidance !== 'false')
        setUnifiedStepperMode(settings.unifiedStepperMode !== 'false')
        setTrashRetentionDays(parseInt(settings.trashRetentionDays || '30', 10) || 30)
        setUseDesktopUserAsDefault(settings.useDesktopUserAsDefault === 'true')
        setAlwaysShowQuickMenu(settings.alwaysShowQuickMenu !== 'false')
      }, 0)
    }
  }, [settings])

  useEffect(() => {
    if (activeTab === 'developer') {
      fetch('https://api.github.com/repos/ilyasbozdemir/workdesk-360/releases')
        .then((res) => res.json())
        .then((data) => {
          if (Array.isArray(data)) {
            const versions = data.map((r: any) => r.tag_name.replace(/^v/, ''))
            setGithubReleases(versions)
          }
        })
        .catch(console.error)
    }
  }, [activeTab])

  // Sağlayıcıya göre aktif API anahtarını döndür
  const getActiveApiKey = (): string => {
    if (aiProvider === 'gemini') return aiGeminiApiKey
    if (aiProvider === 'openai') return aiOpenaiApiKey
    if (aiProvider === 'anthropic') return aiAnthropicApiKey
    return ''
  }

  const handleTestConnection = async (): Promise<void> => {
    const key = getActiveApiKey()
    if (!key) {
      setAiTestStatus('error')
      setAiTestMsg('Lütfen önce API anahtarını girin.')
      return
    }
    setAiTestStatus('loading')
    setAiTestMsg('')
    try {
      const res = await (window as any).api.aiTest(aiProvider, key)
      if (res.success) {
        setAiTestStatus('ok')
        setAiTestMsg('Bağlantı başarılı! ✓')
      } else {
        setAiTestStatus('error')
        setAiTestMsg(res.error || 'Bağlantı başarısız.')
      }
    } catch {
      setAiTestStatus('error')
      setAiTestMsg('Beklenmeyen bir hata oluştu.')
    }
  }

  const handleImportSmtp = async (): Promise<void> => {
    try {
      await importSmtp()
      await reloadSettingsStore()
      await dialogs.alert({
        message: 'SMTP Ayarları başarıyla içe aktarıldı.',
        variant: 'success'
      })
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : String(err)
      if (errorMsg !== 'İptal edildi') {
        await dialogs.alert({
          message: 'İçe aktarma hatası: ' + errorMsg,
          variant: 'danger'
        })
      }
    }
  }

  const handleExportSmtp = async (): Promise<void> => {
    try {
      await exportSmtp()
      await dialogs.alert({
        message: 'SMTP Ayarları başarıyla dışa aktarıldı.',
        variant: 'success'
      })
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : String(err)
      if (errorMsg !== 'İptal edildi') {
        await dialogs.alert({
          message: 'Dışa aktarma hatası: ' + errorMsg,
          variant: 'danger'
        })
      }
    }
  }

  const handleSaveTab = async (tab: TabType): Promise<void> => {
    if (
      tab !== 'genel' &&
      tab !== 'smtp' &&
      tab !== 'developer' &&
      tab !== 'ai' &&
      tab !== 'sync'
    ) {
      return
    }
    setSaving(true)
    try {
      const dataToSave: Record<string, string> = {}

      if (tab === 'genel') {
        dataToSave.disableDocumentGuidance = disableDocumentGuidance ? 'true' : 'false'
        dataToSave.unifiedStepperMode = unifiedStepperMode ? 'true' : 'false'
        dataToSave.trashRetentionDays = String(trashRetentionDays)
        dataToSave.useDesktopUserAsDefault = useDesktopUserAsDefault ? 'true' : 'false'
        dataToSave.alwaysShowQuickMenu = alwaysShowQuickMenu ? 'true' : 'false'
        useSettingsStore.getState().setTrashRetentionDays(trashRetentionDays)
        useSettingsStore.getState().setUseDesktopUserAsDefault(useDesktopUserAsDefault)
        useSettingsStore.getState().setAlwaysShowQuickMenu(alwaysShowQuickMenu)
      } else if (tab === 'smtp') {
        dataToSave.smtp_host = smtpHost
        dataToSave.smtpHost = smtpHost
        dataToSave.smtp_port = smtpPort
        dataToSave.smtpPort = smtpPort
        dataToSave.smtp_user = smtpUser
        dataToSave.smtpUser = smtpUser
        dataToSave.smtp_pass = smtpPass
        dataToSave.smtpPass = smtpPass
        dataToSave.smtp_secure = smtpSecure ? 'true' : 'false'
        dataToSave.smtpSecure = smtpSecure ? 'true' : 'false'

        dataToSave.smtp_backup_use_separate = smtpBackupUseSeparate ? 'true' : 'false'
        dataToSave.smtpBackupUseSeparate = smtpBackupUseSeparate ? 'true' : 'false'
        dataToSave.smtp_backup_host = smtpBackupHost
        dataToSave.smtpBackupHost = smtpBackupHost
        dataToSave.smtp_backup_port = smtpBackupPort
        dataToSave.smtpBackupPort = smtpBackupPort
        dataToSave.smtp_backup_user = smtpBackupUser
        dataToSave.smtpBackupUser = smtpBackupUser
        dataToSave.smtp_backup_pass = smtpBackupPass
        dataToSave.smtpBackupPass = smtpBackupPass
        dataToSave.smtp_backup_secure = smtpBackupSecure ? 'true' : 'false'
        dataToSave.smtpBackupSecure = smtpBackupSecure ? 'true' : 'false'
        dataToSave.smtp_backup_receiver = smtpBackupReceiver
        dataToSave.smtpBackupReceiver = smtpBackupReceiver
        dataToSave.smtp_receiver = smtpBackupReceiver
        dataToSave.smtpReceiver = smtpBackupReceiver
      } else if (tab === 'developer') {
        dataToSave.devUpdateTestMode = devUpdateTestMode ? 'true' : 'false'
        dataToSave.devUpdateVersion = devUpdateVersion
        if (window.api?.setDevVersion) {
          window.api.setDevVersion(devUpdateTestMode, devUpdateVersion)
          window.dispatchEvent(new Event('app-version-changed'))
          window.electron?.ipcRenderer.invoke('updater:check')
        }
      } else if (tab === 'ai') {
        dataToSave.ai_provider = aiProvider
        dataToSave.ai_gemini_api_key = aiGeminiApiKey
        dataToSave.ai_openai_api_key = aiOpenaiApiKey
        dataToSave.ai_anthropic_api_key = aiAnthropicApiKey
      }

      await saveSettings(dataToSave)
      await reloadSettingsStore()
      await dialogs.alert({
        message: 'Ayarlar başarıyla kaydedildi.',
        variant: 'success'
      })
    } catch {
      await dialogs.alert({
        message: 'Kaydetme hatası!',
        variant: 'danger'
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="p-8 max-w-[1600px] mx-auto flex flex-col gap-6 w-full animate-in fade-in slide-in-from-bottom-4 duration-500 overflow-y-auto max-h-full">
      <div className="flex justify-between items-end border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-3 text-slate-800 dark:text-slate-100">
            <Settings className="w-8 h-8 text-blue-605" />
            Sistem Ayarları
          </h1>
          <p className="text-slate-500 dark:text-slate-400 mt-2 text-sm">
            SMTP sunucu ve tema ayarlarını yönetin.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* SOL MENÜ (DİKEY SEKME LİSTESİ) */}
        <InnerMenu
          className="lg:col-span-3"
          items={menuItems}
          activeId={activeTab}
          onChange={(id) => setActiveTab(id as TabType)}
        />

        {/* SAĞ PANEL (İÇERİK ALANI) */}
        <div className="lg:col-span-9 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm min-h-[450px] flex flex-col justify-between">
          {isLoadingSettings ? (
            <div className="flex items-center justify-center flex-1 text-slate-500">
              Yükleniyor...
            </div>
          ) : activeTab === 'tema' ? (
            <TemaScreen isEmbedded={true} />
          ) : activeTab === 'belge-tema' ? (
            <DocumentThemeTab />
          ) : (
            <>
              <div className="space-y-6">
                {activeTab === 'genel' && (
                  <GenelTab
                    disableDocumentGuidance={disableDocumentGuidance}
                    setDisableDocumentGuidance={setDisableDocumentGuidance}
                    unifiedStepperMode={unifiedStepperMode}
                    setUnifiedStepperMode={setUnifiedStepperMode}
                    trashRetentionDays={trashRetentionDays}
                    setTrashRetentionDays={setTrashRetentionDays}
                    useDesktopUserAsDefault={useDesktopUserAsDefault}
                    setUseDesktopUserAsDefault={setUseDesktopUserAsDefault}
                    alwaysShowQuickMenu={alwaysShowQuickMenu}
                    setAlwaysShowQuickMenu={setAlwaysShowQuickMenu}
                    pcInfo={pcInfo}
                  />
                )}

                {activeTab === 'kapanis-kurali' && <MonthlyClosingRuleSettingsCard />}

                {activeTab === 'yeni-ozellikler' && <NewFeaturesTab />}

                {activeTab === 'smtp' && (
                  <SmtpTab
                    smtpHost={smtpHost}
                    setSmtpHost={setSmtpHost}
                    smtpPort={smtpPort}
                    setSmtpPort={setSmtpPort}
                    smtpUser={smtpUser}
                    setSmtpUser={setSmtpUser}
                    smtpPass={smtpPass}
                    setSmtpPass={setSmtpPass}
                    showSmtpPass={showSmtpPass}
                    setShowSmtpPass={setShowSmtpPass}
                    smtpSecure={smtpSecure}
                    setSmtpSecure={setSmtpSecure}
                    smtpBackupUseSeparate={smtpBackupUseSeparate}
                    setSmtpBackupUseSeparate={setSmtpBackupUseSeparate}
                    smtpBackupHost={smtpBackupHost}
                    setSmtpBackupHost={setSmtpBackupHost}
                    smtpBackupPort={smtpBackupPort}
                    setSmtpBackupPort={setSmtpBackupPort}
                    smtpBackupUser={smtpBackupUser}
                    setSmtpBackupUser={setSmtpBackupUser}
                    smtpBackupPass={smtpBackupPass}
                    setSmtpBackupPass={setSmtpBackupPass}
                    smtpBackupSecure={smtpBackupSecure}
                    setSmtpBackupSecure={setSmtpBackupSecure}
                    smtpBackupReceiver={smtpBackupReceiver}
                    setSmtpBackupReceiver={setSmtpBackupReceiver}
                    handleImportSmtp={handleImportSmtp}
                    handleExportSmtp={handleExportSmtp}
                  />
                )}

                {activeTab === 'archive' && (
                  <DatabaseArchiveTab
                    archiveYear={archiveYear}
                    setArchiveYear={setArchiveYear}
                    isArchiving={isArchiving}
                    setIsArchiving={setIsArchiving}
                  />
                )}

                {activeTab === 'developer' && (
                  <DeveloperTab
                    isPackaged={isPackaged}
                    devUpdateTestMode={devUpdateTestMode}
                    setDevUpdateTestMode={setDevUpdateTestMode}
                    devUpdateVersion={devUpdateVersion}
                    setDevUpdateVersion={setDevUpdateVersion}
                    githubReleases={githubReleases}
                  />
                )}

                {activeTab === 'ai' && (
                  <AiTab
                    aiProvider={aiProvider}
                    setAiProvider={setAiProvider}
                    aiGeminiApiKey={aiGeminiApiKey}
                    setAiGeminiApiKey={setAiGeminiApiKey}
                    aiOpenaiApiKey={aiOpenaiApiKey}
                    setAiOpenaiApiKey={setAiOpenaiApiKey}
                    aiAnthropicApiKey={aiAnthropicApiKey}
                    setAiAnthropicApiKey={setAiAnthropicApiKey}
                    aiTestStatus={aiTestStatus}
                    setAiTestStatus={setAiTestStatus}
                    aiTestMsg={aiTestMsg}
                    setAiTestMsg={setAiTestMsg}
                    handleTestConnection={handleTestConnection}
                  />
                )}

                {activeTab === 'sync' && <SyncTab />}
              </div>

              {/* SEKMEYİ KAYDET BUTONU */}
              {activeTab !== 'archive' &&
                activeTab !== 'sync' &&
                activeTab !== 'yeni-ozellikler' &&
                activeTab !== 'kapanis-kurali' && (
                <div className="flex justify-end border-t border-slate-100 dark:border-slate-800 pt-4 mt-6">
                  <Button
                    onClick={() => handleSaveTab(activeTab)}
                    disabled={saving}
                    className="gap-2 bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl py-2 px-5 text-sm font-semibold transition-all shadow-md shadow-primary/20"
                  >
                    <Save className="w-4 h-4" /> Sekme Ayarlarını Kaydet
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
