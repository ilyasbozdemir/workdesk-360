import { workspaceManager } from '../database/workspace'
import { isVaultSecretKey, localSecretVault } from '../security/localSecretVault'

/**
 * Veritabanındaki 'settings' tablosundan (veya sır anahtarıysa OS korumalı LocalSecretVault'tan)
 * belirtilen anahtarın değerini çeker.
 * Eski veritabanlarında `settings` tablosunda düz metin kalmış sırlar otomatik olarak
 * LocalSecretVault'a taşınır ve SQLite `settings` tablosundan silinir.
 */
export function getSetting(key: string, defaultValue: string = ''): string {
  if (isVaultSecretKey(key)) {
    const vaultVal = localSecretVault.getSecret(key)
    if (vaultVal !== null && vaultVal !== '') return vaultVal

    try {
      const db = workspaceManager.getDb()
      if (db) {
        const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key) as
          | { value?: string }
          | undefined
        if (row?.value) {
          localSecretVault.setSecret(key, row.value)
          try {
            db.prepare('DELETE FROM settings WHERE key = ?').run(key)
          } catch {
            // read-only db fallback
          }
          return row.value
        }
      }
    } catch {
      // ignore
    }
    return defaultValue
  }

  try {
    const db = workspaceManager.getDb()
    if (!db) return defaultValue
    const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key) as
      | { value?: string }
      | undefined
    return row?.value !== undefined && row?.value !== null ? row.value : defaultValue
  } catch {
    return defaultValue
  }
}

/**
 * İki alternatif anahtar adından (camelCase veya snake_case) birini arayarak ayar değerini çeker.
 */
export function getSmtpSetting(k1: string, k2: string, defaultValue: string = ''): string {
  const v1 = getSetting(k1, '')
  if (v1) return v1
  const v2 = getSetting(k2, '')
  if (v2) return v2
  return defaultValue
}

export type SmtpProfileType = 'default' | 'backup'

export interface ResolvedSmtpConfig {
  profile: SmtpProfileType
  useSeparateBackup: boolean
  host: string
  port: number
  user: string
  pass: string
  receiver: string
  secure: boolean
}

function resolveActualSecure(port: number, secureStr: string): boolean {
  if (port === 465) return true
  if (port === 587 || port === 25 || port === 2525) return false
  return secureStr === 'true'
}

/**
 * Seçilen SMTP profiline göre ('default' veya 'backup') çözümlenmiş bağlantı bilgilerini döner.
 * Yedekleme profili için ayrı hesap etkin değilse otomatik olarak 'default' hesaba düşer.
 */
export function getSmtpProfileConfig(profile: SmtpProfileType = 'default'): ResolvedSmtpConfig {
  const defaultHost = getSmtpSetting('smtpHost', 'smtp_host').trim()
  const defaultPortStr = getSmtpSetting('smtpPort', 'smtp_port', '587').trim()
  const defaultUser = getSmtpSetting('smtpUser', 'smtp_user').trim()
  const defaultPass = getSmtpSetting('smtpPass', 'smtp_pass')
  const defaultSecureStr = getSmtpSetting('smtpSecure', 'smtp_secure', 'false')
  const defaultReceiver = getSmtpSetting('smtpReceiver', 'smtp_receiver').trim()

  const useSeparateBackup =
    getSetting('smtpBackupUseSeparate', '') === 'true' ||
    getSetting('smtp_backup_use_separate', '') === 'true'

  if (profile === 'backup') {
    const backupReceiver =
      getSmtpSetting('smtpBackupReceiver', 'smtp_backup_receiver').trim() || defaultReceiver

    if (useSeparateBackup) {
      const host = getSmtpSetting('smtpBackupHost', 'smtp_backup_host').trim()
      const portStr = getSmtpSetting('smtpBackupPort', 'smtp_backup_port', '587').trim()
      const user = getSmtpSetting('smtpBackupUser', 'smtp_backup_user').trim()
      const pass = getSmtpSetting('smtpBackupPass', 'smtp_backup_pass')
      const secureStr = getSmtpSetting('smtpBackupSecure', 'smtp_backup_secure', 'false')
      const port = parseInt(portStr, 10) || 587

      return {
        profile: 'backup',
        useSeparateBackup: true,
        host,
        port,
        user,
        pass,
        receiver: backupReceiver || user,
        secure: resolveActualSecure(port, secureStr)
      }
    }

    const port = parseInt(defaultPortStr, 10) || 587
    return {
      profile: 'backup',
      useSeparateBackup: false,
      host: defaultHost,
      port,
      user: defaultUser,
      pass: defaultPass,
      receiver: backupReceiver || defaultUser,
      secure: resolveActualSecure(port, defaultSecureStr)
    }
  }

  const port = parseInt(defaultPortStr, 10) || 587
  return {
    profile: 'default',
    useSeparateBackup,
    host: defaultHost,
    port,
    user: defaultUser,
    pass: defaultPass,
    receiver: defaultReceiver || defaultUser,
    secure: resolveActualSecure(port, defaultSecureStr)
  }
}
