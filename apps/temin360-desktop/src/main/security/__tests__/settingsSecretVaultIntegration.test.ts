// @vitest-environment node
import fs from 'fs'
import os from 'os'
import path from 'path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { DatabaseSync } from 'node:sqlite'
import { isVaultSecretKey, LocalSecretVault } from '../localSecretVault'

describe('WP-3: LocalSecretVault & SQLite settings Sır İzolasyonu', () => {
  let tmpDir: string
  let vault: LocalSecretVault
  let db: DatabaseSync

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'temin360-vault-test-'))
    vault = new LocalSecretVault(tmpDir)
    db = new DatabaseSync(':memory:')
    db.exec('CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT);')
  })

  afterEach(() => {
    try {
      db.close()
    } catch {
      /* ignore */
    }
    fs.rmSync(tmpDir, { recursive: true, force: true })
  })

  it('eski .temin settings tablosundaki düz metin sırları kasaya taşır ve SQLite tablosundan siler; rememberedPassword imha edilir', () => {
    db.exec(`
      INSERT INTO settings (key, value) VALUES
        ('institutionName', 'Örnek Kurum'),
        ('smtpPass', 'super-secret-smtp'),
        ('ai_gemini_api_key', 'AIza-test-key-123'),
        ('gdriveRefreshToken', '1//refresh-test'),
        ('rememberedPassword', 'plain-admin-pass-123');
    `)

    const scrubbed = vault.migrateAndScrubDatabaseSecrets(db as any)
    expect(scrubbed).toBe(4)

    // Sırlar SQLite settings tablosundan tamamen temizlenmiş olmalı
    const remainingKeys = (db.prepare('SELECT key FROM settings').all() as Array<{ key: string }>).map(
      (r) => r.key
    )
    expect(remainingKeys).toEqual(['institutionName'])

    // Taşınan sırlar kasada şifreli durmalı ve doğru okunabilmeli
    expect(vault.getSecret('smtpPass')).toBe('super-secret-smtp')
    expect(vault.getSecret('ai_gemini_api_key')).toBe('AIza-test-key-123')
    expect(vault.getSecret('gdriveRefreshToken')).toBe('1//refresh-test')
    // rememberedPassword asla kasaya taşınmaz, doğrudan imha edilir
    expect(vault.getSecret('rememberedPassword')).toBeNull()

    // Diskteki kasa dosyası düz metin sır içermemeli
    const vaultFile = fs.readFileSync(
      path.join(tmpDir, 'keystore', 'local-secrets.vault.json'),
      'utf8'
    )
    expect(vaultFile).not.toContain('super-secret-smtp')
    expect(vaultFile).not.toContain('AIza-test-key-123')
    expect(vaultFile).not.toContain('1//refresh-test')
  })

  it('isVaultSecretKey tüm kritik entegrasyon sırlarını kapsar', () => {
    for (const k of [
      'smtpPass',
      'smtp_pass',
      'ai_gemini_api_key',
      'ai_openai_api_key',
      'ai_anthropic_api_key',
      'gdriveAccessToken',
      'gdriveRefreshToken',
      'gdriveClientId',
      'gdriveClientSecret',
      'sync_server_token',
      'ekapPassword'
    ]) {
      expect(isVaultSecretKey(k)).toBe(true)
    }
    expect(isVaultSecretKey('institutionName')).toBe(false)
  })
})
