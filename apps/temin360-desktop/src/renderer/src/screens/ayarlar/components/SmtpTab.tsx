import React, { useState } from 'react'
import {
  Upload,
  Download,
  Eye,
  EyeOff,
  CheckCircle2,
  MailCheck,
  AlertCircle,
  Mail,
  Archive,
  Info
} from 'lucide-react'
import { Button } from '../../../components/ui/Button'
import { Input } from '../../../components/ui/Input'

export interface SmtpTabProps {
  smtpHost: string
  setSmtpHost: (val: string) => void
  smtpPort: string
  setSmtpPort: (val: string) => void
  smtpUser: string
  setSmtpUser: (val: string) => void
  smtpPass: string
  setSmtpPass: (val: string) => void
  showSmtpPass: boolean
  setShowSmtpPass: (val: boolean) => void
  smtpSecure: boolean
  setSmtpSecure: (val: boolean) => void

  smtpBackupUseSeparate: boolean
  setSmtpBackupUseSeparate: (val: boolean) => void
  smtpBackupHost: string
  setSmtpBackupHost: (val: string) => void
  smtpBackupPort: string
  setSmtpBackupPort: (val: string) => void
  smtpBackupUser: string
  setSmtpBackupUser: (val: string) => void
  smtpBackupPass: string
  setSmtpBackupPass: (val: string) => void
  smtpBackupSecure: boolean
  setSmtpBackupSecure: (val: boolean) => void
  smtpBackupReceiver: string
  setSmtpBackupReceiver: (val: string) => void

  handleImportSmtp: () => void
  handleExportSmtp: () => void
}

type ProfileKey = 'default' | 'backup'

