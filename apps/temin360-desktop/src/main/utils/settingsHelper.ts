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
