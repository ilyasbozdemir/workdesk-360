import React, { useState, useEffect } from 'react'
import { LogOut } from 'lucide-react'
import { useWorkspaceStore } from '../../store/workspaceStore'
import { useSettingsStore } from '../../store/settingsStore'
import {
  LockScreenHeader,
  LockScreenLogo,
  LockScreenLoginForm,
  LockScreenSendCode,
  LockScreenVerifyCode,
  LockScreenResetPassword
} from './lock-screen'

export default function LockScreen(): React.JSX.Element {
  const { fileName, setIsAuthenticated, closeWorkspace, activeMeta } = useWorkspaceStore()
  const { institutionName, institutionLogo, logoLeft, logoRight, loadSettings } = useSettingsStore()

  const [isSetupMode, setIsSetupMode] = useState(false)
  const [isKnownDevice, setIsKnownDevice] = useState(true)
  const [rememberMe, setRememberMe] = useState(false)
  const [recoveryStep, setRecoveryStep] = useState<
    'login' | 'send_code' | 'verify_code' | 'reset_password'
  >('login')

  const [username, setUsername] = useState('admin')
  const [password, setPassword] = useState('')
  const [recentUsers] = useState<string[]>(() => {
    try {
      const savedRecent = JSON.parse(localStorage.getItem('recent_usernames') || '[]')
      return Array.isArray(savedRecent) ? savedRecent : []
    } catch {
      return []
    }
  })
  const [recoveryCode, setRecoveryCode] = useState('')
  const [recoveryEmail, setRecoveryEmail] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [newPasswordConfirm, setNewPasswordConfirm] = useState('')
  const [info, setInfo] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [pcInfo, setPcInfo] = useState<
    | {
        hostname?: string
        osUsername?: string
        platform?: string
        osType?: string
        userDomain?: string
        suggestedDisplayName?: string
      }
    | undefined
  >()
  const [showPassword, setShowPassword] = useState(false)

  // Check if credentials are set up on mount and load settings & remembered credentials & pcInfo
  useEffect(() => {
    const checkAuthSetup = async (): Promise<void> => {
      try {
        const res = await window.electron.ipcRenderer.invoke('db:check-auth-setup')
        const isFresh = res && !res.hasCredentials
        if (isFresh) {
          setIsSetupMode(true)
        }
        if (res && typeof res.isKnownDevice === 'boolean') {
          setIsKnownDevice(res.isKnownDevice)
        }
        const info = await window.electron.ipcRenderer.invoke('system:get-pc-info')
        if (info) {
          setPcInfo(info)
        }

        const settings = await window.electron.ipcRenderer.invoke('db:get-settings').catch(() => ({}))
        const preferDesktop = settings?.useDesktopUserAsDefault === 'true'

        // Eski düz metin localStorage parola kopyalarını aktif olarak temizle
        try {
          for (let i = localStorage.length - 1; i >= 0; i--) {
            const k = localStorage.key(i)
            if (k && k.startsWith('rememberedPass_')) {
              localStorage.removeItem(k)
            }
          }
        } catch {
          // ignore localStorage cleanup error
        }

        // 1. Veritabanı settings tablosunda kayıtlı Beni Hatırla kontrolü (OS kasası oturum tokenı)
        if (res?.rememberMe) {
          setRememberMe(true)
          setUsername(res.rememberedUser || 'admin')
          setPassword(res.hasRememberedSession ? res.rememberedPass || '' : '')
        } else if (fileName) {
          const isRemembered = localStorage.getItem(`rememberMe_${fileName}`) === 'true'
          setRememberMe(isRemembered)
          if (isRemembered) {
            const savedUser =
              localStorage.getItem(`rememberedUser_${fileName}`) ||
              localStorage.getItem('active_username') ||
              (preferDesktop && info?.osUsername ? info.osUsername : 'admin')
            setUsername(savedUser)
            setPassword('')
          } else {
            const defaultUser =
              (preferDesktop && info?.osUsername) ||
              localStorage.getItem('active_username') ||
              (isFresh && info?.osUsername ? info.osUsername : 'admin')
            setUsername(defaultUser)
            setPassword('')
          }
        } else if (info?.osUsername && (isFresh || preferDesktop)) {
          setUsername(info.osUsername)
        }
      } catch (err) {
        console.error('Check setup error:', err)
      }
    }
    checkAuthSetup()
    loadSettings() // Load institutional settings pre-login to show name and logo
  }, [loadSettings, fileName])

  const handleAuthSuccess = async (userToSave: string, passToSave: string): Promise<void> => {
    localStorage.setItem('active_username', userToSave)
    try {
      const raw = localStorage.getItem('recent_usernames')
      const list = raw ? JSON.parse(raw) : []
      const updated = Array.from(new Set([userToSave, ...list]))
      localStorage.setItem('recent_usernames', JSON.stringify(updated))
    } catch (e) {
      console.error('Failed saving recent users:', e)
    }

    if (rememberMe && fileName) {
      localStorage.setItem(`rememberMe_${fileName}`, 'true')
      localStorage.setItem(`rememberedUser_${fileName}`, userToSave)
      localStorage.removeItem(`rememberedPass_${fileName}`)
    } else if (fileName) {
      localStorage.setItem(`rememberMe_${fileName}`, 'false')
      localStorage.removeItem(`rememberedUser_${fileName}`)
      localStorage.removeItem(`rememberedPass_${fileName}`)
    }

    // Veritabanı settings tablosunda Beni Hatırla bilgilerini sakla veya temizle
    try {
      await window.electron.ipcRenderer.invoke(
        'db:set-remember-me',
        userToSave,
        passToSave,
        rememberMe
      )
    } catch (e) {
      console.warn('Failed to sync rememberMe to database settings:', e)
    }

    setIsAuthenticated(true)
    await loadSettings()
  }

  const handleSubmit = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault()
    setError(null)
    setLoading(true)

    try {
      if (isSetupMode) {
        // Setup new credentials
        const res = await window.electron.ipcRenderer.invoke(
          'db:setup-auth',
          '',
          username,
          password
        )
        if (res.success) {
          await handleAuthSuccess(username, password)
        } else {
          setError(res.error || 'Bilgiler kaydedilemedi!')
        }
      } else {
        // Login with existing credentials
        const res = await window.electron.ipcRenderer.invoke(
          'db:login',
          '',
          username,
          password,
          rememberMe
        )
        if (res.success) {
          await handleAuthSuccess(res.username || username, password)
        } else {
          setError(res.error || 'Giriş bilgileri hatalı!')
        }
      }
    } catch (err: unknown) {
      setError('Bağlantı hatası: ' + (err instanceof Error ? err.message : String(err)))
    } finally {
      setLoading(false)
    }
  }

  const resetRecoveryState = (): void => {
    setRecoveryCode('')
    setNewPassword('')
    setNewPasswordConfirm('')
    setRecoveryStep('login')
  }

  const handleSendRecoveryEmail = async (): Promise<void> => {
    setError(null)
    setInfo(null)
    setLoading(true)
    try {
      const res = await window.electron.ipcRenderer.invoke('db:send-recovery-email', recoveryEmail)
      if (res && res.success) {
        setInfo(res.message || 'Adres kayıtlıysa doğrulama kodu gönderildi.')
        setRecoveryStep('verify_code')
      } else {
        setError(res?.error || 'E-posta gönderilemedi!')
      }
    } catch (err: unknown) {
      setError(
        'Kurtarma e-postası gönderilemedi: ' + (err instanceof Error ? err.message : String(err))
      )
    } finally {
      setLoading(false)
    }
  }

  const handleVerifyRecoveryCode = async (): Promise<void> => {
    setError(null)
    setInfo(null)
    setLoading(true)
    try {
      const res = await window.electron.ipcRenderer.invoke('db:verify-recovery-code', recoveryCode)
      if (res && res.success) {
        setRecoveryStep('reset_password')
      } else {
        setError(res?.error || 'Doğrulama kodu hatalı!')
      }
    } catch (err: unknown) {
      setError('Kod doğrulama hatası: ' + (err instanceof Error ? err.message : String(err)))
    } finally {
      setLoading(false)
    }
  }

  const handleResetSubmit = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault()
    setError(null)
    if (newPassword !== newPasswordConfirm) {
      setError('Parolalar eşleşmiyor!')
      return
    }
    setLoading(true)
    try {
      const res = await window.electron.ipcRenderer.invoke('db:reset-password', newPassword)
      if (res.success) {
        // Adım 4: normal girişe dön; kullanıcı yeni parolasıyla giriş yapar.
        if (fileName) {
          localStorage.removeItem(`rememberedPass_${fileName}`)
          localStorage.setItem(`rememberMe_${fileName}`, 'false')
          setRememberMe(false)
        }
        if (res.username) setUsername(res.username)
        setPassword('')
        resetRecoveryState()
        setInfo('Parolanız güncellendi. Yeni parolanızla giriş yapabilirsiniz.')
      } else {
        setError(res.error || 'Parola güncellenemedi!')
      }
    } catch (err: unknown) {
      setError('Güncelleme hatası: ' + (err instanceof Error ? err.message : String(err)))
    } finally {
      setLoading(false)
    }
  }

  const getTitleText = (): string => {
    if (isSetupMode) return 'Kurum Şifresi Belirleyin'
    if (recoveryStep === 'send_code') return 'Şifre Kurtarma'
    if (recoveryStep === 'verify_code') return 'Kodu Doğrula'
    if (recoveryStep === 'reset_password') return 'Şifre Sıfırlama'
    return (
      activeMeta?.institution ||
      (institutionName && institutionName !== 'Kurum Bilgisi Bekleniyor...' ? institutionName : '') ||
      'Kurum Dosyası Girişi'
    )
  }

  // Pick a logo: institutionLogo fallback to logoLeft, then logoRight
  const activeLogo = institutionLogo || logoLeft || logoRight

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-slate-55 dark:bg-slate-950 text-slate-800 dark:text-slate-100 font-sans p-4 relative overflow-hidden transition-colors duration-300">
      {/* Draggable Header with Window Controls & Theme Switcher */}
      <LockScreenHeader />

      {/* Background decoration */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-blue-500/5 dark:bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-indigo-500/5 dark:bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />

      <div className="w-full max-w-md bg-white/90 dark:bg-slate-900/60 backdrop-blur-xl border border-slate-200 dark:border-slate-800 rounded-3xl p-8 shadow-2xl relative z-10">
        {/* Kurum Logosu ve Başlık */}
        <LockScreenLogo
          activeLogo={activeLogo}
          titleText={getTitleText()}
          isSetupMode={isSetupMode}
          fileName={fileName}
        />

        {info && !error && (
          <div className="mb-6 p-4 bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 rounded-2xl text-xs text-emerald-700 dark:text-emerald-400 font-medium text-center">
            {info}
          </div>
        )}

        {error && (
          <div className="mb-6 p-4 bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 rounded-2xl text-xs text-red-650 dark:text-red-450 font-medium text-center">
            {error}
          </div>
        )}

        {/* 1. Giriş veya İlk Kurulum Formu */}
        {recoveryStep === 'login' && (
          <LockScreenLoginForm
            isSetupMode={isSetupMode}
            isKnownDevice={isKnownDevice}
            username={username}
            setUsername={setUsername}
            password={password}
            setPassword={setPassword}
            showPassword={showPassword}
            setShowPassword={setShowPassword}
            rememberMe={rememberMe}
            setRememberMe={setRememberMe}
            loading={loading}
            recentUsers={recentUsers}
            pcInfo={pcInfo}
            onSubmit={handleSubmit}
            onForgotPassword={() => {
              setError(null)
              setInfo(null)
              setRecoveryStep('send_code')
            }}
          />
        )}

        {/* Kurtarma 1/3 - E-posta */}
        {recoveryStep === 'send_code' && (
          <LockScreenSendCode
            loading={loading}
            email={recoveryEmail}
            setEmail={setRecoveryEmail}
            onSendCode={handleSendRecoveryEmail}
            onCancel={() => {
              setError(null)
              resetRecoveryState()
            }}
          />
        )}

        {/* Kurtarma 2/3 - Kod doğrulama */}
        {recoveryStep === 'verify_code' && (
          <LockScreenVerifyCode
            recoveryEmail={recoveryEmail}
            recoveryCode={recoveryCode}
            setRecoveryCode={setRecoveryCode}
            loading={loading}
            onVerify={handleVerifyRecoveryCode}
            onResend={handleSendRecoveryEmail}
            onCancel={() => {
              setError(null)
              resetRecoveryState()
            }}
          />
        )}

        {/* Kurtarma 3/3 - Yeni parola */}
        {recoveryStep === 'reset_password' && (
          <LockScreenResetPassword
            password={newPassword}
            setPassword={setNewPassword}
            confirmPassword={newPasswordConfirm}
            setConfirmPassword={setNewPasswordConfirm}
            showPassword={showPassword}
            setShowPassword={setShowPassword}
            loading={loading}
            onSubmit={handleResetSubmit}
            onCancel={() => {
              setError(null)
              resetRecoveryState()
            }}
          />
        )}

        <div className="mt-8 border-t border-slate-100 dark:border-slate-800/80 pt-6 flex justify-center">
          <button
            onClick={() => closeWorkspace()}
            className="flex items-center gap-2 text-xs text-slate-400 dark:text-slate-550 hover:text-slate-600 dark:hover:text-slate-300 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Başka Çalışma Dosyası Seç (.temin)
          </button>
        </div>
      </div>
    </div>
  )
}