export const SmtpTab: React.FC<SmtpTabProps> = ({
  smtpHost,
  setSmtpHost,
  smtpPort,
  setSmtpPort,
  smtpUser,
  setSmtpUser,
  smtpPass,
  setSmtpPass,
  showSmtpPass,
  setShowSmtpPass,
  smtpSecure,
  setSmtpSecure,
  smtpBackupUseSeparate,
  setSmtpBackupUseSeparate,
  smtpBackupHost,
  setSmtpBackupHost,
  smtpBackupPort,
  setSmtpBackupPort,
  smtpBackupUser,
  setSmtpBackupUser,
  smtpBackupPass,
  setSmtpBackupPass,
  smtpBackupSecure,
  setSmtpBackupSecure,
  smtpBackupReceiver,
  setSmtpBackupReceiver,
  handleImportSmtp,
  handleExportSmtp
}) => {
  const [activeProfile, setActiveProfile] = useState<ProfileKey>('default')
  const [showBackupPass, setShowBackupPass] = useState(false)
  const [testing, setTesting] = useState(false)
  const [testResult, setTestResult] = useState<{
    profile: ProfileKey
    ok: boolean
    msg: string
  } | null>(null)

  const isBackup = activeProfile === 'backup'
  const usesOwnFields = !isBackup || smtpBackupUseSeparate

  const currentHost = isBackup && smtpBackupUseSeparate ? smtpBackupHost : smtpHost
  const currentPort = isBackup && smtpBackupUseSeparate ? smtpBackupPort : smtpPort
  const currentUser = isBackup && smtpBackupUseSeparate ? smtpBackupUser : smtpUser
  const currentPass = isBackup && smtpBackupUseSeparate ? smtpBackupPass : smtpPass
  const currentSecure = isBackup && smtpBackupUseSeparate ? smtpBackupSecure : smtpSecure
  const currentShowPass = isBackup && smtpBackupUseSeparate ? showBackupPass : showSmtpPass

  const setCurrentHost = isBackup ? setSmtpBackupHost : setSmtpHost
  const setCurrentPort = isBackup ? setSmtpBackupPort : setSmtpPort
  const setCurrentUser = isBackup ? setSmtpBackupUser : setSmtpUser
  const setCurrentPass = isBackup ? setSmtpBackupPass : setSmtpPass
  const setCurrentSecure = isBackup ? setSmtpBackupSecure : setSmtpSecure
  const toggleShowPass = () =>
    isBackup ? setShowBackupPass((prev) => !prev) : setShowSmtpPass(!showSmtpPass)

  const handleTestSmtp = async () => {
    setTesting(true)
    setTestResult(null)
    try {
      const testProfile: ProfileKey =
        activeProfile === 'backup' && smtpBackupUseSeparate ? 'backup' : 'default'
      const res = await window.electron?.ipcRenderer.invoke('email:verify-smtp', {
        profile: testProfile,
        smtpHost: currentHost,
        smtpPort: currentPort,
        smtpUser: currentUser,
        smtpPass: currentPass,
        smtpSecure: currentSecure
      })
      if (res?.success) {
        setTestResult({
          profile: activeProfile,
          ok: true,
          msg: res.message || 'Gönderici mail hesabı doğrulandı.'
        })
      } else {
        setTestResult({
          profile: activeProfile,
          ok: false,
          msg: res?.error || 'Bağlantı doğrulanamadı.'
        })
      }
    } catch (err: any) {
      setTestResult({
        profile: activeProfile,
        ok: false,
        msg: err?.message || 'Test sırasında hata oluştu.'
      })
    } finally {
      setTesting(false)
    }
  }

  const applyPreset = (host: string, port: string, secure: boolean) => {
    setCurrentHost(host)
    setCurrentPort(port)
    setCurrentSecure(secure)
  }

  const visibleTestResult = testResult?.profile === activeProfile ? testResult : null

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
        <div>
          <h2 className="text-lg font-bold text-slate-850 dark:text-slate-100">
            E-Posta Gönderim Hesabı &amp; SMTP Ayarları
          </h2>
          <p className="text-xs text-slate-500">
            Normal e-posta gönderimi (firma dağıtım, kurtarma, bildirim) ve veritabanı yedekleme
            için ayrı SMTP hesap profilleri tanımlayabilirsiniz.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            disabled={testing}
            onClick={() => void handleTestSmtp()}
            title="Aktif profildeki gönderici mail hesabı bilgilerini canlı test et"
            className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 text-xs py-1.5 px-3 rounded-lg"
          >
            <MailCheck className="w-3.5 h-3.5" />
            {testing
              ? 'Test Ediliyor...'
              : isBackup && smtpBackupUseSeparate
                ? 'Yedek Hesabını Test Et'
                : 'Hesabı Test Et'}
          </Button>
          <Button
            onClick={handleImportSmtp}
            title="SMTP JSON İçe Aktar"
            className="bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 gap-1.5 text-xs py-1.5 px-3 rounded-lg"
          >
            <Upload className="w-3.5 h-3.5" /> İçe Aktar
          </Button>
          <Button
            onClick={handleExportSmtp}
            title="SMTP JSON Dışa Aktar"
            className="bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 gap-1.5 text-xs py-1.5 px-3 rounded-lg"
          >
            <Download className="w-3.5 h-3.5" /> Dışa Aktar
          </Button>
        </div>
      </div>

      {/* Profil Seçici */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => setActiveProfile('default')}
          className={`flex items-start gap-3 p-3 rounded-xl border text-left transition-all cursor-pointer ${
            activeProfile === 'default'
              ? 'border-primary bg-primary/5 dark:bg-primary/10 ring-1 ring-primary/30'
              : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 hover:border-slate-300 dark:hover:border-slate-700'
          }`}
        >
          <div
            className={`p-2 rounded-lg shrink-0 ${
              activeProfile === 'default'
                ? 'bg-primary text-primary-foreground'
                : 'bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
            }`}
          >
            <Mail className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                Normal E-Posta Profili
              </span>
              {smtpHost && smtpUser && (
                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-semibold shrink-0">
                  Tanımlı
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
              Dağıtım, şifre sıfırlama ve sistem bildirimleri
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveProfile('backup')}
          className={`flex items-start gap-3 p-3 rounded-xl border text-left transition-all cursor-pointer ${
            activeProfile === 'backup'
              ? 'border-primary bg-primary/5 dark:bg-primary/10 ring-1 ring-primary/30'
              : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 hover:border-slate-300 dark:hover:border-slate-700'
          }`}
        >
          <div
            className={`p-2 rounded-lg shrink-0 ${
              activeProfile === 'backup'
                ? 'bg-primary text-primary-foreground'
                : 'bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
            }`}
          >
            <Archive className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                Yedekleme E-Posta Profili
              </span>
              <span
                className={`text-[10px] px-1.5 py-0.5 rounded-full font-semibold shrink-0 ${
                  smtpBackupUseSeparate
                    ? 'bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                    : 'bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                }`}
              >
                {smtpBackupUseSeparate ? 'Ayrı Hesap' : 'Ortak Hesap'}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
              Otomatik kapanış ve manuel veritabanı yedekleri
            </p>
          </div>
        </button>
      </div>

      {/* Yedekleme profili üst kontrolleri */}
      {isBackup && (
        <div className="space-y-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 p-4">
          <div className="flex items-start gap-2.5">
            <input
              type="checkbox"
              id="smtpBackupUseSeparate"
              checked={smtpBackupUseSeparate}
              onChange={(e) => setSmtpBackupUseSeparate(e.target.checked)}
              className="mt-0.5 rounded border-slate-300 dark:border-slate-700 bg-slate-55 dark:bg-slate-950 text-primary focus:ring-primary accent-primary cursor-pointer"
            />
            <label htmlFor="smtpBackupUseSeparate" className="cursor-pointer">
              <span className="block text-xs font-bold text-slate-800 dark:text-slate-100">
                Yedekleme için ayrı SMTP hesabı kullan
              </span>
              <span className="block text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Etkinleştirildiğinde otomatik ve manuel veritabanı yedekleri aşağıdaki özel hesaptan
                gönderilir. Kapalıyken Normal E-Posta Profili kullanılır.
              </span>
            </label>
          </div>

          <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800/80">
            <label className="block text-xs font-semibold text-slate-650 dark:text-slate-400 mb-1">
              Yedek Alıcı E-Posta Adresi (Opsiyonel)
            </label>
            <Input
              placeholder={
                (smtpBackupUseSeparate ? smtpBackupUser : smtpUser) ||
                'Boş bırakılırsa gönderici hesaba gönderilir'
              }
              value={smtpBackupReceiver}
              onChange={(e) => setSmtpBackupReceiver(e.target.value)}
              className="bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800"
            />
            <p className="text-[11px] text-slate-500 mt-1">
              Yedek dosyasının gönderileceği hedef adres. Boş bırakılırsa aktif gönderici adresi
              kullanılır.
            </p>
          </div>
        </div>
      )}

      {isBackup && !smtpBackupUseSeparate && (
        <div className="flex items-start gap-2.5 px-3.5 py-3 rounded-xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/70 dark:bg-blue-950/30 text-xs text-blue-800 dark:text-blue-200">
          <Info className="w-4 h-4 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold">
              Yedekleme e-postaları şu anda Normal E-Posta Profili üzerinden gönderiliyor.
            </p>
            <p className="text-[11px] opacity-90">
              {smtpHost && smtpUser
                ? `Aktif hesap: ${smtpUser} (${smtpHost}:${smtpPort || '587'})`
                : 'Henüz Normal E-Posta Profili yapılandırılmamış.'}
            </p>
          </div>
        </div>
      )}

      {visibleTestResult && (
        <div
          className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-semibold ${
            visibleTestResult.ok
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
              : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
          }`}
        >
          {visibleTestResult.ok ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{visibleTestResult.msg}</span>
        </div>
      )}

      {usesOwnFields && (
        <>
          {/* Hızlı Sağlayıcı Presetleri */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-slate-500 font-semibold">Hızlı Hesap Şablonu:</span>
            <button
              type="button"
              onClick={() => applyPreset('smtp.gmail.com', '587', false)}
              className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold cursor-pointer"
            >
              Gmail (587)
            </button>
            <button
              type="button"
              onClick={() => applyPreset('smtp.office365.com', '587', false)}
              className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold cursor-pointer"
            >
              Outlook / Office 365
            </button>
            <button
              type="button"
              onClick={() => applyPreset('smtp.yandex.com', '465', true)}
              className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold cursor-pointer"
            >
              Yandex (465 SSL)
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-650 dark:text-slate-400 mb-1">
                {isBackup ? 'Yedekleme SMTP Host' : 'SMTP Host'}
              </label>
              <Input
                placeholder="smtp.kurum.bel.tr"
                value={currentHost}
                onChange={(e) => setCurrentHost(e.target.value)}
                className="bg-slate-55 dark:bg-slate-950 border-slate-200 dark:border-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-650 dark:text-slate-400 mb-1">
                {isBackup ? 'Yedekleme SMTP Port' : 'SMTP Port'}
              </label>
              <Input
                placeholder="587"
                value={currentPort}
                onChange={(e) => setCurrentPort(e.target.value)}
                className="bg-slate-55 dark:bg-slate-955 border-slate-200 dark:border-slate-800"
              />
            </div>
            <div className="md:col-span-3">
              <label className="block text-xs font-semibold text-slate-650 dark:text-slate-400 mb-1">
                {isBackup ? 'Yedekleme SMTP Kullanıcı Adı (User)' : 'SMTP Kullanıcı Adı (User)'}
              </label>
              <Input
                placeholder={isBackup ? 'yedek@kurum.bel.tr' : 'noreply@kurum.bel.tr'}
                value={currentUser}
                onChange={(e) => setCurrentUser(e.target.value)}
                className="bg-slate-55 dark:bg-slate-955 border-slate-200 dark:border-slate-800"
              />
            </div>
            <div className="md:col-span-3">
              <label className="block text-xs font-semibold text-slate-655 dark:text-slate-400 mb-1">
                {isBackup ? 'Yedekleme SMTP Şifre (Password)' : 'SMTP Şifre (Password)'}
              </label>
              <div className="relative">
                <input
                  type={currentShowPass ? 'text' : 'password'}
                  placeholder="••••••••"
                  value={currentPass}
                  onChange={(e) => setCurrentPass(e.target.value)}
                  className="w-full pr-10 px-3 py-2 text-sm rounded-lg bg-slate-55 dark:bg-slate-955 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary"
                />
                <button
                  type="button"
                  onClick={toggleShowPass}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 focus:outline-none"
                  title={currentShowPass ? 'Şifreyi Gizle' : 'Şifreyi Göster'}
                >
                  {currentShowPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <div className="md:col-span-3 flex items-center gap-2 pt-1">
              <input
                type="checkbox"
                id={isBackup ? 'smtpBackupSecure' : 'smtpSecure'}
                checked={currentSecure}
                onChange={(e) => setCurrentSecure(e.target.checked)}
                className="rounded border-slate-300 dark:border-slate-700 bg-slate-55 dark:bg-slate-950 text-primary focus:ring-primary accent-primary"
              />
              <label
                htmlFor={isBackup ? 'smtpBackupSecure' : 'smtpSecure'}
                className="text-xs font-semibold text-slate-600 dark:text-slate-400 cursor-pointer"
              >
                SSL/TLS Bağlantısı (Güvenli)
              </label>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
