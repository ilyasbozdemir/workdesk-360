import crypto from 'crypto'
import fs from 'fs'
import os from 'os'
import path from 'path'
import * as electron from 'electron'

/**
 * Taşınabilir `.temin` veritabanında veya düz metin JSON dosyalarında ASLA tutulmaması gereken,
 * cihaza/kuruluma özgü üçüncü parti kimlik bilgileri ve API anahtarları.
 */
export const VAULT_SECRET_SETTING_KEYS = [
  'smtpPass',
  'smtp_pass',
  'smtpBackupPass',
  'smtp_backup_pass',
  'gdriveAccessToken',
  'gdriveRefreshToken',
  'gdriveClientId',
  'gdriveClientSecret',
  'ai_gemini_api_key',
  'ai_openai_api_key',
  'ai_anthropic_api_key',
  'sync_server_token',
  'ekapPassword',
  'minioSecretKey',
  'pocketbasePassword',
  'pocketbaseToken'
] as const

export type VaultSecretSettingKey = (typeof VAULT_SECRET_SETTING_KEYS)[number]

const VAULT_SECRET_KEY_SET = new Set<string>(VAULT_SECRET_SETTING_KEYS)

export function isVaultSecretKey(key: string): boolean {
  return VAULT_SECRET_KEY_SET.has(key)
}

export interface IOsSecretProtector {
  readonly backendName: 'electron-safe-storage' | 'local-machine-key'
  isAvailable(): boolean
  protect(plaintext: Buffer): Buffer
  unprotect(sealed: Buffer): Buffer
}

function resolveUserDataDir(dirOverride?: string): string {
  if (dirOverride) return dirOverride
  try {
    const appObj = electron?.app
    if (appObj && typeof appObj.getPath === 'function') {
      const p = appObj.getPath('userData')
      if (p) return p
    }
  } catch {
    // Headless Vitest / Node test runner ortamında electron.app mevcut olmayabilir
  }
  return path.join(os.tmpdir(), 'temin360-test-userdata')
}

/**
 * İşletim sistemi güvenli anahtar saklama adaptörü:
 * 1. Paketlenmiş/gerçek Electron çalışma zamanında `electron.safeStorage`
 *    (Windows DPAPI, macOS Keychain, Linux Secret Service / kwallet) kullanır.
 *    Linux'ta güvensiz `basic_text` arka ucunu reddeder.
 * 2. Headless Node / Vitest test ortamlarında (veya `libsecret` bulunmayan CI sunucularında)
 *    yalnızca ilgili cihaza ait `0o600` izinli yerel 256-bit makine anahtarıyla AES-256-GCM uygular;
 *    sırlar yine `.temin` dışında ve şifreli tutulur.
 */
export class DefaultOsSecretProtector implements IOsSecretProtector {
  constructor(private readonly dirOverride?: string) {}

  private canUseElectronSafeStorage(): boolean {
    try {
      const ss = electron?.safeStorage
      if (!ss || typeof ss.isEncryptionAvailable !== 'function') return false
      if (!ss.isEncryptionAvailable()) return false
      if (typeof ss.getSelectedStorageBackend === 'function') {
        const backend = ss.getSelectedStorageBackend()
        if (backend === 'basic_text') return false
      }
      return true
    } catch {
      return false
    }
  }

  get backendName(): 'electron-safe-storage' | 'local-machine-key' {
    return this.canUseElectronSafeStorage() ? 'electron-safe-storage' : 'local-machine-key'
  }

  isAvailable(): boolean {
    return true
  }

  private getOrCreateFallbackMachineKey(): Buffer {
    const baseDir = resolveUserDataDir(this.dirOverride)
    const keystoreDir = path.join(baseDir, 'keystore')
    if (!fs.existsSync(keystoreDir)) {
      fs.mkdirSync(keystoreDir, { recursive: true, mode: 0o700 })
    }
    const keyFile = path.join(keystoreDir, '.machine-keystore.key')
    if (fs.existsSync(keyFile)) {
      const raw = fs.readFileSync(keyFile)
      if (raw.length === 32) return raw
    }
    const generated = crypto.randomBytes(32)
    fs.writeFileSync(keyFile, generated, { mode: 0o600 })
    return generated
  }

  protect(plaintext: Buffer): Buffer {
    if (this.canUseElectronSafeStorage()) {
      const encrypted = electron.safeStorage.encryptString(plaintext.toString('base64'))
      return Buffer.concat([Buffer.from('SS1:', 'ascii'), encrypted])
    }
    const mk = this.getOrCreateFallbackMachineKey()
    try {
      const iv = crypto.randomBytes(12)
      const cipher = crypto.createCipheriv('aes-256-gcm', mk, iv)
      cipher.setAAD(Buffer.from('temin360:local-machine-vault:v1', 'utf8'))
      const ct = Buffer.concat([cipher.update(plaintext), cipher.final()])
      const tag = cipher.getAuthTag()
      return Buffer.concat([Buffer.from('MK1:', 'ascii'), iv, tag, ct])
    } finally {
      mk.fill(0)
    }
  }

  unprotect(sealed: Buffer): Buffer {
    const prefix = sealed.subarray(0, 4).toString('ascii')
    if (prefix === 'SS1:') {
      if (!this.canUseElectronSafeStorage()) {
        throw new Error('OS safeStorage şu anda kullanılamıyor; yerel sır çözülemedi.')
      }
      const b64 = electron.safeStorage.decryptString(sealed.subarray(4))
      return Buffer.from(b64, 'base64')
    }
    if (prefix === 'MK1:') {
      const mk = this.getOrCreateFallbackMachineKey()
      try {
        const iv = sealed.subarray(4, 16)
        const tag = sealed.subarray(16, 32)
        const ct = sealed.subarray(32)
        const decipher = crypto.createDecipheriv('aes-256-gcm', mk, iv)
        decipher.setAAD(Buffer.from('temin360:local-machine-vault:v1', 'utf8'))
        decipher.setAuthTag(tag)
        return Buffer.concat([decipher.update(ct), decipher.final()])
      } finally {
        mk.fill(0)
      }
    }
    throw new Error('Tanınmayan yerel kasa şifreleme formatı.')
  }
}

