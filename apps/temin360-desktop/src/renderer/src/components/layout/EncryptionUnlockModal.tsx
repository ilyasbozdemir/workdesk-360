import React, { useState } from 'react'
import { KeyRound, Lock, ShieldCheck, X } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { useWorkspaceStore } from '../../store/workspaceStore'

type UnlockMode = 'passphrase' | 'recovery'

export function EncryptionUnlockModal(): React.JSX.Element | null {
  const pendingUnlock = useWorkspaceStore((s) => s.pendingUnlock)
  const clearPendingUnlock = useWorkspaceStore((s) => s.clearPendingUnlock)
  const openWorkspace = useWorkspaceStore((s) => s.openWorkspace)
  const queryClient = useQueryClient()

  const [mode, setMode] = useState<UnlockMode>('passphrase')
  const [passphrase, setPassphrase] = useState('')
  const [recoveryKey, setRecoveryKey] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!pendingUnlock) return null

  const fileName = pendingUnlock.filePath.split(/[/\\]/).pop() || pendingUnlock.filePath

  const handleClose = (): void => {
    setPassphrase('')
    setRecoveryKey('')
    setError(null)
    setMode('passphrase')
    clearPendingUnlock()
  }

  const handleUnlock = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault()
    setError(null)

    const effectiveMode: UnlockMode =
      mode === 'passphrase' && pendingUnlock.hasPassphrase ? 'passphrase' : 'recovery'

    if (effectiveMode === 'passphrase' && !passphrase.trim()) {
      setError('Lütfen yönetici parolasını girin.')
      return
    }
    if (effectiveMode === 'recovery' && !recoveryKey.trim()) {
      setError('Lütfen TM36-... ile başlayan Acil Kurtarma Anahtarını girin.')
      return
    }

    setLoading(true)
    try {
      const unlockOptions =
        effectiveMode === 'passphrase'
          ? { passphrase }
          : { recoveryKey: recoveryKey.trim() }
      let res = await openWorkspace(
        pendingUnlock.filePath,
        pendingUnlock.allowMigration,
        unlockOptions
      )
      if (res.requiresMigration) {
        res = await openWorkspace(pendingUnlock.filePath, true, unlockOptions)
      }
      if (res.success) {
        setPassphrase('')
        setRecoveryKey('')
        setError(null)
        queryClient.clear()
      } else if (res.requiresUnlock) {
        setError(
          effectiveMode === 'passphrase'
            ? 'Parola doğrulanamadı. Tekrar deneyin veya Kurtarma Anahtarı kullanın.'
            : 'Acil Kurtarma Anahtarı doğrulanamadı.'
        )
      } else {
        setError(res.error || 'Şifreli çalışma dosyası açılamadı.')
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setLoading(false)
    }
  }

  const showPassTab = pendingUnlock.hasPassphrase
  const showRecTab = pendingUnlock.hasRecovery
  const activeMode: UnlockMode =
    mode === 'passphrase' && showPassTab ? 'passphrase' : showRecTab ? 'recovery' : 'passphrase'

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600/10 text-blue-600 dark:text-blue-400">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Şifreli Çalışma Dosyasını Aç
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[260px]">
                {fileName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="rounded-lg p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors"
            aria-label="Kapat"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleUnlock} className="p-5 space-y-4">
          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            Bu dosya <span className="font-semibold">AES-256-GCM (TM36PKG1)</span> ile şifrelenmiş.
            Bu bilgisayarda kayıtlı anahtar bulunamadığı için devam etmek üzere parolanızı veya
            Acil Kurtarma Anahtarınızı girin.
          </p>

          {showPassTab && showRecTab && (
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
              <button
                type="button"
                onClick={() => {
                  setMode('passphrase')
                  setError(null)
                }}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-medium transition-colors ${
                  activeMode === 'passphrase'
                    ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <Lock className="h-3.5 w-3.5" />
                Yönetici Parolası
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('recovery')
                  setError(null)
                }}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-medium transition-colors ${
                  activeMode === 'recovery'
                    ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <KeyRound className="h-3.5 w-3.5" />
                Kurtarma Anahtarı
              </button>
            </div>
          )}

          {activeMode === 'passphrase' ? (
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Yönetici Parolası
              </label>
              <input
                type="password"
                autoFocus
                value={passphrase}
                onChange={(e) => setPassphrase(e.target.value)}
                placeholder="Dosya şifreleme parolanızı girin"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>
          ) : (
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Acil Kurtarma Anahtarı
              </label>
              <input
                type="text"
                autoFocus
                value={recoveryKey}
                onChange={(e) => setRecoveryKey(e.target.value)}
                placeholder="TM36-XXXX-XXXX-..."
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 font-mono text-xs text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/40 px-3 py-2 text-xs text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={handleClose}
              disabled={loading}
              className="rounded-lg border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              Vazgeç
            </button>
            <button
              type="submit"
              disabled={loading}
              className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60 transition-colors"
            >
              {loading ? 'Çözülüyor...' : 'Kilidi Aç'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