interface VaultFileFormat {
  version: 1
  updatedAt: string
  entries: Record<string, string>
}

/**
 * Cihaza özel sırların (SMTP, Google Drive OAuth, AI API anahtarları, EKAP parolası,
 * Beni Hatırla oturum jetonları ve çalışma alanı cihaz anahtar yuvaları) `.temin` dışında
 * OS korumalı (`safeStorage` / DPAPI / Keychain) olarak saklandığı merkezi kasa.
 */
export class LocalSecretVault {
  private readonly protector: IOsSecretProtector

  constructor(
    private readonly dirOverride?: string,
    protector?: IOsSecretProtector
  ) {
    this.protector = protector ?? new DefaultOsSecretProtector(dirOverride)
  }

  private getVaultFilePath(): string {
    const baseDir = resolveUserDataDir(this.dirOverride)
    return path.join(baseDir, 'keystore', 'local-secrets.vault.json')
  }

  private readVaultFile(): VaultFileFormat {
    const filePath = this.getVaultFilePath()
    if (!fs.existsSync(filePath)) {
      return { version: 1, updatedAt: new Date().toISOString(), entries: {} }
    }
    try {
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8')) as VaultFileFormat
      if (parsed && parsed.version === 1 && parsed.entries && typeof parsed.entries === 'object') {
        return parsed
      }
    } catch {
      // Bozuk dosya durumunda boş kasa ile devam et
    }
    return { version: 1, updatedAt: new Date().toISOString(), entries: {} }
  }

  private writeVaultFile(vault: VaultFileFormat): void {
    const filePath = this.getVaultFilePath()
    const dir = path.dirname(filePath)
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true, mode: 0o700 })
    }
    vault.updatedAt = new Date().toISOString()
    const tmpPath = `${filePath}.tmp.${process.pid}.${Date.now()}`
    fs.writeFileSync(tmpPath, JSON.stringify(vault, null, 2), { encoding: 'utf8', mode: 0o600 })
    fs.renameSync(tmpPath, filePath)
  }

  setSecret(key: string, value: string): void {
    const vault = this.readVaultFile()
    if (!value) {
      if (key in vault.entries) {
        delete vault.entries[key]
        this.writeVaultFile(vault)
      }
      return
    }
    const sealed = this.protector.protect(Buffer.from(value, 'utf8'))
    vault.entries[key] = sealed.toString('base64')
    this.writeVaultFile(vault)
  }

  getSecret(key: string): string | null {
    const vault = this.readVaultFile()
    const rawB64 = vault.entries[key]
    if (!rawB64) return null
    try {
      const buf = this.protector.unprotect(Buffer.from(rawB64, 'base64'))
      try {
        return buf.toString('utf8')
      } finally {
        buf.fill(0)
      }
    } catch {
      return null
    }
  }

  setSecretBuffer(key: string, buf: Buffer): void {
    const vault = this.readVaultFile()
    const sealed = this.protector.protect(buf)
    vault.entries[key] = sealed.toString('base64')
    this.writeVaultFile(vault)
  }

  getSecretBuffer(key: string): Buffer | null {
    const vault = this.readVaultFile()
    const rawB64 = vault.entries[key]
    if (!rawB64) return null
    try {
      return this.protector.unprotect(Buffer.from(rawB64, 'base64'))
    } catch {
      return null
    }
  }

  deleteSecret(key: string): void {
    const vault = this.readVaultFile()
    if (key in vault.entries) {
      delete vault.entries[key]
      this.writeVaultFile(vault)
    }
  }

  hasSecret(key: string): boolean {
    const vault = this.readVaultFile()
    return Boolean(vault.entries[key])
  }

  /**
   * Eski `.temin` veritabanlarındaki `settings` tablosunda düz metin kalmış sırları
   * yerel güvenli kasaya (`LocalSecretVault`) taşır ve SQLite `settings` tablosundan kalıcı olarak siler.
   */
  migrateAndScrubDatabaseSecrets(db: {
    prepare: (sql: string) => {
      all: (...params: unknown[]) => unknown[]
      run: (...params: unknown[]) => unknown
    }
  }): number {
    let scrubbedCount = 0
    try {
      const placeholders = VAULT_SECRET_SETTING_KEYS.map(() => '?').join(', ')
      const rows = db
        .prepare(
          `SELECT key, value FROM settings WHERE key IN (${placeholders}) OR key = 'rememberedPassword'`
        )
        .all(...VAULT_SECRET_SETTING_KEYS) as Array<{ key: string; value?: string | null }>

      if (!rows || rows.length === 0) return 0

      const delStmt = db.prepare('DELETE FROM settings WHERE key = ?')
      for (const row of rows) {
        if (row.key === 'rememberedPassword') {
          // Düz metin parola kaydı asla taşınmaz, doğrudan imha edilir!
          delStmt.run('rememberedPassword')
          scrubbedCount++
          continue
        }
        const val = typeof row.value === 'string' ? row.value.trim() : ''
        if (val && !this.hasSecret(row.key)) {
          this.setSecret(row.key, val)
        }
        delStmt.run(row.key)
        scrubbedCount++
      }
    } catch {
      // Salt-okunur (read-only) modda veya settings tablosu henüz yokken sessiz geç
    }
    return scrubbedCount
  }
}

export const localSecretVault = new LocalSecretVault()
